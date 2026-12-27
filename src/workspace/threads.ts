// Coding threads from T3 Code. The server fills them in.
import type { CodingQuestion, CodingThread, Request } from '../api/contract'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { scroller } from './layout'
import { act, div } from './parts'
import { pending, requestView } from './requests'
import { store } from './store'
import { work } from './sync'
import { links } from './thread-links'

const key = 'waddleby:t3-code'
type Target = 'app' | 'web'
// A phone opens its app from the web address by itself.
const phone = () => matchMedia('(hover: none) and (pointer: coarse)').matches
function chosen(): Target | null {
  try { const v = localStorage.getItem(key); return v === 'app' || v === 'web' ? v : null } catch { return null }
}
function remember(target: Target) {
  try { localStorage.setItem(key, target) } catch { /* private window */ }
}

/** Opens the desktop app. No browser says whether it is installed, but it takes the focus if it is. */
export function threadLink(t: Pick<CodingThread, 'environment' | 'id'>, verb = 'Open', cls = 'open') {
  const box = div('thread-open'), to = links(t)
  const web = (text: string, style: string, address = to.web) => {
    const a = el('a', style, text)
    Object.assign(a, { href: address, target: '_blank', rel: 'noopener noreferrer' })
    return a
  }
  function draw() {
    if (phone()) return box.replaceChildren(web(verb + ' in T3 Code', cls, to.any))
    if (chosen() === 'web') {
      return box.replaceChildren(web(verb + ' in browser', cls), act('Use the desktop app', () => { remember('app'); draw() }, 'inline-link'))
    }
    const a = el('a', cls, verb + ' in T3 Code')
    a.href = to.app
    a.onclick = () => {
      box.querySelector('small')?.remove()
      let left = false
      const leave = () => { left = true }
      addEventListener('blur', leave, { once: true })
      document.addEventListener('visibilitychange', leave, { once: true })
      setTimeout(() => {
        removeEventListener('blur', leave)
        document.removeEventListener('visibilitychange', leave)
        if (left) return remember('app')
        if (!box.isConnected) return
        const help = el('small', '', 'Didn’t open? '), other = web('Use the web app', '')
        other.onclick = () => { remember('web'); setTimeout(draw) }
        help.setAttribute('role', 'status')
        help.append(other)
        box.append(help)
      }, 2500)
    }
    box.replaceChildren(a)
  }
  draw()
  return box
}

const states: Record<string, [text: string, tone: string]> = {
  working: ['Working', 'busy'], question: ['Has a question for you', 'needs'], approval: ['Needs your approval', 'needs'], finished: ['Finished', 'done'],
  failed: ['Failed', 'failed'], stopped: ['Stopped', ''], idle: ['Not running', ''], unreachable: ['Can’t reach T3 Code', ''],
}
function span(from: string, to: number) {
  const minutes = Math.max(1, Math.round((to - Date.parse(from)) / 60_000)), hours = Math.floor(minutes / 60)
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`
}
function when(t: CodingThread) {
  if (!t.since) return ''
  if (t.state === 'working') return 'for ' + span(t.since, Date.now())
  if (t.state === 'finished' && t.until) return 'after ' + span(t.since, Date.parse(t.until))
  return ''
}
/** A card keeps up with its thread for as long as the server knows it. */
export const current = (t: CodingThread) => list(store.ws?.codingThreads).find((c) => c.account === t.account && c.id === t.id) ?? t

function source(t: CodingThread) {
  return el('small', 'thread-source', t.title + ' · ' + t.project)
}

export function threadCard(shown: CodingThread) {
  const t = current(shown), card = el('section', 'card thread')
  card.setAttribute('aria-label', 'Coding thread ' + t.title)
  const head = div('card-head'), words = div('')
  words.append(el('strong', '', t.title), el('small', '', [t.project, t.model].filter(Boolean).join(' · ')))
  head.append(words)
  card.append(head)
  const state = states[t.state]
  if (state) {
    const line = el('p', 'thread-state ' + state[1], state[0])
    line.append(' ', el('span', '', when(t)))
    card.append(line)
  }
  if (t.said) card.append(el('p', 'thread-said', t.said))
  const pull = t.pullRequest
  if (pull && URL.canParse(pull.url) && new URL(pull.url).protocol === 'https:') {
    const a = el('a', 'thread-pull', `PR #${pull.number}` + (pull.state ? ' · ' + pull.state[0]!.toUpperCase() + pull.state.slice(1) : ''))
    Object.assign(a, { href: pull.url, target: '_blank', rel: 'noopener noreferrer' })
    card.append(a)
  }
  card.append(threadLink(t, t.state === 'approval' ? 'Approve' : t.state === 'question' ? 'Answer' : 'Open'))
  return card
}

const outcomes: Record<string, string> = { resolved: 'Answered in T3 Code', expired: 'Expired in T3 Code', cancelled: 'No longer waiting' }
function asked(q: CodingQuestion) {
  const box = div('thread-question')
  box.append(el('strong', '', q.prompt))
  if (q.options?.length) {
    const options = el('ul')
    for (const o of q.options) {
      const row = el('li', '', o.label)
      if (o.detail) row.append(el('small', '', o.detail))
      options.append(row)
    }
    box.append(options)
  }
  return box
}

/** What an agent waits for. Only T3 Code takes the answer. */
export function threadRequest(r: Request) {
  const card = div('answer-card thread-request'), p = r.presentation
  card.dataset.request = r.id
  if (p.thread) card.append(source(p.thread))
  for (const q of list(p.questions)) card.append(asked(q))
  if (!p.questions?.length) card.append(el('strong', '', 'Permission to continue'), el('small', '', 'T3 Code shows what the agent wants to do.'))
  if (r.state !== 'pending') {
    card.append(el('p', 'thread-outcome', r.state === 'declined' ? 'Dismissed here' : outcomes[p.outcome ?? ''] ?? 'No longer waiting'))
    return card
  }
  const actions = div('row-actions')
  actions.append(act('Dismiss', () => work('decline', { target: r.id })))
  if (p.thread) {
    if (p.thread.state === 'unreachable') card.append(el('small', '', 'Can’t reach T3 Code right now. The computer may be asleep.'))
    actions.append(threadLink(p.thread, p.questions?.length ? 'Answer' : 'Approve', 'primary'))
  }
  card.append(actions)
  return card
}

/** Leads back to an open question that newer messages have pushed out of view. */
export const waiting = el('div', 'thread-waiting')
waiting.hidden = true
let watcher: IntersectionObserver | undefined
export function watchQuestions() {
  watcher?.disconnect()
  const open = pending().filter((r) => r.presentation?.kind === 'coding_question' && r.topicId === (store.topic || store.page.chatId))
  const cards = [...scroller.querySelectorAll<HTMLElement>('.thread-request')]
  const seen = new Set<string>()
  const draw = () => {
    const hidden = open.filter((r) => !seen.has(r.id)), first = hidden[0]
    waiting.hidden = !first
    if (!first) return
    const text = hidden.length > 1 ? hidden.length + ' agents wait for you' : first.presentation.questions?.[0]?.prompt || first.proposal.detail || ''
    waiting.replaceChildren(el('span', '', text), act('Show', () => {
      const card = cards.find((c) => c.dataset.request === first.id)
      if (card) card.scrollIntoView({ block: 'center' })
      else requestView(first)
    }, 'inline-link'))
  }
  watcher = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const id = (e.target as HTMLElement).dataset.request!
      if (e.isIntersecting) seen.add(id)
      else seen.delete(id)
    }
    draw()
  }, { root: scroller, threshold: 0.3 })
  for (const c of cards) watcher.observe(c)
  // The observer reports every card once by itself.
  if (!cards.length) draw()
}
