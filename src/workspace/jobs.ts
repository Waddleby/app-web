// Jobs of the assistant in the shared browser: a card that keeps up, and what happened step by step.
import type { BrowserRun, BrowserWork, Message } from '../api/contract'
import { http } from '../api/wire'
import { enlarge } from '../ui/lightbox'
import { button, el, reason } from '../ui/dom'
import { list } from '../ui/format'
import { openBrowser } from './browser'
import { outside } from './cards'
import { act, div, prose, symbol } from './parts'
import { brokenEntry, endedEntry, resultOf, sessionClosed } from './session'
import { present } from './stage'
import { answers, entry, goingOn, shot, states, stopJob } from './job'
import { siteOf, stepText } from './steps'
import { store } from './store'

const secure = (link = '') => URL.canParse(link) && new URL(link).protocol === 'https:'
/** A card keeps up with its job for as long as the server knows it. */
export const current = (w: BrowserWork) => list(store.ws?.browserWork).find((v) => v.id === w.id) ?? w

/** Where each job has its newest card. A follow-up moves the card down. */
export function placeJobs(messages: Message[]) {
  const last = new Map<string, string>()
  for (const m of messages) for (const w of list(m.jobs)) last.set(w.id, m.id)
  return last
}
/**
 * The cards of a message, without those that moved on. The result of a finished job is a message of its own
 * and opens the session. One that broke off leaves a small entry.
 */
export const jobCards = (m: Message, places: Map<string, string>) =>
  list(m.jobs).filter((w) => (places.get(w.id) ?? m.id) === m.id).flatMap((v) => {
    const w = current(v)
    // A task gets the report and answers for itself. Its session stays where the card was.
    if (w.for === 'task' && ['done', 'failed'].includes(w.state)) return [endedEntry(w, w.title || 'Browser')]
    return w.state === 'done' ? [] : ['failed', 'stopped'].includes(w.state) ? [brokenEntry(w, w.title || 'Browser')] : [browserCard(v.title || 'Browser', v)]
  })

// Only the newest picture of a card stays. A replay loads its own.
const seen = new Map<string, { n: number; url: string }>()

/** The page as the assistant sees it, and what the job does or needs. */
export function browserCard(title: string, shown: BrowserWork) {
  const w = current(shown), known = !!states[w.state], card = el('section', 'card browser' + (known ? ' is-' + (w.yours ? 'yours' : w.state) : ''))
  const name = store.ws.identity.name, going = goingOn(w)
  card.setAttribute('aria-label', title)
  const words = div('progress')
  words.append(el('span', 'state', w.yours ? 'You’re in control' : states[w.state] ?? 'Update'), el('strong', '', title))
  // The last step of a finished job only repeats its state.
  if (!w.yours && !w.form && w.step !== states[w.state]) words.append(el('span', '', w.question?.text ?? w.step))
  const link = secure(w.link) ? w.link! : '', site = siteOf(w.link ?? '')
  if (site) words.append(el('small', '', site + (link ? '' : ' · not encrypted')))
  const show = () => (going ? openBrowser({ run: w.id }) : replay(w.id, title))
  // The same shape as the preview it turns into. Only what the job needs is added.
  if (w.shot) {
    const n = w.shot, open = button('', show, 'view'), img = el('img'), before = seen.get(w.id)
    open.setAttribute('aria-label', going ? 'Watch ' + name + ' work' : 'Show what ' + name + ' did')
    img.alt = w.yours ? 'The page before you took over' : 'The page as ' + name + ' sees it'
    // The last picture stays until the next one is here.
    if (before) img.src = before.url
    if (before?.n !== n) shot(w.id, n).then((url) => {
      seen.set(w.id, { n, url })
      img.src = url
    }, () => { if (!before) open.remove() })
    open.append(img)
    card.append(open)
  }
  card.append(words)
  const row = div('controls')
  if (going) {
    const next = answers(w), stop = stopJob(w)
    // Without a button for it, the next step is on the page or needs words.
    const theirs = w.state === 'waiting' && !next.length
    row.append(...next, act(theirs ? (w.question ? 'Answer' : 'Open the page') : w.state === 'waiting' ? 'Open' : 'Watch', show, theirs ? 'primary' : ''))
    if (stop) row.append(stop)
  } else if (known) {
    row.append(act('What ' + name + ' did', () => replay(w.id, title)))
    if (link) row.append(outside('View the page', link, 'open'))
  }
  if (row.childNodes.length) card.append(row)
  return card
}

/** Shows a job again, one step after the other. The record comes from the server and not from a model. */
export async function replay(id: string, title: string, page = '', result?: Message) {
  const sheet = present({ key: 'job:' + id, label: 'Browser', title, closed: sessionClosed })
  if (!sheet) return
  const note = el('p', 'work-done', 'Loading…')
  sheet.body.append(note)
  let run: BrowserRun
  try {
    run = await http(`/browser/runs/${id}` as '/browser/runs/{id}')
  } catch (err) {
    note.textContent = 'Couldn’t load the steps. ' + reason(err)
    return
  }
  if (!sheet.live()) return
  if (!run.steps.length && !run.messages.length) return void (note.textContent = 'Nothing was opened.')
  // The full report comes first. The steps below it say how Pip got there.
  const ended = result ? Date.parse(result.createdAt) + 1500 : Infinity, report = run.messages.findLast((v) => v.author === 'pip' && Date.parse(v.at) <= ended && !['queued', 'running', 'waiting'].includes(run.state))
  const { steps } = run, thread = run.messages.filter((v) => v !== report), shots = new Map<number, Promise<string>>(), view = div('replay'), frame = div('browse-page'), img = el('img'), target = div('browse-target'), caption = el('p'), rows = el('ol', 'replay-steps')
  target.setAttribute('aria-hidden', 'true')
  caption.setAttribute('aria-live', 'polite')
  const grow = button('', () => img.src && enlarge(img.src, img.alt))
  grow.setAttribute('aria-label', 'Enlarge the picture')
  grow.append(img)
  frame.append(grow, target)
  let at = 0
  const picks: HTMLElement[] = []
  const back = symbol('back', 'Previous step', () => go(at - 1)), next = symbol('back', 'Next step', () => go(at + 1)), bar = div('replay-bar')
  next.classList.add('is-forward')
  bar.append(back, caption, next)
  // A step without a picture of its own shows the page as it was before.
  const source = (i: number) => steps.slice(0, i + 1).findLast((s) => s.picture)
  async function go(i: number) {
    at = Math.min(steps.length - 1, Math.max(0, i))
    const s = steps[at]!, from = source(at)
    back.disabled = !at
    next.disabled = at === steps.length - 1
    caption.textContent = stepText(s)
    for (const [n, pick] of picks.entries()) pick.setAttribute('aria-current', String(n === at))
    target.hidden = true
    frame.hidden = !from
    if (!from) return
    if (!shots.has(from.n)) shots.set(from.n, shot(id, from.n))
    const url = await shots.get(from.n)!.catch(() => '')
    if (!sheet!.live() || steps[at] !== s) return
    frame.hidden = !url
    if (!url) return void shots.delete(from.n)
    img.alt = 'The page at this step'
    img.src = url
    await img.decode().catch(() => {})
    const { box } = s
    if (steps[at] !== s || !box || from !== s || !img.naturalWidth) return
    const part = (v: number, all: number) => (v / all) * 100 + '%'
    Object.assign(target.style, { left: part(box.x, img.naturalWidth), top: part(box.y, img.naturalHeight), width: part(box.width, img.naturalWidth), height: part(box.height, img.naturalHeight) })
    target.hidden = false
  }
  // What was said stands between the steps, where it happened.
  let said = 0
  const speak = (until: number) => {
    for (; thread[said] && Date.parse(thread[said]!.at) < until; said++) rows.append(entry({ at: thread[said]!.at, author: thread[said]!.author, text: thread[said]!.body }))
  }
  for (const [i, s] of steps.entries()) {
    speak(Date.parse(s.at))
    const row = el('li', 'is-' + s.state), pick = button('', () => go(i))
    pick.append(el('time', '', new Date(s.at).toLocaleTimeString([], { timeStyle: 'short' })), el('span', '', stepText(s)))
    picks.push(pick)
    row.append(pick)
    rows.append(row)
  }
  speak(Infinity)
  if (report && result && resultOf(result)) {
    // The conversation next to this shows the same.
    const fold = el('details', 'fold')
    fold.append(el('summary', '', 'Result'), prose(div('reading'), report.body))
    view.append(fold)
  } else if (report) view.append(prose(div('reading'), report.body))
  if (secure(page)) view.append(outside('View the page', page, 'open'))
  if (report && (steps.length || thread.length)) view.append(el('h3', 'replay-head', 'What ' + store.ws.identity.name + ' did'))
  if (steps.length) view.append(bar, frame)
  view.append(rows)
  if (steps.length && !steps.some((s) => s.picture)) view.append(el('p', 'work-done', 'Pictures are deleted after seven days.'))
  note.replaceWith(view)
  if (steps.length) go(steps.length - 1)
}
