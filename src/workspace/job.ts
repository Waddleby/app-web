// What one browser job says, asks and needs. The card and the browser panel show the same.
import type { BrowserRun, BrowserStep, BrowserWork } from '../api/contract'
import { http } from '../api/wire'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { icon } from '../ui/icons'
import { act, div, prose, words } from './parts'
import { formVerb, secureForm } from './secure'
import { stepText } from './steps'
import { store } from './store'
import { reload, work } from './sync'

export const states: Record<string, string> = { working: 'Working', waiting: 'Needs you', done: 'Done', stopped: 'Stopped', failed: 'Didn’t work' }
export const goingOn = (w?: BrowserWork) => w?.state === 'working' || w?.state === 'waiting'
export const jobOf = (id?: string) => list(store.ws?.browserWork).find((v) => v.id === id)

export async function shot(id: string, n: number) {
  const { data } = await http(`/browser/runs/${id}/pictures/${n}` as '/browser/runs/{id}/pictures/{n}')
  return 'data:image/jpeg;base64,' + data
}
export async function tell(id: string, text: string, question?: string) {
  await http(`/browser/runs/${id}/message` as '/browser/runs/{id}/message', { text, ...(question ? { question } : {}) })
  reload()
}
/** Declining and asking again came with the same server. */
export const canDecide = () => list(store.page?.capabilities?.features).includes('browserDecisions')
const decide = async (id: string, body: { action: 'again' } | { action: 'decline'; form: string }) => {
  await http(`/browser/runs/${id}/decide` as '/browser/runs/{id}/decide', body)
  reload()
}
export const again = (id: string) => decide(id, { action: 'again' })
export const decline = (id: string, form: string) => decide(id, { action: 'decline', form })
export function stopJob(w: BrowserWork) {
  const find = () => list(store.ws.work).find((v) => v.id === w.id)?.actions, actions = find()
  // Its page closes for good, so ask first, like for any other task that can't be reopened.
  return actions?.stop && act('Stop', () => {
    if (actions.final && !confirm(`Stop “${w.title || 'this job'}”? Its page closes, and you can’t reopen it.`)) return
    // The button can be older than the job.
    const stop = find()?.stop ?? actions.stop!
    return work('stop_browser', { target: stop.target, rev: stop.rev })
  })
}
/** The buttons that move a waiting job on. */
export function answers(w: BrowserWork) {
  const { form, question } = w
  if (w.expired) return canDecide() ? [act('Ask again', () => again(w.id), 'primary')] : []
  if (form) return [act(formVerb(form), () => secureForm(w, w.shot ? shot(w.id, w.shot) : undefined), 'primary')]
  return question?.choices?.map((c) => act(c, () => tell(w.id, c, question.id), 'primary')) ?? []
}

type Entry = { at: string; author?: 'pip' | 'you'; text: string; failed?: boolean; more?: string[] }
type Said = BrowserRun['messages'][number]
/** What the owner approved or declined, as it stood on the page. */
export const decision = ({ decision: d }: Said) => !d || d.kind === 'answer' ? [] : [...(d.button ? [`“${d.button}”`] : []), ...list(d.summary), ...list(d.details).map((v) => (v.label ? v.label + ': ' : '') + v.value), ...(d.unsure ? ['It’s unclear whether this was sent.'] : [])]
export function entries(steps: (Pick<BrowserStep, 'at' | 'kind' | 'state' | 'label' | 'tab'> & { site?: string })[], messages: BrowserRun['messages']): Entry[] {
  // With several tabs, "Read" or "Scrolled" alone doesn't say where.
  const several = new Set(steps.map((s) => s.tab)).size > 1
  const where = (s: { site?: string; kind: string }) => several && s.site && !['open', 'switch', 'close'].includes(s.kind) ? ' · ' + s.site : ''
  return [...steps.map((s) => ({ at: s.at, text: stepText(s) + where(s), failed: s.state === 'failed' })), ...messages.map((m) => ({ at: m.at, author: m.author, text: m.body, more: decision(m) }))]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}
export function entry(e: Entry) {
  const row = el('li', e.author ? 'is-' + e.author : e.failed ? 'is-failed' : '')
  row.append(el('time', '', new Date(e.at).toLocaleTimeString([], { timeStyle: 'short' })))
  if (e.author) row.append(el('b', '', e.author === 'you' ? 'You' : store.ws.identity.name))
  row.append(e.author === 'pip' ? prose(div('said'), e.text) : words(el('span'), e.text))
  if (e.more?.length) row.append(...e.more.map((line) => el('small', '', line)))
  return row
}

// What the owner started to write, for each job and question, until it is sent.
export const drafts = new Map<string, string>()
export const draftOf = (w?: BrowserWork) => w ? w.id + (w.question?.id ?? '') : ''

export const answerText = (w: BrowserWork) => list(w.question?.choices).length ? 'Write your own answer' : 'Your answer'

/** Everything about one job that isn't on its page. It stays in place, so what the owner types survives a refresh. */
export function jobPanel(named: (w: BrowserWork) => string) {
  const need = div('job-need'), log = el('details', 'job-log'), sum = el('summary'), rows = el('ol'), form = el('form', 'job-say'), input = el('input'), send = el('button', 'round')
  Object.assign(input, { type: 'text', maxLength: 3000, autocomplete: 'off' })
  send.append(icon('send'))
  send.setAttribute('aria-label', 'Send to this job')
  form.append(input, send)
  log.append(sum, rows)
  let job: BrowserWork | undefined, steps: BrowserStep[] = [], take: HTMLElement | undefined, asks = false, run: BrowserRun | undefined, asked = '', drawn = '', needed = ''
  input.oninput = () => { drafts.set(draftOf(job), input.value) }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const text = input.value.trim(), to = job, key = draftOf(to)
    if (!text || !to || send.disabled) return
    send.disabled = true
    try {
      await tell(to.id, text, to.question?.id)
      // Words that were written meanwhile stay.
      if (drafts.get(key)?.trim() === text) drafts.delete(key)
      if (draftOf(job) === key && input.value.trim() === text) input.value = ''
    } catch {
      input.setCustomValidity('Not sent. The job may have changed. Try again.')
      input.reportValidity()
      input.setCustomValidity('')
    } finally {
      send.disabled = false
    }
  }
  const load = async (id: string, key: string) => {
    asked = key
    const got = await http(`/browser/runs/${id}` as '/browser/runs/{id}').catch(() => undefined)
    if (asked !== key || !got) return
    run = got
    draw()
  }
  function draw() {
    asks = job?.state === 'waiting' && !job.yours && (!!take || !!job.said || !!job.form || !!job.question)
    need.hidden = !asks
    if (!job) {
      drawn = needed = ''
      log.hidden = form.hidden = true
      return
    }
    const w = job, title = named(w), name = store.ws.identity.name
    const needs = JSON.stringify([w.id, w.state, w.said, w.step, w.form?.id, w.question?.id, w.yours, !!take])
    const key = JSON.stringify([w, steps.length, steps.at(-1)?.state, run?.id, run?.messages.length, run?.steps.length, !!take])
    if (key === drawn) return
    drawn = key
    // A new step must not take the button away that has the keyboard.
    if (asks && needs !== needed) {
      const row = div('row-actions'), stop = stopJob(w)
      row.append(...answers(w))
      if (take) row.append(take)
      if (stop) row.append(stop)
      need.replaceChildren(el('span', 'job-state', w.expired ? 'Expired' : states.waiting), ...(w.said || !w.form ? [words(el('p'), w.said || w.step)] : []), row)
    }
    needed = asks ? needs : ''
    // Live steps are those of one tab.
    const kept = run?.steps ?? [], all = entries(steps.length && new Set(kept.map((s) => s.tab)).size < 2 ? steps : kept, run?.id === w.id ? run.messages : [])
    log.hidden = !all.length
    sum.textContent = `Steps · ${all.length}`
    rows.replaceChildren(...all.slice(-80).reverse().map(entry))
    input.placeholder = w.question ? answerText(w) : w.yours ? `Tell ${name} how to go on` : goingOn(w) ? `Tell ${name} what to change` : 'Ask for something else on this page'
    input.setAttribute('aria-label', `${input.placeholder}, ${title}`)
    form.hidden = w.state === 'stopped'
  }
  return {
    need,
    log,
    form,
    /** Whether the panel says what the job needs. `takes` is the way into the page while Pip has it. */
    show(next: BrowserWork | undefined, live: BrowserStep[] = [], takes?: HTMLElement) {
      if (next?.id !== job?.id) run = undefined
      if (draftOf(next) !== draftOf(job)) input.value = drafts.get(draftOf(next)) ?? ''
      job = next
      steps = live
      take = takes
      if (job) {
        const key = job.id + job.updated + job.state + job.question?.id
        if (key !== asked) load(job.id, key)
      }
      draw()
      return asks
    },
    focus() { input.focus({ preventScroll: true }) },
  }
}
