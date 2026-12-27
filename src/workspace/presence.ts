import { type Pose, pose } from '../ui/bird'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { content, root, scroller, title } from './layout'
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
  if (turns.some((m) => ['reading', 'preparing', 'writing', 'finishing'].includes(phases.get(m.id) ?? '')))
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
  const typing =
    activeTurns().some((m) => !(m.callId && m.callId === store.voice?.id) && m.state === 'running' && ['writing', 'finishing'].includes(phases.get(m.id) ?? ''))
  const current = content.querySelector('.typing')
  if (!typing) {
    current?.remove()
    return
  }
  if (current) return
  const stick = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 72
  const bubble = div('typing')
  bubble.setAttribute('role', 'status')
  bubble.setAttribute('aria-label', store.ws.identity.name + ' is typing')
  bubble.append(el('i'), el('i'), el('i'))
  content.append(bubble)
  if (stick) scroller.scrollTop = scroller.scrollHeight
}
