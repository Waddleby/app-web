import type { HomeDevices } from '../api/contract'
import { button, el, reason } from '../ui/dom'

export type Choice = NonNullable<HomeDevices['choices']>[number]
type Exception = NonNullable<HomeDevices['except']>[number]
type Level = 'none' | 'read' | 'control'
const levels: Record<Level, string> = { none: 'Not shared', read: 'View', control: 'Control' }
const rank = { none: 0, read: 1, control: 2 }
const noRoom = 'No room'
const shown = 200

// Worth a second look before the whole home is shared.
const sensitive = [
  { label: 'Cameras', one: 'camera', many: 'cameras', domains: ['camera'] },
  { label: 'Locks', one: 'lock', many: 'locks', domains: ['lock'] },
  { label: 'Alarms', one: 'alarm', many: 'alarms', domains: ['alarm_control_panel'] },
  { label: 'Presence', one: 'person or tracker', many: 'people and trackers', domains: ['person', 'device_tracker'] },
]
const domain = (id: string) => id.slice(0, id.indexOf('.'))

/** One thing the owner can leave out: a device with all its entities, or an entity without a device. */
interface Row { kind: 'device' | 'entity'; id: string; name: string; room: string; entities: string[]; choices: Choice[] }

function rowsOf(choices: Choice[]) {
  const rows = new Map<string, Row>()
  for (const c of choices) {
    const key = c.device ? 'device ' + c.device : 'entity ' + c.id
    const row = rows.get(key)
    if (row) { row.choices.push(c); row.entities.push(c.id); row.room ||= c.areaId ?? '' }
    else rows.set(key, { kind: c.device ? 'device' : 'entity', id: c.device || c.id, name: c.deviceName || c.name || c.id, room: c.areaId ?? '', entities: [c.id], choices: [c] })
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Shares the whole home except for rooms and devices the owner leaves out. The gateway says what that
 * means for each entity, since one device can hide behind several entries. `ask` gets its answer.
 */
export function wholeHome(page: HomeDevices, choices: Choice[], ask: (except: Exception[]) => Promise<HomeDevices>, changed: () => void) {
  const rows = rowsOf(choices)
  const areas = new Map((page.areas ?? []).map((a) => [a.id, a.name]))
  const names = new Map(rows.map((row) => [row.kind + ' ' + row.id, row.name]))
  const open = new Set<string>()
  let limits = page.except ?? []
  let access = new Map(choices.map((c) => [c.id, c.access ?? 'none']))
  let query = '', only = '', asked = 0, waiting = false, failed = ''

  const own = (kind: Exception['kind'], id: string) => limits.find((x) => x.kind === kind && x.id === id && !x.gone)
  const level = (id: string): Level => access.get(id) ?? 'none'
  const most = (row: Row) => row.entities.map(level).reduce((a, b) => rank[b] > rank[a] ? b : a)

  /** Nothing counts before the gateway answered, so saving waits for it. */
  async function decide(next: Exception[]) {
    const before = limits, turn = ++asked
    limits = next
    waiting = true
    failed = ''
    draw()
    changed()
    try {
      const now = await ask(next)
      if (turn !== asked) return
      limits = now.except ?? []
      access = new Map((now.choices ?? []).map((c) => [c.id, c.access ?? 'none']))
    } catch (e) {
      if (turn !== asked) return
      limits = before
      failed = reason(e)
    }
    waiting = false
    draw()
    changed()
  }
  function limit(kind: Exception['kind'], ids: string[], value: string) {
    const rest = limits.filter((x) => x.kind !== kind || !ids.includes(x.id) || x.gone)
    void decide(value === 'none' || value === 'read' ? [...rest, ...ids.map((id) => ({ kind, id, access: value } as Exception))] : rest)
  }
  function options(name: string, value: Level, top: Level, change: (value: string) => void) {
    const input = el('select')
    input.setAttribute('aria-label', name)
    for (const l of ['control', 'read', 'none'] as const) if (rank[l] <= rank[top]) input.add(new Option(levels[l], l))
    input.value = value
    input.onchange = () => change(input.value)
    return input
  }

  const node = el('div', 'home-whole')
  const missing = el('div')
  const about = el('p')
  const quick = el('div', 'home-quick')
  const list = el('div')
  node.append(missing, about, quick, list)

  function summary() {
    const parts: string[] = []
    for (const s of sensitive) {
      const n = choices.filter((c) => s.domains.includes(domain(c.id)) && level(c.id) !== 'none').length
      if (n) parts.push(n + ' ' + (n === 1 ? s.one : s.many))
    }
    about.textContent = 'Pip sees these devices and can suggest changes to them, also those you add later. You approve each change. '
      + (parts.length ? 'This includes ' + new Intl.ListFormat('en').format(parts) + '.' : 'No camera, lock, alarm or person is shared.')
      + ' Scenes, scripts, automations and groups can still show or change devices you leave out.'
    quick.replaceChildren(...sensitive.filter((s) => choices.some((c) => s.domains.includes(domain(c.id)))).map((s) => {
      const b = button(s.label, () => { only = only === s.label ? '' : s.label; draw() }, 'secondary')
      b.setAttribute('aria-pressed', String(only === s.label))
      return b
    }))
  }

  function draw() {
    summary()
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const wanted = sensitive.find((s) => s.label === only)?.domains
    const rooms = new Map<string, Row[]>()
    for (const row of rows) {
      const id = areas.has(row.room) ? row.room : ''
      const text = [row.name, areas.get(id) ?? noRoom, ...row.choices.flatMap((c) => [c.name, c.id, c.id.replaceAll('_', ' '), c.class])].join(' ').toLowerCase()
      if (!words.every((w) => text.includes(w)) || wanted && !row.entities.some((e) => wanted.includes(domain(e)))) continue
      if (!rooms.has(id)) rooms.set(id, [])
      rooms.get(id)!.push(row)
    }
    const name = (id: string) => areas.get(id) ?? noRoom
    const sorted = [...rooms].sort(([a], [b]) => Number(!a) - Number(!b) || name(a).localeCompare(name(b)))
    const unsure = limits.filter((x) => x.unsure), gone = limits.filter((x) => x.gone && !x.unsure)
    missing.replaceChildren(...notes('Left out until you decide', unsure, () => 'It may belong to something you left out, for example as a replacement or a new device.', 'Share'),
      ...notes('No longer in Home Assistant', gone, (x) => x.kind === 'area'
        ? 'This room was deleted. Everything without a room stays out until you remove this. Leave out what was in it first.'
        : 'It stays out if it comes back. Until you remove this, new devices wait for your decision.', 'Remove'))
    if (failed) missing.append(el('p', 'error', failed))
    list.replaceChildren(...sorted.map(([id, found]) => section(id, name(id), found, words.length > 0 || !!wanted)))
    if (!rooms.size) list.append(el('p', 'blank', 'No matching devices'))
  }

  /** What needs a decision, each with the way to share it again. */
  function notes(title: string, found: Exception[], text: (x: Exception) => string, action: string) {
    if (!found.length) return []
    const box = el('section', 'permission-group'), body = el('div', 'permission-list')
    for (const x of found.slice(0, shown)) {
      const row = el('div', 'permission-row'), words = el('div', 'home-device'), name = names.get(x.kind + ' ' + x.id) || x.name || x.id
      words.append(el('span', '', name), el('small', '', text(x)))
      const drop = button(action, () => decide(limits.filter((l) => l !== x)), 'secondary')
      drop.setAttribute('aria-label', action + ' ' + name)
      row.append(words, drop)
      body.append(row)
    }
    box.append(el('h3', '', title), body)
    if (found.length > 1 && action === 'Share') box.append(button('Share all ' + found.length, () => decide(limits.filter((l) => !found.includes(l))), 'secondary'))
    return [box]
  }

  function section(id: string, name: string, found: Row[], searching: boolean) {
    const box = el('section', 'permission-group'), head = el('div', 'permission-head'), body = el('div', 'permission-list')
    const expanded = searching || open.has(id)
    const out = found.filter((row) => most(row) === 'none').length
    const fold = button(name + ' · ' + found.length + (out ? ' · ' + out + ' left out' : ''), () => {
      if (!open.delete(id)) open.add(id)
      draw()
      ;[...list.querySelectorAll<HTMLElement>('[data-room]')].find((b) => b.dataset.room === id)?.focus({ preventScroll: true })
    })
    fold.dataset.room = id
    fold.disabled = searching
    fold.setAttribute('aria-expanded', String(expanded))
    head.append(fold)
    // Without a room there is nothing to leave out as a whole.
    if (id) head.append(options('Everything in ' + name, own('area', id)?.access ?? 'control', 'control', (value) => limit('area', [id], value)))
    body.hidden = !expanded
    if (expanded) {
      for (const row of found.slice(0, shown)) {
        const line = el('div', 'permission-row'), text = el('div', 'home-device')
        // An entity of a device can have a limit of its own, for example from its room.
        const mine = own(row.kind, row.id), single = row.kind === 'device' ? limits.filter((x) => x.kind === 'entity' && row.entities.includes(x.id)) : []
        const now = most(row), hidden = row.entities.filter((e) => level(e) === 'none').length
        text.append(el('span', '', row.name), el('small', '', now === 'none' && !mine ? 'Left out with a room or until you decide'
          : hidden && now !== 'none' ? hidden + ' of ' + row.entities.length + ' entities left out'
          : row.entities.length > 1 ? row.entities.length + ' entities' : row.entities[0]!))
        const input = options(row.name, mine ? mine.access : now, mine || single.length ? row.choices.some((c) => c.actions) ? 'control' : 'read' : now, (value) => {
          limits = limits.filter((x) => !single.includes(x))
          limit(row.kind, [row.id], value)
          ;[...list.querySelectorAll<HTMLElement>('[data-device]')].find((s) => s.dataset.device === row.id)?.focus({ preventScroll: true })
        })
        input.disabled = now === 'none' && !mine && !single.length
        input.dataset.device = row.id
        line.append(text, input)
        body.append(line)
      }
      if (found.length > shown) body.append(el('small', '', 'Search to see ' + (found.length - shown) + ' more.'))
    }
    box.append(head, body)
    return box
  }

  draw()
  return {
    node,
    search(text: string) { query = text; draw() },
    ready: () => !waiting,
    except: () => limits,
    count() {
      if (waiting) return 'Checking with Home Assistant…'
      const all = rows.map(most)
      const out = all.filter((l) => l === 'none').length
      const view = rows.filter((row, i) => all[i] === 'read' && row.choices.some((c) => c.actions)).length
      return (rows.length - out) + ' of ' + rows.length + ' devices shared' + (view ? ' · ' + view + ' view only' : '')
    },
  }
}
