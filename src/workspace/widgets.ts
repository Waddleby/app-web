// What a connector or Pip shows under a reply. The server combines blocks, and each is drawn once, here.
import type { Widget, WidgetBadge, WidgetBlock, WidgetChart, WidgetItem, WidgetLink, WidgetList, WidgetMap, WidgetStatus, WidgetValue } from '../api/contract'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { icon } from '../ui/icons'
import { appleMap, distance, journeysCard, outside, sketch, travelTime, weatherCard } from './cards'
import { gallery } from './files'
import { act, div } from './parts'
import { store } from './store'
import { threadLink } from './threads'

const symbols: Record<string, string> = {
  calendar: 'calendar', chat: 'chat', chart: 'chart', door: 'door', drive: 'document', home: 'home', image: 'image', issue: 'circle', list: 'tasks', mail: 'mail', map: 'journeys', news: 'document', note: 'document',
  pull: 'pull', route: 'journeys', tasks: 'tasks', terminal: 'terminal', thermometer: 'thermometer', train: 'journeys', weather: 'day',
}
export function symbolTile(name = '') {
  const tile = el('span', 'widget-symbol')
  tile.append(icon(Object.hasOwn(symbols, name) ? symbols[name]! : 'info'))
  return tile
}
const tones = ['info', 'attention', 'warning', 'good', 'bad']
const tone = (name?: string) => (name && tones.includes(name) ? ' is-' + name : '')
const rowsShown = 5

/** Times as they are where the thing happens, not on this device. */
function clock(zone?: string) {
  const text = (at: number, options: Intl.DateTimeFormatOptions) => new Date(at).toLocaleString([], { ...options, timeZone: zone })
  const key = (at: number) => new Date(at).toLocaleDateString('sv', { timeZone: zone })
  const day = (date: string) => {
    const away = Math.round((Date.parse(date) - Date.parse(key(Date.now()))) / 86_400_000)
    if (Math.abs(away) < 2) return ['Yesterday', 'Today', 'Tomorrow'][away + 1]!
    return new Date(date + 'T12:00:00Z').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  }
  return { key, day, time: (at: number) => text(at, { hour: '2-digit', minute: '2-digit' }) }
}
type Clock = ReturnType<typeof clock>

function number(n: number, unit = '', digits = 0) {
  return n.toLocaleString([], { minimumFractionDigits: digits, maximumFractionDigits: digits }) + (unit ? ' ' + unit : '')
}
function money(amount: string, currency: string) {
  const value = Number(amount), digits = Number.isInteger(value) ? 0 : 2
  return value.toLocaleString([], { style: 'currency', currency, currencyDisplay: 'code', minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, amount.split('.')[1]?.length ?? 0) })
}
/** Nothing for a kind that a newer server sends. */
export function valueText(v: WidgetValue | undefined, at: Clock) {
  switch (v?.kind) {
    case 'time': return at.key(Date.parse(v.at!)) === at.key(Date.now()) ? at.time(Date.parse(v.at!)) : at.day(at.key(Date.parse(v.at!)))
    case 'date': return at.day(v.date!)
    case 'duration': return travelTime(v.seconds ?? 0)
    case 'distance': return distance(v.meters ?? 0)
    case 'money': return money(v.amount!, v.currency!)
    case 'number': return number(v.number!, v.unit, v.digits)
    case 'text': return v.text!
  }
  return ''
}

const point = (p: { latitude: number; longitude: number }) => `${p.latitude},${p.longitude}`
const host = (url: string) => new URL(url).hostname.replace(/^www\./, '')
/** The address of a link that this browser can open. Only secure pages, and the rest is built here. */
export function address(l: WidgetLink) {
  if (l.kind === 'web' && URL.canParse(l.url ?? '') && new URL(l.url!).protocol === 'https:') return l.url!
  if (l.kind === 'maps' && l.to)
    return 'https://maps.apple.com/directions?' + new URLSearchParams({ ...(l.from ? { source: point(l.from) } : {}), destination: point(l.to), ...(l.mode ? { mode: l.mode } : {}) })
  if (l.kind === 'waddleby' && l.topicId) return '#chat/' + l.topicId
  return ''
}
export function follow(l: WidgetLink, first: boolean) {
  if (l.kind === 't3code' && l.environment && l.thread) return threadLink({ environment: l.environment, id: l.thread }, l.label)
  const url = address(l)
  if (!url) return ''
  const cls = first ? 'open' : 'more-link', name = l.label || 'Open'
  if (url.startsWith('#')) return Object.assign(el('a', cls, name), { href: url })
  const link = outside(name, url, cls)
  if (l.kind === 'web' && !l.own) link.append(el('small', 'host', host(url)))
  return link
}

function badge(b?: WidgetBadge) {
  return b ? el('b', 'badge' + tone(b.tone), b.text) : ''
}
function row(i: WidgetItem, at: Clock, now: number) {
  const url = i.link ? address(i.link) : '', maps = i.link?.kind === 'maps'
  const line = url && !maps ? outside('', url, 'item-row') : div('item-row')
  const start = i.start ? Date.parse(i.start) : 0, end = i.end ? Date.parse(i.end) : 0
  if (start || i.date) {
    const when = el('span', 'when')
    when.append(el('time', '', start ? at.time(start) : 'All day'))
    if (end) when.append(el('time', '', at.time(end)))
    line.append(when)
    if (end && end <= now) line.classList.add('past')
    else if (start && start <= now && end) line.classList.add('current')
  }
  const body = div('row-body'), main = div('row-main'), side = div('row-side')
  main.append(el('strong', '', i.title))
  if (i.detail) main.append(el('span', '', i.detail))
  if (url && i.link!.kind === 'web' && !i.link!.own) main.append(el('small', 'host', host(url)))
  const value = valueText(i.value, at)
  if (value) side.append(el('b', tone(i.badge?.tone).trim(), value))
  side.append(badge(i.badge))
  if (line.classList.contains('current')) side.append(el('b', 'badge is-info', 'Now'))
  body.append(main)
  if (side.textContent) body.append(side)
  line.append(body)
  if (maps && url) {
    const go = outside('Directions', url, 'open')
    go.setAttribute('aria-label', 'Directions to ' + i.title)
    line.append(go)
  } else if (url) line.append(icon('go'))
  return line
}
function rows(b: WidgetList, w: Widget, at: Clock) {
  const agenda = b.style === 'agenda', box = el(b.style === 'numbered' ? 'ol' : 'ul', 'rows' + (b.style === 'numbered' ? ' numbered' : ''))
  // Room for the arrow in every row, so what stands before it stays in line.
  if (b.items.some((i) => i.link && i.link.kind !== 'maps' && address(i.link))) box.classList.add('linked')
  let all = false
  function draw() {
    const now = Date.now()
    // The current or next event is always in view.
    const next = agenda ? b.items.findIndex((i) => Date.parse(i.end ?? i.start ?? i.date ?? '') > now) : 0
    const from = all ? 0 : Math.min(Math.max(0, next - 1), Math.max(0, b.items.length - rowsShown)), shown = all ? b.items : b.items.slice(from, from + rowsShown)
    box.replaceChildren(...shown.map((i) => {
      const li = el('li')
      li.append(row(i, at, now))
      return li
    }))
    if (b.items.length > shown.length) {
      const more = el('li')
      more.append(act(`Show ${b.items.length - shown.length} more`, () => {
        all = true
        draw()
      }, 'show-more'))
      box.append(more)
    }
    if (b.omitted) box.append(el('li', 'omitted', `${b.omitted} more` + (w.source ? ' in ' + w.source.name : '')))
  }
  draw()
  if (agenda) keep(box, draw)
  return box
}
/** Draws again every minute for as long as it is on the page. */
function keep(box: Element, draw: () => void) {
  setTimeout(() => {
    if (!box.isConnected) return
    draw()
    keep(box, draw)
  }, 60_000 - (Date.now() % 60_000))
}

function bars(b: WidgetChart, at: Clock) {
  const box = div('bars'), size = (v: WidgetValue) => Number(v.amount ?? v.number ?? 0)
  const most = Math.max(...list(b.bars).map((v) => Math.abs(size(v.value))), 0)
  for (const v of list(b.bars)) {
    const line = div('bar-row'), track = el('span', 'track'), fill = el('i')
    fill.style.inlineSize = most ? (Math.abs(size(v.value)) / most) * 100 + '%' : '0'
    track.append(fill)
    line.append(el('span', '', v.label), track, el('b', '', valueText(v.value, at)))
    if (v.detail) line.append(el('small', '', v.detail))
    box.append(line)
  }
  return box
}
function svg(cls: string, width: number, height: number, shapes: [name: string, attributes: Record<string, string | number>][]) {
  const ns = 'http://www.w3.org/2000/svg', box = document.createElementNS(ns, 'svg')
  box.setAttribute('viewBox', `0 0 ${width} ${height}`)
  box.setAttribute('class', cls)
  box.setAttribute('aria-hidden', 'true')
  for (const [name, attributes] of shapes) {
    const shape = document.createElementNS(ns, name)
    for (const [k, v] of Object.entries(attributes)) shape.setAttribute(k, String(v))
    box.append(shape)
  }
  return box
}
function axis(from: number, to: number, at: Clock) {
  const box = div('axis'), today = at.key(Date.now())
  const name = (t: number) => (at.key(t) === today ? '' : at.day(at.key(t)) + ' ') + at.time(t)
  box.append(el('span', '', name(from)), el('span', '', Math.abs(Date.now() - to) < 120_000 ? 'Now' : name(to)))
  return box
}
function line(b: WidgetChart, at: Clock) {
  const points = list(b.points), known = points.filter((p) => p.value != null)
  if (known.length < 1) return ''
  const time = points.map((p) => Date.parse(p.at)), [from, to] = [time[0]!, time.at(-1)!]
  const low = Math.min(...known.map((p) => p.low ?? p.value!)), high = Math.max(...known.map((p) => p.high ?? p.value!))
  const [width, height, edge] = [360, 104, 8]
  const x = (t: number) => 2 + ((t - from) / Math.max(to - from, 1)) * (width - 10), y = (n: number) => edge + ((high - n) / (high - low || 1)) * (height - 2 * edge)
  const parts: string[][] = [[]]
  points.forEach((p, i) => (p.value == null ? parts.push([]) : parts.at(-1)!.push(`${x(time[i]!).toFixed(1)} ${y(p.value).toFixed(1)}`)))
  const drawn = parts.filter((p) => p.length)
  const last = known.at(-1)!, end = Date.parse(last.at)
  const plot = div('plot'), range = div('plot-range')
  plot.append(svg('', width, height, [
    ['path', { class: 'grid', d: `M0 ${y(high)}H${width}M0 ${y(low)}H${width}` }],
    ...drawn.map((p): [string, Record<string, string>] => ['path', { class: 'area', d: `M${p.join('L')}L${p.at(-1)!.split(' ')[0]} ${height}L${p[0]!.split(' ')[0]} ${height}Z` }]),
    ...drawn.map((p): [string, Record<string, string>] => ['path', { class: 'stroke', d: `M${p.join('L')}` }]),
    ['circle', { cx: x(end), cy: y(last.value!), r: 5 }],
  ]), range)
  range.append(el('span', '', number(high, b.unit, b.digits)), el('span', '', number(low, b.unit, b.digits)))
  const box = div('line-chart')
  box.append(plot, axis(from, to, at))
  return described(box, `Last ${number(last.value!, b.unit, b.digits)} at ${at.time(end)}, lowest ${number(low, b.unit, b.digits)}, highest ${number(high, b.unit, b.digits)}`)
}
function spans(b: WidgetChart, at: Clock) {
  const from = Date.parse(b.from!), to = Date.parse(b.to!), box = div('span-chart'), track = div('spans'), key = div('key')
  const share = (t: string) => ((Date.parse(t) - from) / (to - from)) * 100, seen = new Map<string, string>()
  for (const s of list(b.spans)) {
    const mark = el('i', 'span' + tone(s.tone))
    mark.style.insetInlineStart = share(s.from) + '%'
    mark.style.inlineSize = Math.max(1, share(s.to) - share(s.from)) + '%'
    track.append(mark)
    seen.set(s.label, tone(s.tone))
  }
  for (const [label, cls] of [...seen, [b.rest!, ' rest']] as [string, string][]) {
    const name = el('span', '', label)
    name.prepend(el('i', 'span' + cls))
    key.append(name)
  }
  box.append(track, axis(from, to, at), key)
  return described(box, list(b.spans).map((s) => `${s.label} from ${at.time(Date.parse(s.from))} to ${at.time(Date.parse(s.to))}`).join(', ') || b.rest! + ' all the time')
}
/** A drawing reads as one sentence. */
function described(box: HTMLElement, words: string) {
  box.setAttribute('role', 'img')
  box.setAttribute('aria-label', words)
  return box
}

function map(b: WidgetMap, w: Widget) {
  const r = b.route
  if (!r) {
    const places = list(b.places), box = div('map empty')
    setTimeout(() => appleMap(box, 'Map of ' + w.title, { places }))
    return box
  }
  if (!r.path || r.path.length < 2) return ''
  const box = div('map drawn'), ends = div('ends')
  ends.append(el('span', '', r.from.name), el('span', '', r.to.name))
  box.append(sketch(r.path), ends)
  // The card has to be on the page before its frame can load.
  if (r.provider === 'apple') setTimeout(() => appleMap(box, `Map from ${r.from.name} to ${r.to.name}`, { route: r }))
  return box
}
export function facts(items: { label: string; text: string }[]) {
  const box = el('dl', 'facts')
  for (const f of items) {
    const pair = div('')
    pair.append(el('dt', '', f.label), el('dd', '', f.text))
    box.append(pair)
  }
  return box
}
function draw(b: WidgetBlock, w: Widget, at: Clock): Node | string {
  switch (b.type) {
    case 'text': return el('p', 'paragraph', b.text)
    case 'facts': return facts(b.items)
    case 'list': return rows(b, w, at)
    case 'pictures': return gallery(b.items, w.title)
    case 'map': return map(b, w)
    case 'chart': return b.style === 'bars' ? bars(b, at) : b.style === 'line' ? line(b, at) : b.style === 'spans' ? spans(b, at) : ''
  }
  return ''
}

function lasting(s: WidgetStatus) {
  if (!s.since) return ''
  const to = s.until ? Date.parse(s.until) : Date.now()
  return (s.until ? 'after ' : 'for ') + travelTime(Math.max(60, (to - Date.parse(s.since)) / 1000))
}
function foot(w: Widget, at: Clock) {
  const box = div('foot'), links = list(w.links).map((l, i) => follow(l, !i)).filter((l) => l !== '')
  if (links.length) {
    const together = div('links')
    together.append(...links)
    box.append(together)
  }
  const s = w.source, inLink = w.links?.[0]?.kind === 't3code'
  if (s && !inLink) {
    const checked = s.checkedAt ? Date.parse(s.checkedAt) : 0
    const when = checked && (at.key(checked) === at.key(Date.now()) ? at.time(checked) : at.day(at.key(checked)) + ' ' + at.time(checked))
    box.append(el('small', 'source', [[s.name, s.account].filter(Boolean).join(' · '), when].filter(Boolean).join(', ')))
  }
  return box.childElementCount ? box : ''
}

/** A card keeps up with its subject for as long as the server knows it. */
export const current = (w: Widget) => list(store.ws?.widgets).find((v) => v.key === w.key) ?? w

export function widgetCard(shown: Widget) {
  const w = current(shown), whole = w.blocks[0]
  if (whole?.type === 'forecast') return weatherCard(whole)
  if (whole?.type === 'trips') return journeysCard(whole)
  const at = clock(w.zone), card = el('section', 'card widget')
  card.setAttribute('aria-label', w.title)
  const drawn = w.blocks.map((b) => [b, draw(b, w, at)] as const).filter(([, node]) => node !== '')
  const top = drawn[0]?.[0].type === 'map' ? drawn.shift()![1] : ''
  const head = div('card-head'), names = div('')
  if (!top) head.append(symbolTile(w.symbol))
  names.append(el('strong', '', w.title))
  if (w.detail) names.append(el('span', 'detail', w.detail))
  head.append(names)
  const lead = valueText(w.lead, at)
  if (lead) head.append(el('span', 'figure', lead))
  card.append(top, head)
  if (w.status) {
    const line = el('p', 'status' + tone(w.status.tone), w.status.text)
    line.append(' ', el('span', '', lasting(w.status)))
    card.append(line)
  }
  // Everything came from a newer server.
  if (!drawn.length && !top && w.blocks.length) card.append(el('p', 'paragraph', w.summary))
  card.append(...drawn.map(([, node]) => node), foot(w, at))
  return card
}
