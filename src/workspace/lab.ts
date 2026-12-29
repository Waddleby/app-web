// How updates were judged: what the screening model voted, next to what the assistant decided. The server counts, and nothing
// here changes a setting. The Apple app shows the same report.
import type { Evaluation, Lab, LabEvent, LabQuery, ScreeningMode, Trial } from '../api/contract'
import { app } from '../settings/state'
import { el } from '../ui/dom'
import { list, pretty, when } from '../ui/format'
import { icon } from '../ui/icons'
import { act, div } from './parts'
import { store } from './store'
import { work } from './sync'

const periods: [LabQuery['days'], string][] = [[1, '24 hours'], [7, '7 days'], [30, '30 days']]
// The setup generator uses the same names.
const modes: Record<ScreeningMode['mode'], [string, string]> = {
  shadow: ['Compare only', 'The model voted, but its votes held nothing back.'],
  filter: ['Skip what’s clearly routine', 'Updates that the model clearly voted out were never checked.'],
}
const sources: Record<string, string> = { homeassistant: 'Home Assistant', github: 'GitHub', history: 'Earlier conversation' }
let days: LabQuery['days'] = 7
let report: Lab | null = null, events: LabEvent[] = [], next: string | undefined
let failed: '' | 'report' | 'older' = ''
/** The row whose mark could not be confirmed. */
let unsure = ''
let turn = 0, loading = false
/** Rows and sections the owner opened. They stay open when the report is read again. */
const opened = new Set<string>()
let body: HTMLElement | null = null

const count = (n: number) => n.toLocaleString()
const some = (n: number, one: string, many = one + 's') => count(n) + ' ' + (n === 1 ? one : many)
const me = () => app.state.identity.name

/** Fills the settings page. A sync asks again and again, so an open report stays as it is. */
export function decisionLab(pane: Element, tools: Element) {
  if (body?.isConnected) return
  const choice = el('fieldset', 'lab-period')
  choice.append(el('legend', '', 'Period'))
  for (const [value, title] of periods) {
    const option = el('label'), input = el('input')
    Object.assign(input, { type: 'radio', name: 'lab-period', value, checked: value === days })
    input.onchange = () => {
      days = value
      opened.clear()
      read()
    }
    option.append(input, el('span', '', title))
    choice.append(option)
  }
  body = div('lab')
  body.setAttribute('aria-live', 'off')
  tools.replaceChildren(act('Refresh report', () => read()))
  pane.replaceChildren(
    el('p', '', 'Compares what the screening model voted with what ' + me() + ' decided when sorting your updates.'),
    note('info', 'This page only compares past decisions. It changes no setting and asks no model. The one thing with an effect is marking an update as missed.'),
    choice, body,
  )
  report = null
  read()
}

async function read(older = false) {
  const mine = ++turn, range = days
  loading = true
  draw()
  try {
    const params: LabQuery = { days: range, ...(older && next ? { before: next } : {}) }
    const { lab } = await store.api.request('lab.review', params, '/lab?' + new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])))
    if (mine !== turn) return
    failed = unsure = ''
    if (older) {
      // Only the first page belongs to the counts on screen.
      const known = new Set(events.map((e) => e.id))
      events = [...events, ...lab.recent.filter((e) => !known.has(e.id))]
    } else {
      report = lab
      events = lab.recent
    }
    next = lab.next
  } catch {
    if (mine !== turn) return
    failed = older ? 'older' : 'report'
  }
  loading = false
  draw()
}

function draw() {
  if (!body?.isConnected) return
  const box = body, focus = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('.lab [data-key]')?.dataset.key
  box.setAttribute('aria-busy', String(loading))
  box.replaceChildren()
  if (!report || report.days !== days) {
    if (failed && !loading) {
      const problem = note('info', 'No report available. Check your connection and server version.')
      problem.setAttribute('role', 'alert')
      return box.append(problem, act('Try again', () => read(), 'secondary'))
    }
    const wait = el('p', '', 'Comparing decisions…')
    wait.setAttribute('role', 'status')
    return box.append(wait)
  }
  if (failed === 'report') box.append(act('Refresh failed. Try again', () => read(), 'secondary'))
  screening(box, report)
  filters(box, report)
  totals(box, report)
  if (report.evaluation) checks(box, report.evaluation)
  feedback(box, report)
  recent(box)
  // Reading again replaces the row the owner is on.
  if (focus) [...box.querySelectorAll<HTMLElement>('[data-key]')].find((n) => n.dataset.key === focus)?.querySelector<HTMLElement>('summary, button')?.focus({ preventScroll: true })
}

function note(symbol: string, text: string, cls = '') {
  const line = el('p', 'lab-note ' + cls), words = el('span', '', text)
  line.append(icon(symbol), words)
  return line
}
function section(box: Element, title: string, help = '') {
  const part = el('section', 'lab-part')
  part.setAttribute('aria-label', title)
  part.append(el('h2', '', title))
  if (help) part.append(el('p', '', help))
  box.append(part)
  return part
}
function facts(box: Element, rows: [string, string | number | undefined][]) {
  const all = el('dl', 'lab-facts')
  for (const [label, value] of rows) {
    if (value === undefined) continue
    const row = div('')
    row.append(el('dt', '', label), el('dd', '', typeof value === 'number' ? count(value) : value))
    all.append(row)
  }
  box.append(all)
}
function fold(key: string, build: (inside: HTMLElement) => void, ...head: (Node | string)[]) {
  const details = el('details', 'lab-fold'), summary = el('summary'), inside = div('lab-inside')
  details.dataset.key = key
  details.open = opened.has(key)
  details.ontoggle = () => {
    if (details.isConnected) opened[details.open ? 'add' : 'delete'](key)
  }
  summary.append(...head)
  build(inside)
  details.append(summary, inside)
  return details
}

/** When the mode that ended first has left the period. */
const clean = (used: ScreeningMode[]) => new Date(Math.min(...used.map((m) => Date.parse(m.last))) + days * 86_400_000).toISOString()
/** The answer first: what screening would have dropped, and what that would have cost. */
function screening(box: Element, lab: Lab) {
  const part = section(box, 'Screening compared with ' + me(), lab.since ? 'Updates since ' + when(lab.since) + '.' : '')
  const used = list(lab.modes)
  if (!used.length) part.append(note('info', 'The screening model wasn’t asked in this period. It is off, or no update needed it.'))
  for (const m of used) {
    const [name, meaning] = modes[m.mode]
    const row = div('lab-mode')
    row.append(el('strong', '', 'Screening: ' + name), el('small', '', meaning),
      el('small', '', some(m.requests, 'request') + ', from ' + when(m.first) + ' to ' + when(m.last)))
    part.append(row)
  }
  if (used.length > 1)
    part.append(note('info', 'Two screening modes ran in this period, and the numbers below mix them. The last ' + periods.find(([n]) => n === days)![1] + ' hold a single mode from ' + when(clean(used)) + ', if you don’t switch again.', 'is-warning'))
  const numbers = el('dl', 'lab-numbers')
  const tell = (label: string, value: string, meaning: string, cls = '') => {
    const card = div(cls), words = el('dd', 'lab-meaning', meaning)
    card.append(el('dt', '', label), el('dd', 'lab-number', value), words)
    numbers.append(card)
  }
  tell('Updates in this period', count(lab.observations), count(lab.compared) + ' of them can be compared. The others were critical or protected, replaced by newer data, or aren’t finished.')
  part.append(numbers)
  if (!lab.scored) return void part.append(el('p', '', 'There are no screening votes to compare yet.'))
  const { scorer, baseline } = lab
  tell('Screening would drop', count(lab.compared - scorer.kept), me() + ' would not see these updates. That is the work screening saves.')
  tell('Potential misses', count(scorer.risks), 'Screening would drop these, but they turned out useful: they reached you, went into a brief or were kept as context, or you marked them. Fewer is better.'
    + (used.some((m) => m.mode === 'filter') ? ' This includes updates that screening itself put into a brief or kept as context.' : ''), scorer.risks ? 'is-risk' : '')
  tell('Not verified', count(scorer.unverified), 'Screening would drop these too, but there is no finished check of them. A miss could hide here.')
  tell('Fewer groups to check', count(baseline.groups - scorer.groups), me() + ' checks related updates together. There would be ' + some(scorer.groups, 'group') + ' to check instead of ' + count(baseline.groups) + '. Large groups can take more than one check.')
  if (!scorer.risks) return
  const misses = list(lab.misses), all = div('lab-events')
  part.append(el('h3', '', 'Potential misses'), all)
  for (const e of misses) all.append(event(e, 'miss'))
  if (misses.length < scorer.risks)
    all.append(el('small', '', misses.length ? `The newest ${count(misses.length)} of ${count(scorer.risks)}.` : 'These can’t be listed.'))
}

function filters(box: Element, lab: Lab) {
  if (!lab.compared) return void section(box, 'Compare filters', 'Comparisons start when new routine updates finish processing.')
  const part = section(box, 'Compare filters', 'The bars show how many updates each filter lets through to ' + me() + '.')
  const trial = (title: string, meaning: string, t: Trial) => {
    const row = div('lab-trial'), head = div('lab-trial-head'), bar = el('progress')
    const kept = count(t.kept) + ' of ' + count(lab.compared)
    head.append(el('strong', '', title), el('span', '', kept))
    Object.assign(bar, { max: lab.compared, value: t.kept })
    bar.setAttribute('aria-label', title + ': updates that reach ' + me())
    row.append(head, el('small', '', meaning), bar,
      el('small', t.risks ? 'is-risk' : '', [some(t.risks, 'potential miss', 'potential misses'), count(t.unverified) + ' not verified', some(t.groups, 'group')].join(' · ')))
    part.append(row)
  }
  trial('Review every group', 'No filter. ' + me() + ' checks everything.', lab.baseline)
  trial('Learn local patterns', 'Your server skips readings that are usual for the time of day.', lab.adaptive)
  if (lab.scored) trial('Apply screening votes', 'Updates that the screening model votes out are skipped.', lab.scorer)
}

function totals(box: Element, lab: Lab) {
  const part = section(box, 'What happened')
  facts(part, [
    ['Incoming updates', lab.observations], ['Replaced by fresher data', lab.replaced], ['Critical bypasses', lab.direct],
    ['Misses you flagged', lab.flagged], ['Agent calls', lab.calls],
    ['Agent tokens', lab.reported ? lab.tokens : 'Not reported'],
    ['Screening tokens', lab.screening || undefined],
    ['Median agent time', lab.medianMs === undefined ? undefined : count(lab.medianMs) + ' ms'],
  ])
  if (lab.calls) part.append(el('small', '', `Tokens from ${count(lab.reported)} of ${some(lab.calls, 'call')}, without screening.`))
  else if (lab.screening) part.append(el('small', '', 'Screening is counted separately.'))
}

const results: Record<string, string> = { '': 'No result', quiet_hours: 'Hold for morning', familiar: 'Routine', learning: 'Learn again', silent: 'Stay quiet' }
function checks(box: Element, suite: Evaluation) {
  const result = (text: string) => results[text] ?? pretty(text)
  const part = section(box, 'Proactive checks', 'Fixed, made-up examples that run through your server’s rules. They use no model and don’t depend on the period.')
  if (!suite.cases.length) return void part.append(el('small', '', 'No scenarios available'))
  part.append(fold('checks', (inside) => {
    for (const area of [...new Set(suite.cases.map((c) => c.area))].sort()) {
      inside.append(el('h3', '', area))
      for (const c of suite.cases.filter((v) => v.area === area)) {
        const row = div('lab-case')
        row.append(el('span', '', c.input), el('small', c.actual === c.expected ? '' : 'is-risk',
          c.actual === c.expected ? 'Passed · ' + result(c.actual) : `Failed · Actual: ${result(c.actual)} · Expected: ${result(c.expected)}`))
        inside.append(row)
      }
    }
  }, `${count(suite.passed)} of ${count(suite.cases.length)} scenarios passed`))
}

function feedback(box: Element, lab: Lab) {
  const f = lab.feedback, trends = list(f.trends), silent = Object.entries(lab.silent ?? {}).map(([why, n]) => [pretty(why), n ?? 0] as [string, number])
  const part = section(box, 'Your feedback', 'Based on your ratings. Time and tokens are for whole replies.')
  const skills = f.replies + f.usefulSkills + f.pausedSkills > 0
  facts(part, [
    ['Useful updates', f.helpful], ['Not useful', f.dismissed], ['Missed updates', lab.flagged],
    ...(skills ? [
      ['Helpful skill versions', f.usefulSkills], ['Paused by feedback', f.pausedSkills], ['Replies using personal skills', f.replies],
      ['Median reply time', f.medianMs === undefined ? undefined : (f.medianMs / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' s'],
      ['Reported tokens', f.reported ? f.tokens : undefined],
    ] as [string, string | number | undefined][] : []),
  ])
  if (trends.length)
    facts(section(box, 'Outcomes over time', 'Compared with the period before. Counts change when you undo feedback.'),
      trends.map((t) => [t.kind, count(t.current) + ' · previously ' + count(t.previous)]))
  if (silent.length)
    section(box, 'Kept quiet', 'Failed checks and updates kept for a brief are counted separately.')
      .append(fold('silent', (inside) => facts(inside, silent.sort(([a], [b]) => a.localeCompare(b))), some(silent.reduce((sum, [, n]) => sum + n, 0), 'silent update')))
}

function recent(box: Element) {
  const part = section(box, 'Recent decisions', `Mark what ${me()} should have told you. Similar changes get more attention for 30 days.`)
  if (!events.length) return void part.append(el('small', '', 'No connector updates in this period.'))
  const all = div('lab-events')
  for (const e of events) all.append(event(e, 'recent'))
  part.append(all)
  if (next) {
    const more = act(failed === 'older' ? 'Retry older updates' : 'Show older updates', () => read(true), 'secondary')
    more.disabled = loading
    part.append(more)
  }
}

function why(e: LabEvent) {
  if (e.critical) return 'The app asked for a check right away. Your alert settings still apply.'
  switch (e.reason) {
    case 'replaced': return 'A newer reading arrived before this one needed a check.'
    case 'familiar': return 'As usual for this time of day.'
    case 'triage_noise': return 'The quick check found only routine changes.'
    case 'triage_context': return me() + ' kept this for context without interrupting you.'
    case 'triage_digest': return 'Screening saved this for a brief without a further check.'
    case 'no_update': return me() + ' found no useful next step.'
    case 'timely': return 'This needed timely attention.'
    case 'quiet_hours': case 'background': case 'learned_brief': case 'frequency': return 'Saved for a brief so it wouldn’t interrupt you.'
    case 'muted': return 'You muted this.'
    case 'superseded': return 'The facts changed before this was sent.'
    case '': return e.priority ? 'Priority check.' : 'Waiting for an assessment.'
    default: return 'Decision · ' + e.reason.replaceAll('_', ' ')
  }
}
function elapsed(ms: number) {
  if (ms < 1000) return ms + ' ms'
  const all = Math.round(ms / 1000), parts: [number, string][] = [[Math.floor(all / 3600), 'h'], [Math.floor(all / 60) % 60, 'min'], [all % 60, 's']]
  return parts.filter(([n]) => n).map(([n, unit]) => n + ' ' + unit).join(' ')
}
/** Only where an update came from and what happened to it. The report carries no text of it. */
function event(e: LabEvent, place: string) {
  const main = div('lab-event'), key = place + ' ' + e.id
  main.append(el('strong', '', e.resource || app.names[e.source] || sources[e.source] || pretty(e.source)),
    el('small', '', [e.marked ? 'Marked as missed' : e.critical ? 'Critical' : '', pretty(e.state), when(e.at)].filter(Boolean).join(' · ')))
  return fold(key, (inside) => {
    inside.append(el('p', '', why(e)))
    facts(inside, [
      ['Local pattern', e.pattern ? pretty(e.pattern) : undefined], ['Prior checks', e.pattern && e.examples ? e.examples : undefined],
      ['Screening vote', e.vote ? pretty(e.vote) : undefined], ['Updates checked together', e.group || undefined],
      ['Time to decision', e.elapsedMs === undefined ? undefined : elapsed(e.elapsedMs)],
      ...(e.instructionBytes + e.contextBytes ? [
        ['Instructions for this group', count(e.instructionBytes) + ' B'], ['Input for this group', count(e.contextBytes) + ' B'],
        ['Tool descriptions for this group', count(e.toolBytes) + ' B'],
      ] as [string, string][] : []),
    ])
    if (e.marked || e.canMark) inside.append(act(e.marked ? 'Undo missed update' : me() + ' missed this', () => mark(e, key), 'secondary'))
    if (unsure === key) {
      const problem = el('p', '', 'Couldn’t confirm this change.')
      problem.setAttribute('role', 'alert')
      inside.append(problem, act('Refresh to check', () => read(), 'secondary'))
    }
  }, main)
}
async function mark(e: LabEvent, key: string) {
  try {
    await work(e.marked ? 'clear_missed' : 'mark_missed', { target: e.id })
  } catch {
    unsure = key
    return draw()
  }
  await read()
}
