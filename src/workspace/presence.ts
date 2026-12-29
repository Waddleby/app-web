import { type Pose, pose } from '../ui/bird'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { content, replyStatus, root, scroller, title } from './layout'
import { div } from './parts'
import { waiting } from './prompts'
import { drafts, phases, store } from './store'
import { topicName } from './topics'

function activeTurns(): { id: string; state?: string; callId?: string }[] {
  const id = store.topic || store.page.chatId
  return [
    ...(!store.topic && store.ws.setupTurn ? [{ id: store.ws.setupTurn, state: 'running' }] : []),
    ...store.page.messages.filter((m) => m.author === 'owner'),
    ...store.prompts
      .filter((p) => p.topicId === id && !p.taskId)
      .map((p) => ({ id: p.messageId ?? p.id, state: p.continuation })),
    ...store.ws.tasks
      .filter((t) => t.topicId === id && t.turnId)
      .map((t) => ({ id: t.turnId!, state: t.state })),
  ].filter((v) => v.state === 'running' || v.state === 'queued')
}
export function birdState(): Pose {
  if (store.voice) return store.voice.speaking ? 'speaking' : store.voice.waiting() ? 'working' : 'listening'
  const turns = activeTurns()
  if (turns.some((m) => ['reading', 'preparing', 'writing', 'finishing'].includes(phases.get(m.id)?.phase ?? '')))
    return 'working'
  if (turns.length || drafts.get(store.topic)?.sending) return 'thinking'
  if (
    store.ws.schedules.some((s) => s.running) ||
    list(store.ws.activeBriefs).length ||
    store.ws.tasks.some((t) => t.state === 'running')
  )
    return 'working'
  if (waiting().length) return 'needs'
  return store.ws.paused ? 'sleeping' : 'idle'
}
export function showActivity() {
  if (!store.page || !store.ws) return
  const state = birdState()
  pose(root, state)
  title.setAttribute('aria-label', (store.topic ? topicName(store.topic) : store.ws.identity.name) + ' · ' + state)
  // The caller hears an answer from a running call.
  const heard = (m: { callId?: string }) => !!m.callId && m.callId === store.voice?.id
  // A task shows its own card. Without a connection nobody knows whether the turn still runs.
  const turn = store.online ? activeTurns().find((m) => m.state === 'running' && !heard(m) && !store.ws.tasks.some((t) => t.turnId === m.id)) : undefined
  showProgress(turn?.id)
}

const looking: Record<string, string> = {
  mail: 'Reading your mail', calendar: 'Reading your calendar', contacts: 'Looking through your contacts', files: 'Reading your files',
  home: 'Checking your home', weather: 'Checking the weather', routes: 'Checking the route', tasks: 'Reading your tasks',
  messages: 'Reading your messages', work: 'Checking your work apps', news: 'Reading your news', notes: 'Looking through your notes',
  history: 'Looking through earlier chats', web: 'Looking on the web', app: 'Checking a connected app',
}
/** The bubble is drawn again with every refresh, so screen readers follow this one element. */
function say(text: string) {
  if (replyStatus.textContent !== text) replyStatus.textContent = text
}
// A quick answer needs no sign of work, and no text changes before it can be read.
const steady = 1000
let shown: { turn: string; since: number; text: string; changed: number } | undefined
let later: ReturnType<typeof setTimeout> | undefined
function showProgress(turn?: string) {
  clearTimeout(later)
  let bubble = content.querySelector<HTMLElement>('.typing')
  if (!turn) {
    shown = undefined
    bubble?.remove()
    say('')
    return
  }
  const now = Date.now()
  if (shown?.turn !== turn) shown = { turn, since: now, text: '', changed: 0 }
  const { phase = '', activity: source } = phases.get(turn) ?? {}, writing = ['writing', 'finishing'].includes(phase)
  const text = !source || writing ? '' : Object.hasOwn(looking, source) ? looking[source]! : looking.app!
  const wait = Math.max(shown.since, text === shown.text ? 0 : shown.changed) + steady - now
  if (wait > 0) later = setTimeout(showActivity, wait)
  if (now - shown.since < steady) return void bubble?.remove()
  if (wait <= 0 && text !== shown.text) Object.assign(shown, { text, changed: now })
  say(store.ws.identity.name + (shown.text ? ': ' + shown.text : ' is working'))
  if (bubble?.dataset.text === shown.text) return
  const stick = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 72
  if (!bubble) {
    bubble = div('typing')
    bubble.ariaHidden = 'true'
    bubble.append(el('i'), el('i'), el('i'), el('span'))
    content.append(bubble)
  }
  bubble.dataset.text = shown.text
  bubble.lastElementChild!.textContent = shown.text
  if (stick) scroller.scrollTop = scroller.scrollHeight
}
