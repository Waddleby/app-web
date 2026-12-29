// The card of one job in the shared browser. It stays the same card from start to end: it shows the page and what
// the job does, grows when the job needs the owner, and shrinks back after the answer.
import type { BrowserForm, BrowserWork, Prompt, WorkItem } from '../api/contract'
import { button, el } from '../ui/dom'
import { list } from '../ui/format'
import { icon } from '../ui/icons'
import { openBrowser } from './browser'
import { again, answerText, canDecide, draftOf, goingOn, shot, tell } from './job'
import { content, room, scroller } from './layout'
import { act, div, words } from './parts'
import { stepOf } from './presence'
import { review } from './review'
import { day, secureForm } from './secure'
import { siteOf } from './steps'
import { jobDrafts, phases, store } from './store'
import { goto } from './topics'
import { needs } from './work'

/** A card keeps up with its job for as long as the server knows it. */
export const current = (w: BrowserWork) => list(store.ws?.browserWork).find((v) => v.id === w.id) ?? w

/** What the job waits for, in a few words. */
export function needOf(w: BrowserWork) {
  if (w.state !== 'waiting' || w.yours || w.expired) return ''
  return w.form ? (w.form.signIn ? 'Needs you to sign in' : 'Needs your approval') : w.question ? 'Has a question' : 'Needs you on the page'
}
/** What the job does now. The purpose comes from the model, the step from what happened. */
export const doingOf = (w: BrowserWork) => w.doing || w.step

// Only the newest picture of a card stays.
const seen = new Map<string, { n: number; url: string }>()
// Questions that the owner unfolded, and jobs whose answer was just sent.
const unfolded = new Set<string>()
let answered = ''

function page(w: BrowserWork) {
  const box = div('page'), need = needOf(w)
  const hidden = w.expired ? 'The page is closed' : w.form?.signIn ? 'Hidden while you sign in' : w.private ? 'Hidden while your details are on the page' : ''
  if (hidden) {
    box.classList.add('is-hidden')
    box.append(icon('lock'), el('span', '', hidden))
  } else if (w.shot) {
    const img = el('img'), n = w.shot, before = seen.get(w.id)
    img.alt = ''
    // The last picture stays until the next one is here.
    if (before) img.src = before.url
    if (before?.n !== n) shot(w.id, n).then((url) => {
      seen.set(w.id, { n, url })
      img.src = url
    }, () => { if (!before) img.remove() })
    box.append(img)
  }
  if (!w.expired) {
    const badge = el('i', 'badge' + (need ? ' is-needed' : ''))
    badge.setAttribute('aria-hidden', 'true')
    badge.append(icon('window'), need ? 'Needs you' : w.yours ? 'You’re in control' : el('em'))
    box.append(badge)
  }
  return box
}

export function browserCard(title: string, shown: BrowserWork) {
  const w = current(shown), need = needOf(w), site = siteOf(w.link ?? ''), card = el('section', 'card browser' + (need ? ' is-waiting' : ''))
  card.setAttribute('aria-label', title)
  card.dataset.job = w.id
  const time = w.expired && new Date(w.expired).toLocaleTimeString([], { timeStyle: 'short' })
  const line = need || (time ? 'Request expired · ' + time : w.yours ? 'You’re using the page' : [doingOf(w), site].filter(Boolean).join(' · '))
  const strip = div('strip')
  if (w.tint && !w.private && !w.expired && !w.form?.signIn) strip.style.backgroundColor = w.tint
  strip.append(el('strong', '', title), el('span', '', line))
  const top = button('', () => openBrowser({ run: w.id }), 'view')
  top.setAttribute('aria-label', `${title}. ${line}. Open the browser`)
  top.append(page(w), strip)
  card.append(top)
  if (w.decided) {
    const last = button('', () => openBrowser({ run: w.id }), 'decided')
    last.append(icon('ready'), el('span', '', w.decided))
    card.append(last)
  }
  const more = need || w.expired ? needed(w) : undefined
  if (more) card.append(more)
  return card
}

/** A reply that takes long, in what the owner wrote. The step below it follows without a new drawing. */
export function replyCard(w: WorkItem, open: () => unknown, asks?: Prompt[]) {
  const card = el('section', 'card browser is-reply' + (asks ? ' is-waiting' : '')), line = asks ? 'Needs your approval' : replyStep(w.id), strip = div('strip'), top = button('', open, 'view')
  card.setAttribute('aria-label', w.title)
  card.dataset.job = w.id
  strip.append(el('strong', '', w.title), el('span', asks ? '' : 'reply-step', line))
  top.setAttribute('aria-label', `${w.title}. ${line}. Open the task`)
  top.append(strip)
  card.append(top)
  if (asks) {
    const p = asks[0]!, need = div('need')
    need.append(el('p', '', asks.length > 1 ? asks.length + ' actions to review' : p.title), act('Review', () => review(p), 'primary'))
    card.append(need)
  }
  return card
}
/** What it does right now. */
export function replyStep(id: string) {
  const last = phases.get(id)
  return !store.online ? 'Working on it' : last?.writes ? 'Writing the answer' : stepOf(last?.activity).text
}
export function showReplySteps() {
  for (const card of content.querySelectorAll<HTMLElement>('.card.is-reply')) {
    const line = card.querySelector('.reply-step'), text = replyStep(card.dataset.job!)
    if (line && line.textContent !== text) line.textContent = text
  }
}

/** The part that the card grows by. */
function needed(w: BrowserWork) {
  const { form, question } = w, box = question ? el('form', 'need question') : div('need')
  if (w.expired) {
    const nothing = el('p')
    nothing.append('You didn’t answer in time, so ', el('b', '', 'nothing was sent'), '.')
    box.append(nothing)
    if (canDecide()) box.append(el('small', '', `${store.ws.identity.name} opens the page again and asks with what it says then.`), act('Ask again', () => again(w.id), 'primary'))
  } else if (question) {
    const text = words(el('p'), question.text), open = unfolded.has(question.id)
    box.dataset.prompt = question.id
    box.append(text)
    if (!open && question.text.length > 260) {
      text.className = 'is-long'
      const all = button('Show all', () => {
        unfolded.add(question.id)
        text.className = ''
        all.remove()
      }, 'inline-link')
      box.append(all)
    }
    for (const c of list(question.choices)) box.append(act(c, () => { answered = w.id; return tell(w.id, c, question.id) }, 'choice'))
    box.append(ownAnswer(box as HTMLFormElement, w))
  } else if (form) {
    box.append(...(form.signIn ? signIn(form) : approval(form)))
    box.append(button(form.signIn ? 'Sign in' : 'Review', () => secureForm(w, w.shot && !w.private ? shot(w.id, w.shot) : undefined), 'primary'))
  } else box.append(words(el('p'), w.step), act('Open the page', () => openBrowser({ run: w.id }), 'primary'))
  return box
}
function ownAnswer(form: HTMLFormElement, w: BrowserWork) {
  const row = div('own'), input = el('input'), send = button('', () => form.requestSubmit(), 'round')
  Object.assign(input, { type: 'text', maxLength: 3000, autocomplete: 'off', placeholder: answerText(w), value: jobDrafts.get(draftOf(w)) ?? '' })
  input.setAttribute('aria-label', answerText(w))
  send.append(icon('send'))
  send.setAttribute('aria-label', 'Send your answer')
  send.hidden = !input.value.trim()
  input.oninput = () => {
    jobDrafts.set(draftOf(w), input.value)
    send.hidden = !input.value.trim()
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const text = input.value.trim()
    if (!text || send.disabled) return
    send.disabled = input.readOnly = true
    try {
      answered = w.id
      await tell(w.id, text, w.question!.id)
      jobDrafts.delete(draftOf(w))
    } catch {
      input.setCustomValidity('Not sent. The job may have changed. Try again.')
      input.reportValidity()
      input.setCustomValidity('')
    } finally {
      send.disabled = input.readOnly = false
    }
  }
  row.append(input, send)
  return row
}
const warning = (text: string) => {
  const row = el('p', 'warn')
  row.append(icon('warning'), el('span', '', text))
  return row
}
const open = (f: BrowserForm) => f.secure ? [] : [warning('This page isn’t encrypted. Others could read what you send.')]
function signIn(f: BrowserForm) {
  const where = el('p')
  where.append('Sign in to ', el('b', '', f.site))
  return [where, el('small', '', `${store.ws.identity.name} can’t see what you enter. The sign-in ends with this job.`), ...open(f)]
}
/** Every word about the form is from the page or from us. What the model says about it stays out. */
function approval(f: BrowserForm) {
  const what = el('p'), facts = list(f.summary).length ? list(f.summary).slice(0, 2) : f.details.slice(0, 2).map((d) => day(d.value))
  what.append(el('b', '', f.opens ? 'Open ' + f.site : `“${f.button}”`), ...(f.opens ? [] : [el('span', '', 'on ' + f.site)]), ...facts.map((v) => el('span', '', v)))
  const labels = f.fields.map((v) => v.label).filter(Boolean), asks = labels.slice(0, 3).join(', ') + (labels.length > 3 ? ` and ${labels.length - 3} more` : '')
  return [what, ...open(f), ...(f.fields.length ? [warning(`Sends your details to ${f.site}${asks ? ': ' + asks : ''}`)] : [])]
}

// Out of sight, a card that needs the owner says so above the message field. The card itself never moves.
const hint = button('', () => {
  const card = document.getElementById(hint.dataset.card ?? ''), job = hint.dataset.job
  if (!card) return openBrowser({ run: job })
  card.scrollIntoView({ block: 'center' })
  card.querySelector<HTMLElement>('.need :is(button, input)')?.focus({ preventScroll: true })
}, 'need-hint')
const spoken = el('p', 'reply-status')
hint.hidden = true
spoken.setAttribute('role', 'status')
room.append(hint, spoken)
let said = '', wanted = ''
/** From For You and Tasks: the card in its conversation, and the browser if the message isn't loaded. */
export function showCard(id: string, topic: string) {
  wanted = id
  goto(topic)
  if (topic === (store.topic || store.page.chatId)) arrive()
}
/** Called once the conversation is drawn. */
export function arrive() {
  const id = wanted, here = needs().some((v) => v.id === id && v.topicId === (store.topic || store.page.chatId))
  if (!id || !here) return
  wanted = ''
  const card = content.querySelector<HTMLElement>(`.card.browser[data-job="${id}"]`)
  if (!card) return openBrowser({ run: id })
  card.scrollIntoView({ block: 'center' })
  card.querySelector<HTMLElement>('.view')?.focus({ preventScroll: true })
}
const inView = (n: Element) => {
  const at = n.getBoundingClientRect(), all = scroller.getBoundingClientRect()
  return at.top < all.bottom - 40 && at.bottom > all.top + 40
}
export function placeHint() {
  const name = store.ws?.identity?.name
  if (!name || !store.page) return void (hint.hidden = true)
  const here = store.topic || store.page.chatId
  const waiting = needs().filter((v) => v.kind === 'browser' && v.topicId === here).flatMap((v) => {
    const w = list(store.ws.browserWork).find((j) => j.id === v.id), what = w ? needOf(w) : ''
    return w && what ? [{ w, what }] : []
  })
  const card = (id: string) => content.querySelector<HTMLElement>(`.card.browser[data-job="${id}"]`)
  const next = waiting.find(({ w }) => { const c = card(w.id); return !c || !inView(c.querySelector('.need') ?? c) })
  // The newest message stays above the line, which takes some room.
  const end = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 64
  hint.hidden = !next || store.stage?.key === 'browser'
  content.classList.toggle('has-hint', !hint.hidden)
  if (end && !hint.hidden) scroller.scrollTop = scroller.scrollHeight
  if (next) {
    const c = card(next.w.id), text = `${name} ${next.what[0]!.toLowerCase()}${next.what.slice(1)}`
    if (c) c.id = 'job-' + next.w.id
    hint.dataset.card = c?.id ?? ''
    hint.dataset.job = next.w.id
    const label = text + (c && c.getBoundingClientRect().top > scroller.getBoundingClientRect().top ? ' ↓' : ' ↑')
    if (hint.textContent !== label) hint.replaceChildren(icon('window'), el('span', '', label))
    hint.setAttribute('aria-label', text + '. Show it')
  }
  // A new need is read out once. The focus stays where it is.
  const asks = waiting.map(({ w, what }) => `${name} ${what[0]!.toLowerCase()}${what.slice(1)}: ${w.title ?? ''}`).join('. ')
  if (asks !== said) spoken.textContent = said = asks
}
scroller.addEventListener('scroll', () => placeHint(), { passive: true })

/** A refresh draws the cards again. The keyboard stays on the same part of the same card. */
export function holdCard() {
  const active = document.activeElement as HTMLInputElement | null, card = active?.closest<HTMLElement>('.card.browser'), job = card?.dataset.job
  const parts = (c: Element) => [...c.querySelectorAll<HTMLElement>('button, input')], at = card ? parts(card).indexOf(active!) : -1
  const [from, to] = active?.type === 'text' ? [active.selectionStart, active.selectionEnd] : [null, null], words = active?.textContent
  return () => {
    const find = (id: string) => content.querySelector(`.card.browser[data-job="${id}"]`)
    const settled = answered && list(store.ws.browserWork).find((v) => v.id === answered)
    if (settled && !settled.question) {
      const now = find(answered)
      if (!document.activeElement || document.activeElement === document.body) (now?.querySelector<HTMLElement>('.decided') ?? now?.querySelector<HTMLElement>('.view'))?.focus({ preventScroll: true })
      answered = ''
      return
    }
    const next = job && document.activeElement !== active && find(job)
    if (!next) return
    // Never move from one button to another that decides something else.
    const same = parts(next)[at], field = same instanceof HTMLInputElement
    const target = same && (field === active instanceof HTMLInputElement) && (field || same.textContent === words || same.className === active?.className && !same.closest('.need')) ? same : next.querySelector<HTMLElement>('.view')
    target?.focus({ preventScroll: true })
    if (target instanceof HTMLInputElement) target.setSelectionRange(from, to)
  }
}
/** The job of this conversation that is shown below the name. */
export function statusHere() {
  const here = store.topic || store.page.chatId, mine = new Set(list(store.ws.work).filter((v) => v.kind === 'browser' && v.topicId === here).map((v) => v.id))
  const jobs = list(store.ws.browserWork).filter((w) => mine.has(w.id) && goingOn(w) && !w.expired)
  return jobs.some((w) => needOf(w)) ? 'Waiting for you' : jobs[0] && !jobs[0].yours ? doingOf(jobs[0]) : ''
}
