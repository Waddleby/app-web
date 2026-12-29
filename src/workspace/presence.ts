import { type Pose, pose } from '../ui/bird'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { icon } from '../ui/icons'
import { showReplySteps, statusHere } from './card'
import { syncWork } from './work'
import { details } from './header'
import { content, replyStatus, root, scroller, stepLine, title } from './layout'
import { div } from './parts'
import { waiting } from './prompts'
import { drafts, phases, store } from './store'
import { topicName } from './topics'

function activeTurns(): { id: string; state?: string; callId?: string }[] {
  const id = store.topic || store.page.chatId
  return [
    ...(!store.topic && store.ws.setupTurn ? [{ id: store.ws.setupTurn, state: 'running' }] : []),
    // A long reply left the conversation and has a card.
    ...store.page.messages.filter((m) => m.author === 'owner' && !m.movedAt),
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
    store.ws.tasks.some((t) => t.state === 'running') ||
    list(store.ws.work).some((w) => w.kind === 'reply')
  )
    return 'working'
  if (waiting().length) return 'needs'
  return store.ws.paused ? 'sleeping' : 'idle'
}
export function showActivity() {
  // Nothing of the last conversation stays while another one loads.
  if (!store.page || !store.ws) {
    showBubble(false)
    showStep(undefined, false)
    return stepLine.replaceChildren()
  }
  const state = birdState()
  pose(root, state)
  title.setAttribute('aria-label', (store.topic ? topicName(store.topic) : store.ws.identity.name) + ' · ' + state)
  // The caller hears an answer from a running call.
  const heard = (m: { callId?: string }) => !!m.callId && m.callId === store.voice?.id
  // A task shows its own card. Without a connection nobody knows whether the turn still runs.
  const turn = store.online ? activeTurns().find((m) => m.state === 'running' && !heard(m) && !phases.get(m.id)?.ended && !store.ws.tasks.some((t) => t.turnId === m.id)) : undefined
  const progress = turn && phases.get(turn.id)
  const works = !!turn && !progress?.writes
  showBubble(!!progress?.writes)
  showStep(works ? stepOf(progress?.activity) : jobStep(), works)
  showReplySteps()
  syncWork()
}

interface Step { icon: string; text: string }
const steps: Record<string, [icon: string, text: string]> = {
  mail: ['mail', 'Reading your mail'], calendar: ['calendar', 'Reading your calendar'], contacts: ['account', 'Looking through your contacts'],
  files: ['document', 'Reading your files'], home: ['home', 'Checking your home'], weather: ['day', 'Checking the weather'],
  routes: ['journeys', 'Checking the route'], tasks: ['tasks', 'Reading your tasks'], messages: ['chat', 'Reading your messages'],
  work: ['apps', 'Checking your work apps'], news: ['text', 'Reading your news'], notes: ['memory', 'Looking through your notes'],
  history: ['clock', 'Looking through earlier chats'], web: ['globe', 'Looking on the web'], app: ['apps', 'Checking a connected app'],
}
/** A newer server can name a source that this page does not know. */
export function stepOf(activity?: string): Step {
  const [icon, text] = !activity ? ['more', 'Thinking'] : Object.hasOwn(steps, activity) ? steps[activity]! : steps.app!
  return { icon, text }
}
/** What a browser job of this conversation does or needs. An answer in the chat comes first. */
function jobStep(): Step | undefined {
  const text = store.online ? statusHere() : ''
  return text ? { icon: 'window', text } : undefined
}
// A quick answer needs no sign of work, and no step changes before it can be read.
const steady = 1000, calm = 10000
let shown: { place: string; since: number; text: string; changed: number } | undefined
let spoken = 0
let later: ReturnType<typeof setTimeout> | undefined
/** The one line below the name, for answers and for jobs in the browser. */
function showStep(step: Step | undefined, answer: boolean) {
  clearTimeout(later)
  const now = Date.now()
  if (!answer) say('')
  if (!step || store.voice) shown = undefined
  else {
    if (shown?.place !== store.topic) shown = { place: store.topic, since: now, text: '', changed: 0 }
    const wait = Math.max(shown.since, step.text === shown.text ? 0 : shown.changed) + steady - now
    if (wait > 0) later = setTimeout(showActivity, wait)
    else if (step.text !== shown.text) {
      Object.assign(shown, { text: step.text, changed: now })
      stepLine.replaceChildren(icon(step.icon), el('span', '', step.text))
      // Screen readers hear the start and then a step now and then. The card of a job speaks for itself.
      if (answer && (!replyStatus.textContent || now - spoken >= calm)) {
        spoken = now
        say(store.ws.identity.name + ': ' + step.text)
      }
    }
  }
  const visible = !!shown?.text
  stepLine.parentElement?.classList.toggle('has-step', visible)
  if (visible) details.setAttribute('aria-describedby', stepLine.id)
  else details.removeAttribute('aria-describedby')
}
/** The page is drawn again with every refresh, so screen readers follow this one element. */
function say(text: string) {
  if (replyStatus.textContent !== text) replyStatus.textContent = text
}
/** Only while the reply itself is being written, and never with a text. */
function showBubble(writing: boolean) {
  const bubble = content.querySelector('.typing')
  if (!writing) return void bubble?.remove()
  if (bubble) return
  const stick = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 72, dots = div('typing')
  dots.ariaHidden = 'true'
  dots.append(el('i'), el('i'), el('i'))
  content.append(dots)
  if (stick) scroller.scrollTop = scroller.scrollHeight
}
