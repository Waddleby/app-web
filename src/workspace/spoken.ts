import type { Message } from '../api/contract'
import { approvals, asked, known, waiting } from './prompts'
import { type ShownCard, store, unsavedCalls, voiceRetries } from './store'

/** What Pip asked since the running call started. The call shows it, so it can be answered there. */
export const callQuestions = () => {
  const call = store.voice
  return call ? waiting().filter((p) => p.kind === 'question' && known(p) && !call.before.has(p.id)) : []
}
/** What the running call left to do in the conversation. An approval is only ever decided there. */
export function callReview(): { label: string; message?: string; failed?: boolean } | undefined {
  const id = store.voice?.id
  // The page is empty for a moment while another conversation opens.
  if (!id || !store.page) return
  const asks = store.page.messages.filter((m) => m.callId === id)
  const group = approvals().findLast((g) => asks.some((m) => m.id === g[0]!.groupId))
  if (group) return {
    label: (group.length > 1 ? `Review ${group.length} actions` : `Review “${group[0]!.title}”`) + ' in the chat',
    message: store.page.messages.find((m) => m.author === 'assistant' && m.replyTo === group[0]!.groupId)?.id,
  }
  if ([...voiceRetries.values()].some((r) => r.callId === id)) return { label: 'Check your request in the chat', failed: true }
  const failed = asks.findLast((m) => m.state === 'failed')
  if (failed) return { label: 'See the failed request in the chat', message: failed.id, failed: true }
}
/** What Pip showed in the call, oldest first. A new answer about the same thing takes the place of the old one. */
export function callCards(id: string, rows: Message[]) {
  const asks = new Set(rows.filter((m) => m.callId === id).map((m) => m.id)), cards = new Map<string, ShownCard>()
  for (const { id, author, widget, replyTo } of rows) {
    if (author !== 'assistant' || !widget || !asks.has(replyTo ?? '')) continue
    cards.delete(widget.key)
    cards.set(widget.key, { id, widget })
  }
  return [...cards.values()]
}
/** An approval, a code or a question that is still open waits for the owner in the conversation. */
function needsOwner(ask: Message, reply: Message) {
  const inCall = callQuestions()
  return !!reply.loginCode || store.prompts.some((p) => p.groupId === ask.id) || asked(reply).some((p) => p.state === 'pending' && !inCall.some((v) => v.id === p.id))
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
