import type { Message, Request } from '../api/contract'
import { list } from '../ui/format'
import { pending } from './requests'
import { type ShownCard, store, unsavedCalls, voiceRetries } from './store'

/** What Pip asked since the running call started. The call shows it, so it can be answered there. */
export const callQuestions = () => {
  const call = store.voice
  return call ? pending().filter((r) => r.proposal.tool === 'ask_feedback' && r.presentation?.version === 1 && !call.before.has(r.id)) : []
}
/** What the running call left to do in the conversation, next to its exact content. The newest comes first. */
export function callReview(): { label: string; message?: string; failed?: boolean } | undefined {
  const id = store.voice?.id
  // The page is empty for a moment while another conversation opens.
  if (!id || !store.page) return
  const asks = store.page.messages.filter((m) => m.callId === id)
  const approval = list(store.page.approvals).findLast((a) => a.state === 'pending' && asks.some((m) => m.id === a.originId))
  if (approval) return { label: 'Review “' + approval.title + '” in the chat' }
  const letter = pending().findLast((r) => r.proposal.tool === 'connector_write' && store.page.messages.some((m) => m.id === r.messageId && asks.some((a) => a.id === m.replyTo)))
  if (letter) return { label: 'Review “' + (letter.proposal.title || 'the change') + '” in the chat', message: letter.messageId }
  if ([...voiceRetries.values()].some((r) => r.callId === id)) return { label: 'Check your request in the chat', failed: true }
  const failed = asks.findLast((m) => m.state === 'failed')
  if (failed) return { label: 'See the failed request in the chat', message: failed.id, failed: true }
}
/** What Pip showed in the call, oldest first. A new answer about the same thing takes the place of the old one. */
export function callCards(id: string, rows: Message[]) {
  const asks = new Set(rows.filter((m) => m.callId === id).map((m) => m.id)), cards = new Map<string, ShownCard>()
  for (const m of rows) {
    if (m.author !== 'assistant' || !m.panel || !asks.has(m.replyTo ?? '')) continue
    const { kind, title } = m.panel
    cards.delete(kind + title)
    cards.set(kind + title, { id: m.id, panel: m.panel })
  }
  return [...cards.values()]
}
/** The text Pip shows for a question. */
export const promptOf = (r: Request) => r.presentation?.prompt || r.proposal.detail || ''
/** An approval, a code or a question that is still open waits for the owner in the conversation. */
function needsOwner(ask: Message, reply: Message) {
  const inCall = callQuestions().map((r) => r.id)
  return !!reply.loginCode || list(store.page.approvals).some((a) => a.originId === ask.id) || list(reply.requests).some((r) =>
    (store.ws.requests.find((v) => v.id === r.id)?.state ?? r.state) === 'pending' && !inCall.includes(r.id))
}

/**
 * What was said in a call stays with it. The key is the call, the value its messages.
 * An answer that came after hanging up was never heard, so it stays in the conversation.
 * A failed request keeps its Retry.
 */
export function spoken(rows: Message[]) {
  const kept = new Map<string, Message[]>()
  const ended = new Map(rows.filter((m) => m.call).map((m) => [m.id, m.seq]))
  for (const ask of rows) {
    const call = ask.callId
    if (!call || ask.author !== 'owner' || ask.state === 'failed') continue
    const end = ended.get(call) ?? (store.voice?.id === call ? Infinity : (unsavedCalls.get(call)?.heard ?? -1) + 1)
    if (!end) continue
    const heard = rows.filter((m) => m.replyTo === ask.id && m.author === 'assistant' && m.seq < end && !needsOwner(ask, m))
    kept.set(call, [...(kept.get(call) ?? []), ask, ...heard])
  }
  return kept
}
/** A question that is still open follows its call, whose recap says what it is about. */
export function ordered(rows: Message[], calls: Map<string, Message[]>) {
  const moved = new Map<string, Message[]>()
  const rest = rows.filter((m) => {
    const end = m.author === 'assistant' && rows.find((c) => c.call && c.seq > m.seq && calls.get(c.id)?.some((a) => a.id === m.replyTo))
    if (end) moved.set(end.id, [...(moved.get(end.id) ?? []), m])
    return !end
  })
  return rest.flatMap((m) => [m, ...(moved.get(m.id) ?? [])])
}
/** The loaded messages of the open conversation, oldest first. */
export const loaded = () => [...store.older, ...store.page.messages]
