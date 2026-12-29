// An approval, opened. It shows everything that would run. Closing it decides nothing.
import type { Prompt, PromptDecision, PromptDetails } from '../api/contract'
import { Failure } from '../api/wire'
import { notice } from '../ui/dialog'
import { el, reason } from '../ui/dom'
import { list } from '../ui/format'
import { act, div } from './parts'
import { askAgain, deadline, decidable, decide, expired, find, known, links, outcome, renewable, rows, titleOf, visible } from './prompts'
import { present } from './stage'
import { attempts, store } from './store'
import { reload } from './sync'
import { facts, symbolTile } from './widgets'

type Choice = 'approve' | 'decline' | 'later'
interface Entry {
  prompt: Prompt
  choice: Choice
  /** Everything that would run is on the page. */
  whole: boolean
  box: HTMLElement
  note: HTMLElement
  /** The new wording if the owner changed it. Undefined text can’t be approved. */
  wording(): { text?: string } | undefined
}
/** Wording the owner changed and has not sent. Closing or losing a review keeps it. */
const edits = new Map<string, string>()
let open: { update(): void } | undefined
/** Called after each refresh. What was open can be settled on another device. */
export function syncReview() {
  open?.update()
}

const parts = ['fields', 'effect', 'edit', 'exact', 'approve', 'decline'], text = (v: unknown) => typeof v === 'string'
/** False when something is missing or this page would not show it. */
function whole(d?: PromptDetails) {
  return !!d && Object.keys(d).every((key) => parts.includes(key)) && Array.isArray(d.fields) && d.fields.every((f) => text(f.label) && text(f.value)) && text(d.effect) &&
    !!d.exact?.account && !!d.exact.tool && text(d.exact.arguments) && (!d.edit || text(d.edit.value)) && !!d.approve?.label && !!d.decline?.label
}
/** The server repeats its warnings in this field for a page that does not know them. */
const repeated = 'Check first'
/** What fixed rules on the server found unusual. It informs and blocks nothing. */
function warnings(p: Prompt) {
  const all = list(p.warnings)
  if (!all.length) return ''
  const box = el('section', 'approval-warnings')
  box.append(el('strong', '', repeated), ...all.map((w) => el('p', '', visible(w.text))))
  return box
}

function heading(p: Prompt, title: HTMLElement) {
  const head = div('card-head'), names = div('')
  names.append(title, el('span', '', visible(p.account)))
  head.append(symbolTile(p.symbol), names)
  return head
}
/** In a group every action waits for its own choice, so nothing further down is approved unseen. */
function entry(p: Prompt, title: HTMLElement | undefined, changed: () => void): Entry {
  const d = p.details, box = el('section', 'card approval'), note = el('p', 'approval-note')
  const e: Entry = { prompt: p, choice: title ? 'approve' : 'later', whole: known(p) && whole(d), box, note, wording: () => ({}) }
  if (!e.whole) e.choice = 'later'
  note.setAttribute('role', 'status')
  box.append(heading(p, title ?? el('h2', '', titleOf(p))))
  if (!d) {
    box.append(note)
    return e
  }
  const marked = list(p.warnings).length > 0
  box.append(warnings(p))
  if (list(d.fields).length) box.append(facts(d.fields.filter((f) => !marked || f.label !== repeated).map((f) => ({ label: visible(f.label), text: visible(f.value) }))))
  const exact = el('details', 'fold'), name = el('summary', '', 'Exact request')
  if (d.edit) {
    const label = el('label', 'approval-text', visible(d.edit.label)), original = d.edit.value
    // Text with a hidden mark is shown as it is and can’t be changed.
    if (original === visible(original)) {
      const field = el('textarea')
      field.rows = 3
      field.value = edits.get(p.id) ?? original
      const mark = () => { name.textContent = field.value === original ? 'Exact request' : 'Exact request before your change' }
      field.oninput = () => {
        if (field.value === original) edits.delete(p.id)
        else edits.set(p.id, field.value)
        mark()
        changed()
      }
      e.wording = () => (!field.value.trim() || field.value !== visible(field.value) ? undefined : field.value === original ? {} : { text: field.value })
      label.append(field)
      mark()
    } else label.append(el('pre', '', visible(original)))
    box.append(label)
  }
  box.append(el('p', 'effect', [visible(d.effect), store.ws.identity.name + ' does this once, exactly as shown.'].filter(Boolean).join(' ')))
  if (d.exact) {
    exact.append(name, el('pre', '', visible([d.exact.account, d.exact.tool, '', d.exact.arguments].join('\n'))))
    box.append(exact)
  }
  box.append(note)
  return e
}
/** In a group each action has its own answer. Later leaves it open. */
function choices(e: Entry, changed: () => void) {
  const box = el('fieldset', 'approval-choice'), d = e.prompt.details!
  box.setAttribute('aria-label', titleOf(e.prompt))
  for (const [value, label] of [['approve', visible(d.approve?.label) || 'Approve'], ['decline', visible(d.decline?.label) || 'Decline'], ['later', 'Later']] as [Choice, string][]) {
    const option = el('label'), input = el('input')
    Object.assign(input, { type: 'radio', name: 'choice-' + e.prompt.id, checked: e.choice === value, disabled: value === 'approve' && !e.whole })
    input.onchange = () => {
      e.choice = value
      changed()
    }
    option.classList.toggle('is-destructive', value === 'approve' && !!d.approve?.destructive)
    option.append(input, el('span', '', label))
    box.append(option)
  }
  return box
}

export function review(p: Prompt) {
  const ids = (rows(store.prompts).find((group) => group.some((v) => v.id === p.id)) ?? [p]).filter(decidable).map((v) => v.id), several = ids.length > 1
  let timer: ReturnType<typeof setTimeout> | undefined, entries: Entry[] = [], drawn = '', yes: HTMLButtonElement
  const here = { update }
  const sheet = present({
    key: 'review:' + p.id, label: 'Review', title: several ? ids.length + ' actions to review' : visible(p.title), close: 'Close without deciding',
    closed() {
      clearTimeout(timer)
      if (open === here) open = undefined
    },
  })
  if (!sheet) return
  open = here
  const page = div('approval-page', 'Loading…'), status = el('small'), bar = div('approval-actions')
  status.setAttribute('role', 'status')
  sheet.body.append(page)
  sheet.foot.classList.add('approval-foot')
  load()

  async function load() {
    page.textContent = 'Loading…'
    try {
      const read = await Promise.all(ids.map((id) => store.api.request('prompt.get', { id }, '/prompts/' + id).then((v) => v.prompt, (err: unknown) => {
        if (err instanceof Failure && err.code === 'prompt_gone') return
        throw err
      })))
      if (!sheet!.live()) return
      entries = read.flatMap((v) => (v ? [entry(v, several ? undefined : sheet!.heading, update)] : []))
      if (entries.length < ids.length) reload()
      page.replaceChildren(...entries.map((e) => e.box))
      if (!entries.length) page.append(el('p', 'approval-note', 'This has expired or was already settled.'))
      if (several) for (const e of entries) if (e.prompt.details && known(e.prompt)) e.note.before(choices(e, update))
      update()
    } catch (err) {
      if (sheet!.live()) page.replaceChildren(el('p', '', reason(err)), act('Try again', load, 'secondary'))
    }
  }
  function possible(e: Entry) {
    const now = find(e.prompt.id)
    return known(e.prompt) && e.prompt.state === 'pending' && !!e.prompt.details && !expired(e.prompt) && !!now && decidable(now)
  }
  function decisions(all?: 'decline'): PromptDecision[] | undefined {
    const found: PromptDecision[] = []
    for (const e of entries.filter(possible)) {
      const action = all ?? e.choice
      if (action === 'later') continue
      if (action === 'decline') found.push({ id: e.prompt.id, action })
      else {
        const wording = e.whole && e.wording()
        if (!wording) return
        found.push({ id: e.prompt.id, action, ...wording })
      }
    }
    return found
  }
  function reasonFor(e: Entry, now?: Prompt) {
    if (!now) return 'This is no longer waiting.'
    if (now.state !== 'pending') return outcome(now)
    if (expired(e.prompt)) return 'This has expired.'
    return outcome(e.prompt) || 'Couldn’t load this. Close it and open it again.'
  }
  async function settle(decided?: PromptDecision[]) {
    if (!decided?.length) return
    const sent = decide(decided)
    update()
    try {
      const outcomes = await sent, count = (...states: string[]) => outcomes.filter((o) => states.includes(o.state)).length
      for (const o of outcomes) edits.delete(o.id)
      const clear = count('done', 'declined', 'running') === outcomes.length
      const about = outcomes.map((o) => find(o.id)).flatMap((v) => (v ? [v] : []))
      if (clear && sheet!.live()) sheet!.close()
      // What needs a second look stays open and says so itself.
      if (clear || !sheet!.live())
        notice(outcomes.length === 1 && about[0] ? (about[0].state === 'unknown' ? titleOf(about[0]) + '. ' : '') + outcome(about[0])
          : [['done', count('done')], ['on the way', count('running')], ['declined', count('declined')], ['to check', count('unknown', 'changed', 'expired')]].filter(([, n]) => n).map(([word, n]) => n + ' ' + word).join(' · '))
    } catch (err) {
      if (err instanceof Failure || !sheet!.live()) notice(reason(err))
    }
    update()
  }
  function button(label: string, click: () => unknown, cls: string) {
    const b = act(label, click, cls)
    bar.append(b)
    return b
  }
  /** Buttons are built again only when they mean something else, so a refresh never takes the focus. */
  function foot(kind: string) {
    if (kind === drawn) return
    drawn = kind
    bar.replaceChildren()
    sheet!.foot.replaceChildren(bar, status)
    if (kind === 'open') {
      const only = several ? undefined : entries[0]!.prompt.details!
      button(only ? visible(only.decline?.label) || 'Decline' : 'Decline all', () => settle(decisions('decline')), 'secondary')
      yes = button(only ? visible(only.approve?.label) || 'Approve' : '', () => settle(decisions()), 'go')
    } else {
      button('Close', () => sheet!.close(), 'secondary')
      if (kind === 'lost') button('Check again', () => settle(attempts.get(ids.find((id) => attempts.has(id))!)?.decisions), 'go')
    }
  }
  function update() {
    if (!sheet!.live() || !entries.length) return
    const attempt = ids.map((id) => attempts.get(id)).find((a) => a), left = entries.filter(possible)
    page.inert = !!attempt
    for (const e of entries) {
      const now = find(e.prompt.id), on = left.includes(e)
      const why = !on ? reasonFor(e, now) : !e.whole ? 'This page can’t show all of it, so you can’t approve it here.' : e.wording() ? '' : 'The text is empty or has a hidden character, so you can’t approve it.'
      const again = !!now && !on && renewable(now), said = why + again
      if (e.note.dataset.said !== said) {
        e.note.dataset.said = said
        e.note.replaceChildren(why, ...(now && !on ? [links(now)] : []), ...(again ? [act('Ask again', () => askAgain(now), 'secondary')] : []))
      }
      e.note.classList.toggle('is-unknown', !on && ['unknown', 'changed'].includes(now?.state ?? ''))
      e.box.classList.toggle('is-over', !on)
      for (const input of e.box.querySelectorAll<HTMLInputElement>('input, textarea')) input.disabled = !on || (input.value === 'approve' && input.type === 'radio' && !e.whole)
    }
    foot(attempt?.sent ? 'sending' : attempt ? 'lost' : left.length ? 'open' : 'over')
    clearTimeout(timer)
    const ends = left.map((e) => e.prompt.expiresAt).filter((v) => v !== undefined).sort()
    if (ends[0]) timer = setTimeout(update, Math.min(Date.parse(ends[0]) - Date.now(), 2 ** 30) + 50)
    status.textContent = attempt?.sent ? 'On its way. This can take a minute.'
      : attempt ? 'No answer from the server, so this may have worked. Check again sends the same decision, which never runs twice.'
      : ends[0] ? (left.some((e) => e.prompt.workflow) ? 'Step of a workflow · ' : '') + 'Waits until ' + deadline(ends[0]) : ''
    if (drawn !== 'open') return
    const decided = decisions(), approved = list(decided).filter((d) => d.action === 'approve')
    yes.disabled = !decided?.length
    yes.classList.toggle('is-destructive', several ? left.some((e) => e.choice === 'approve' && e.prompt.details!.approve?.destructive) : !!entries[0]!.prompt.details!.approve?.destructive)
    if (several) {
      const declined = list(decided).length - approved.length
      yes.textContent = [approved.length && 'Approve ' + approved.length, declined && 'Decline ' + declined].filter(Boolean).join(' · ') || (decided ? 'Nothing chosen' : 'Check the text')
    }
  }
}
