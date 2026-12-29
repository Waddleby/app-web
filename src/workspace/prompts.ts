// Everything that waits for the owner, and what became of it. Chat, For You, Tasks and calls show the same prompt by its ID.
import type { Message, Page, Prompt, PromptDecision, PromptOutcomes } from '../api/contract'
import { Failure, http } from '../api/wire'
import { dialog, editor, notice } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty, uuid, when } from '../ui/format'
import { icon } from '../ui/icons'
import { composer } from './composer'
import { act, div, show } from './parts'
import { review } from './review'
import { answers, attempts, store } from './store'
import { draw, reload, schedule } from './sync'
import { threadPrompt } from './threads'
import { draft, topicName } from './topics'
import { follow, symbolTile } from './widgets'

const kinds: Record<string, number> = { question: 1, approval: 1, elsewhere: 1 }
/** This page knows the kind and its version, so it can show all of it. */
export function known(p: Prompt) {
  return Object.hasOwn(kinds, p.kind) && kinds[p.kind] === p.version
}
export function expired(p: Prompt) {
  return !!p.expiresAt && Date.parse(p.expiresAt) <= Date.now()
}
export function find(id?: string) {
  return id ? store.prompts.find((p) => p.id === id) : undefined
}
/** The server listed it as open just now. Nothing else offers an action. */
export function decidable(p: Prompt) {
  return known(p) && p.state === 'pending' && !expired(p) && !store.held.has(p.id) && !!find(p.id)
}
/** It ended without doing anything, and the server can make a new request of it. */
export function renewable(p: Prompt) {
  return known(p) && p.kind === 'approval' && !!p.again && !store.held.has(p.id) && !!find(p.id)
}
/** What waits, without what the owner put off. */
export function waiting() {
  return store.prompts.filter((p) => p.state === 'pending' && !expired(p) && !list(store.ws.snoozes).some((s) => s.target === p.id && Date.parse(s.until) > Date.now()))
}
/** The rows of what no message asks. Open approvals of one group share a row, because they are decided together. */
export function rows(items: Prompt[]) {
  const groups = new Map<string, Prompt[]>()
  for (const p of items) {
    if (p.messageId) continue
    const key = p.groupId && p.kind === 'approval' && known(p) && p.state === 'pending' && !expired(p) ? p.groupId : p.id
    groups.set(key, [...(groups.get(key) ?? []), p])
  }
  return [...groups.values()]
}
/** In the order of the server, which puts first what ends first. */
export function approvals() {
  return rows(waiting().filter((p) => p.kind === 'approval'))
}
/** Requests that ran out while the owner was away. */
export function missed() {
  return store.prompts.filter((p) => p.state === 'expired' && renewable(p))
}
/** What a message asked. The list of the page is newer than the message. */
export function asked(m: Message) {
  const own = list(m.prompts).map((p) => find(p.id) ?? p)
  return [...own, ...store.prompts.filter((p) => p.messageId === m.id && !own.some((v) => v.id === p.id))]
}

let next: ReturnType<typeof setTimeout> | undefined
/** Takes the list of a fresh page. While the gateway is away, the approvals from before stay, without actions. */
export function receive(page: Pick<Page, 'prompts' | 'messages'>) {
  const fresh = page.prompts?.items ?? page.messages.flatMap((m) => list(m.prompts))
  const kept = page.prompts && !page.prompts.partial ? [] : store.prompts.filter((p) => p.kind === 'approval' && !fresh.some((v) => v.id === p.id))
  store.prompts = [...fresh, ...kept]
  store.held = new Set(kept.map((p) => p.id))
  for (const saved of [answers, attempts]) for (const id of saved.keys()) if (find(id)?.state !== 'pending' && !deciding(id)) saved.delete(id)
  clearTimeout(next)
  const ends = store.prompts.filter((p) => p.state === 'pending' && p.expiresAt && !expired(p)).map((p) => Date.parse(p.expiresAt!) - Date.now())
  if (ends.length) next = setTimeout(() => {
    draw()
    schedule()
  }, Math.min(...ends, 2 ** 30) + 500)
}

/** A decision is on its way. */
export function deciding(id: string) {
  return !!attempts.get(id)?.sent
}
/**
 * Sends one decision, or those of one group. A second click joins the first. Without a reply the command
 * stays, and the same decision repeats it, so the server answers with what happened and runs nothing twice.
 */
export function decide(decisions: PromptDecision[]): Promise<PromptOutcomes['outcomes']> {
  const ids = decisions.map((d) => d.id), before = ids.map((id) => attempts.get(id)).find((a) => a)
  if (before?.sent) return before.sent
  const same = before && JSON.stringify(before.decisions) === JSON.stringify(decisions)
  const attempt = same ? before : { commandId: uuid(), decisions }
  for (const id of ids) attempts.set(id, attempt)
  const done = () => {
    for (const id of ids) if (attempts.get(id) === attempt) attempts.delete(id)
  }
  const sent = http('/prompts', { commandId: attempt.commandId, decisions }).then(
    ({ outcomes }) => {
      done()
      if (decisions[0]!.action === 'dismiss') store.prompts = store.prompts.filter((p) => p.kind !== 'approval' || !ids.includes(p.id))
      store.prompts = store.prompts.map((p) => {
        const outcome = outcomes.find((o) => o.id === p.id)
        // Asking again leaves the old request as it is until the next list.
        return outcome && decisions[0]!.action !== 'again' ? { ...p, state: outcome.state, result: outcome.result } : p
      })
      for (const id of ids) answers.delete(id)
      return outcomes
    },
    (err: unknown) => {
      // The server refused before anything ran.
      if (err instanceof Failure && err.status < 500) {
        done()
        throw err
      }
      throw Error('No answer from the server. Send it again to see what happened. It never runs twice.')
    },
  ).finally(() => {
    attempt.sent = undefined
    draw()
    reload()
  })
  attempt.sent = sent
  return sent
}

/** Makes a new request of one that ended, and opens it. It decides nothing. */
export async function askAgain(p: Prompt) {
  const [outcome] = await decide([{ id: p.id, action: 'again' }])
  await reload()
  const next = find(outcome?.next)
  if (next && decidable(next)) review(next)
  else if (!outcome?.next) notice(visible(outcome?.result) || 'Couldn’t ask again. Ask ' + store.ws.identity.name + ' in the chat.')
}

// The same characters as in the gateway, which refuses changed text that has one. Every control character except tabs and line breaks counts.
const hidden = /(?![\t\n\r])[\p{Cc}\u061c\u200b\u200e\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/gu
/** Hidden characters can make a name or address look like another one, so they are written out. */
export function visible(text: unknown = '') {
  return (typeof text === 'string' ? text : JSON.stringify(text)).replace(hidden, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
}
const fallback: Record<string, string> = {
  running: 'On its way…', done: 'Done', declined: 'Declined', expired: 'Expired', changed: 'It changed first, so nothing ran. Ask again.', unknown: 'It may have worked. Check before you ask again.',
}
/** What happened, or why there is nothing to press. */
export function outcome(p: Prompt) {
  if (p.result) return visible(p.result)
  if (p.state !== 'pending') return Object.hasOwn(fallback, p.state) ? fallback[p.state]! : pretty(p.state)
  if (!known(p)) return 'You can’t answer this here yet.'
  if (store.held.has(p.id)) return 'Can’t check this right now.'
  if (expired(p)) return fallback.expired!
  return find(p.id) ? '' : 'No longer waiting'
}
/** An approval ends today or tomorrow. The words fit after "until". */
export function deadline(at: string) {
  const end = new Date(at), time = end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), next = new Date()
  if (end.toDateString() === next.toDateString()) return time
  next.setDate(next.getDate() + 1)
  return end.toDateString() === next.toDateString() ? 'tomorrow, ' + time : when(at)
}
export function titleOf(p: Prompt) {
  return p.state === 'unknown' ? `Couldn’t confirm “${visible(p.title)}”` : visible(p.title)
}
const joined = (words: string[]) => (words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words.at(-1) : (words[0] ?? ''))
/** "Gmail and Google Calendar · Studio" when only the app differs. */
function accounts(group: Prompt[]) {
  const all = [...new Set(group.map((p) => visible(p.account)).filter(Boolean))]
  const parts = all.map((a) => [a.split(' · ')[0]!, a.split(' · ').slice(1).join(' · ')] as const), label = parts[0]?.[1]
  return label && parts.every((p) => p[1] === label) ? joined(parts.map((p) => p[0])) + ' · ' + label : joined(all)
}
/** Only a confirmed result gets a check mark. */
function sign(p: Prompt) {
  if (p.state === 'done') return icon('ready')
  if (p.state === 'running') return el('i', 'spinner')
  return ['unknown', 'changed'].includes(p.state) ? icon('info') : ''
}
/** Where the owner can look, drawn like the links of a widget. */
export function links(p: Prompt) {
  const box = div('links')
  box.append(...list(p.links).map((l) => follow(l, false)))
  return box.childNodes.length ? box : ''
}
/** One row. It says what would happen and opens the rest, and later says what became of it. */
export function promptRow(group: Prompt[]) {
  const p = group[0]!, several = group.length > 1, open = group.some(decidable)
  const card = el('section', 'card prompt-row'), words = div('prompt-words'), title = several ? group.length + ' actions to review' : titleOf(p)
  card.dataset.prompt = p.id
  card.classList.toggle('is-over', !open)
  card.setAttribute('aria-label', title)
  words.append(el('strong', '', title))
  const line = several ? group.map((v) => visible(v.title)).join(', ') : visible(p.line) || list(p.question?.options).map((o) => o.label).join(', ')
  if (line) words.append(el('span', '', line))
  const account = accounts(group)
  if (account) words.append(el('small', '', account))
  if (open) {
    const unusual = group.reduce((n, v) => n + list(v.warnings).length, 0), ends = group.map((v) => v.expiresAt).filter((v) => v !== undefined).sort()[0]
    if (unusual) words.append(el('small', 'prompt-warning', several ? 'Has something to check first' : visible(list(p.warnings)[0]!.text)))
    if (ends) words.append(el('small', '', (several ? 'The first ends ' : 'Waits until ') + deadline(ends)))
  } else words.append(el('small', 'outcome is-' + p.state, outcome(p)), links(p))
  const body = div('prompt-body')
  body.append(words)
  card.append(symbolTile(several ? 'tasks' : p.symbol), body)
  if (open) {
    const go = act('Review', () => review(p), 'go')
    go.setAttribute('aria-label', 'Review ' + title)
    body.append(go)
  } else if (renewable(p)) {
    const again = act('Ask again', () => askAgain(p), 'secondary')
    again.setAttribute('aria-label', 'Ask again: ' + title)
    const gone = act('Remove', () => decide([{ id: p.id, action: 'dismiss' }]), 'inline-link')
    gone.setAttribute('aria-label', 'Remove: ' + title)
    again.disabled = gone.disabled = deciding(p.id)
    const both = div('row-actions')
    both.append(again, gone)
    body.append(both)
  } else card.append(sign(p))
  return card
}

/** One prompt where a message, a task or a call asks it. */
export function promptView(p: Prompt): HTMLElement {
  if (known(p) && p.kind === 'elsewhere') return threadPrompt(p)
  if (known(p) && p.kind === 'question') return decidable(p) ? question(p) : answered(p)
  return promptRow([p])
}
export function openPrompt(p: Prompt) {
  if (p.kind === 'approval' && decidable(p)) return review(p)
  show('Needs you', topicName(p.topicId))
  editor.append(promptView(p))
}
function answered(p: Prompt) {
  const card = div('prompt-answer')
  card.dataset.prompt = p.id
  card.append(el('span', '', p.title), el('strong', '', outcome(p)), links(p))
  if (p.state === 'done' && p.messageId && p.topicId === (store.topic || store.page.chatId))
    card.append(act('Correct answer', () => {
      draft().quote = { id: p.messageId!, body: p.title, correction: p.id }
      composer()
      $('#compose-text').focus()
    }, 'inline-link'))
  return card
}
function question(p: Prompt) {
  const q = p.question!, several = q.mode === 'multiple', options = list(q.options)
  const card = el('section', 'card question' + (several ? ' is-multiple' : '')), head = div('prompt-head')
  card.dataset.prompt = p.id
  card.setAttribute('aria-label', p.title)
  head.append(el('strong', '', p.title))
  if (several) head.append(el('span', '', 'Choose one or more'))
  card.append(head)
  const saved = answers.get(p.id) || { ids: new Set<string>(), text: '' }
  answers.set(p.id, saved)
  const chosen = () => options.filter((o) => saved.ids.has(o.id))
  const choices = div('choices'), buttons = options.map((o) => {
    const choice = act('', () => {
      const selected = saved.ids.has(o.id)
      if (!several) saved.ids.clear()
      if (selected) saved.ids.delete(o.id)
      else saved.ids.add(o.id)
      changed()
    }, 'poll-choice')
    choice.append(el('span', '', o.label), el('i'))
    return choice
  })
  choices.append(...buttons)
  if (options.length) card.append(choices)
  const reply = el('input'), long = el('small', 'prompt-long', 'Please shorten your answer.')
  reply.type = q.input === 'date' ? 'date' : 'text'
  async function answer(decision: PromptDecision) {
    await decide([decision])
    if (dialog.open) dialog.close()
  }
  const send = act('Send answer', () => {
    const selections = chosen().map((o) => o.id), text = saved.text.trim()
    return answer({ id: p.id, action: 'answer', ...(selections.length ? { selections } : {}), ...(text ? { text } : {}) })
  }, 'go')
  const no = act('Decline', () => answer({ id: p.id, action: 'decline' }), 'secondary')
  /** The same question can be open in the chat and beside it. */
  function changed() {
    paint()
    for (const view of document.querySelectorAll<HTMLElement>('.question')) if (view !== card && view.dataset.prompt === p.id) view.dispatchEvent(new Event('prompt-draft'))
  }
  card.addEventListener('prompt-draft', paint)
  function paint() {
    if (reply.value !== saved.text) reply.value = saved.text
    const text = saved.text.trim(), size = new TextEncoder().encode([chosen().map((o) => o.label).join(', '), text].join('\n')).length
    for (const [i, o] of options.entries()) {
      buttons[i]!.setAttribute('aria-pressed', String(saved.ids.has(o.id)))
      buttons[i]!.lastElementChild!.replaceChildren(saved.ids.has(o.id) ? icon('ready') : '')
    }
    long.hidden = size <= 4096
    no.disabled = deciding(p.id)
    send.disabled = no.disabled || !long.hidden || (!saved.ids.size && !text)
    reply.placeholder = saved.ids.size ? 'Add a note (optional)' : 'Write an answer'
    reply.setAttribute('aria-label', reply.type === 'date' ? 'Choose a day' : reply.placeholder)
  }
  reply.oninput = () => {
    saved.text = reply.value
    changed()
  }
  reply.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.isComposing) return
    e.preventDefault()
    send.click()
  }
  const actions = div('row-actions')
  actions.append(no, send)
  card.append(reply, long, actions)
  paint()
  return card
}
