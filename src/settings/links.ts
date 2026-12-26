// What Pip has linked: every quiet decision about an account, a day, a sender or a topic,
// with who made it and a way to change it.
import type { DeliveryRule, WorkChange } from '../api/contract'
import { actions } from './form'
import { row } from './rows'
import { tools } from './services'
import { app } from './state'
import { editor, modal, notice } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'
import { list, pretty, uuid } from '../ui/format'
import { store } from '../workspace/store'
import { type Action, type Fields, work } from '../workspace/sync'
import { topicName } from '../workspace/topics'

interface Account { id: string; name: string; service: string }
const accounts = () => tools.accounts() as Account[]
const accountName = (a: Account) => `${tools.title(a.service)} · ${a.name}`

// An older server sends no links. Offer nothing instead of guessing.
export const accountLink = (id: string) => app.state.linked?.accounts.find((a) => a.id === id)
export function areaLabel(id: string) {
  const link = accountLink(id)
  if (!link) return ''
  return link.area ? pretty(link.area) : link.origin === 'owner' ? 'No area' : 'Automatic'
}
function areaReason(id: string) {
  const link = accountLink(id)!
  if (link.origin === 'owner') return 'You chose this'
  if (link.origin === 'learned') return `${app.state.identity.name} worked this out from your corrections and topics`
  return app.state.attention.adaptive ? 'Not set yet' : 'Not set. Learning is off'
}

type Attention = Extract<WorkChange, { action: 'set_attention' }>['attention']
const attention = (change: Attention) => ({
  command: { action: 'set_attention', chatId: app.state.chatId, mode: 'codex', rev: app.state.attention.rev, commandId: uuid(), attention: change },
})
function choice(title: string, name: string, options: [string, string][], value: string) {
  const label = el('label', '', title), input = el('select')
  input.name = name
  for (const [key, text] of options) input.append(new Option(text, key))
  input.value = value
  label.append(input)
  editor.append(label)
  return input
}

export function editAccount(a: Account) {
  const link = accountLink(a.id)
  if (!link) return
  modal('Used for', accountName(a))
  const areas = [...new Set(['work', 'personal', ...Object.keys(app.state.attention.areas), ...(link.area ? [link.area] : [])])]
  const input = choice('Area', 'area', [
    ['auto', 'Automatic'], ...areas.map((key): [string, string] => ['area:' + key, pretty(key)]), ['none', 'No area'],
  ], link.origin !== 'owner' ? 'auto' : link.area ? 'area:' + link.area : 'none')
  const help = el('p')
  editor.append(help)
  input.onchange = () => {
    help.textContent = input.value === 'auto'
      ? `${app.state.identity.name} works it out once two of your corrections or topics agree. Until then no area rule applies.`
      : input.value === 'none'
        ? 'No area rule applies to this account, and it stays that way.'
        : 'Updates from this account follow the notification rule for this area.' + (a.service === 'calendar' ? ' A vacation in this calendar always counts.' : '')
  }
  input.onchange(new Event('change'))
  actions(editor, 'Save', () => {
    const v = input.value
    return attention(v === 'auto' ? { mode: 'auto_account', account: a.id } : { mode: 'account', account: a.id, area: v === 'none' ? '' : v.slice(5) })
  }, null)
}

const days: Record<string, string> = {
  work: 'Workday', ordinary: 'Ordinary day', busy: 'Busy day', off: 'Day off', weekend: 'Weekend', travel: 'Travel day', vacation: 'Vacation', returning: 'Back from vacation',
}
function dayReason() {
  const { origin, detail } = app.state.linked!.day
  return {
    owner: 'You chose this for today',
    calendar: detail ? `From your calendar: ${detail}` : 'From your calendar',
    holiday: 'From your holiday calendar',
    previous: 'Follows your vacation',
    hours: 'From your work hours',
  }[origin] ?? pretty(origin)
}
function editDay() {
  const { mode, origin } = app.state.linked!.day
  modal('Today', 'This applies until midnight. Your calendar and work hours stay as they are.')
  const options = ['work', 'busy', 'off', 'travel', 'vacation'] as const
  const input = choice('Kind of day', 'area', [['auto', 'Automatic'], ...options.map((key): [string, string] => [key, days[key]!])], origin === 'owner' ? mode : 'auto')
  actions(editor, 'Save', () => attention({ mode: 'today', area: input.value as (typeof options)[number] | 'auto' }), null)
}

const deliveries: Record<string, string> = {
  brief: 'Save for a brief', important: 'Important only', sunday: 'Save for Sunday', important_sunday: 'Important now, the rest on Sunday',
}
const scopes: Record<string, string> = { all: 'All updates', updates: 'Software updates', repairs: 'Repairs' }
function sourceName(source: string) {
  // One Google sign-in backs several services, so only its name fits all of them.
  const known = accounts().filter((a) => a.id === source || a.id.startsWith(source + '.'))
  return known.length > 1 ? known[0]!.name : known[0] ? accountName(known[0]) : tools.title(source.split('_')[0]!)
}
async function change<A extends Action>(action: A, fields: Fields<A>, done: string) {
  try {
    await work(action, fields)
    notice(done)
  } catch (error) {
    notice(reason(error))
  }
}
function editRule(rule: DeliveryRule) {
  modal('Delivery', `${sourceName(rule.connector)} · ${scopes[rule.scope] ?? pretty(rule.scope)}`)
  const known = Object.hasOwn(deliveries, rule.delivery)
  const input = choice('When updates reach you', 'status', [
    ...(known ? [] : [[rule.delivery, pretty(rule.delivery)] as [string, string]]), ...Object.entries(deliveries), ['default', 'Remove this rule'],
  ], rule.delivery)
  actions(editor, 'Save', () => ({
    command: { action: 'edit_delivery', chatId: app.state.chatId, mode: 'codex', commandId: uuid(), target: rule.id, rev: rule.rev, status: input.value },
  }), null)
}

function section(box: Element, title: string, rows: Element[], note = '') {
  if (!rows.length) return
  const line = el('div', 'section-title')
  line.append(el('h2', '', title))
  box.append(line, ...rows)
  if (note) box.append(el('small', '', note))
}

export function linksPage(box: Element) {
  if (!app.state.linked) return void box.append(el('p', 'empty', 'Update your server to see this page.'))
  box.append(el('p', '', `What ${app.state.identity.name} filed for you, who decided it, and how to change it.`))
  section(box, 'Today', [row('', days[app.state.linked.day.mode] ?? pretty(app.state.linked.day.mode), dayReason(), editDay, 'Change')])
  section(box, 'Accounts', accounts().filter((a) => accountLink(a.id)).map((a) =>
    row(a.service, accountName(a), `${areaLabel(a.id)} · ${areaReason(a.id)}`, () => editAccount(a), 'Change')))
  const saved = el('div')
  saved.id = 'saved-links'
  box.append(saved)
  savedLinks()
}

/** Links kept in the workspace. sync.ts redraws them after every change. */
export function savedLinks() {
  const box = document.querySelector('#saved-links')
  if (!box) return
  box.replaceChildren()
  const { ws } = store
  if (!ws) return void box.append(el('p', '', 'Loading…'))
  section(box, 'Senders and alerts', list(ws.notificationAreas).map((m) =>
    row('', m.label, `${pretty(m.area)} · ${sourceName(m.source)} · You corrected this`, () => {
      if (confirm(`Stop filing “${m.label}” under ${pretty(m.area)}?`)) change('clear_notification_area', { target: m.id, rev: ws.attention!.rev }, 'Correction removed')
    }, 'Remove')))
  section(box, 'Delivery rules', list(ws.deliveryRules).map((r) =>
    row('', sourceName(r.connector), `${scopes[r.scope] ?? pretty(r.scope)} · ${deliveries[r.delivery] ?? pretty(r.delivery)} · You asked for this`, () => editRule(r), 'Change')))
  section(box, 'Topic links', list(ws.links).map((l) =>
    row('', l.title, [pretty(l.kind), topicName(l.topicId), l.reference !== l.title && l.reference, l.source && sourceName(l.source), l.inactive && 'Account not connected'].filter(Boolean).join(' · '), () => {
      if (confirm(`Remove the link to “${l.title}” from ${topicName(l.topicId)}?`)) change('forget_link', { target: l.id, rev: l.rev }, 'Link removed')
    }, 'Remove')), 'Updates that match a link go to its topic.')
  const groups = new Set(list(ws.matterNodes).map((n) => n.cluster)).size
  const learned = list(ws.attention?.learned).length
  const more: Element[] = []
  if (groups) more.push(row('', 'Grouped updates', `${groups} ${groups === 1 ? 'person or issue' : 'people and issues'}`, () => { location.hash = '#settings/activity' }, '›'))
  if (learned) more.push(row('', 'What I learned', `${learned} ${learned === 1 ? 'preference' : 'preferences'} in Your Day`, () => { location.hash = '#settings/day' }, '›'))
  section(box, 'On other pages', more)
}

/** Opens the area choice from the account's own page. */
export function areaButton(a: Account) {
  const label = areaLabel(a.id)
  return label ? button('Used for: ' + label, () => editAccount(a), 'secondary') : null
}
