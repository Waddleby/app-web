// Weather, route, place and timetable cards. The server fills them with the provider's answer.
import { div } from './parts'
import type { Forecast, Journeys, MapAccess, Panel, Route, RoutePoint } from '../api/contract'
import { call } from '../api/access'
import { button, el } from '../ui/dom'
import { list } from '../ui/format'

type Sky = [name: string, ...parts: ('sun' | 'crescent' | 'cloud' | 'peek' | 'drops' | 'flakes' | 'mist' | 'bolt' | 'gusts')[]]
const skies: Record<string, Sky> = {
  clear: ['Clear', 'sun'], partly_cloudy: ['Partly cloudy', 'peek', 'cloud'], cloudy: ['Cloudy', 'cloud'], fog: ['Fog', 'cloud', 'mist'],
  drizzle: ['Drizzle', 'cloud', 'drops'], rain: ['Rain', 'cloud', 'drops'], sleet: ['Sleet', 'cloud', 'drops', 'flakes'], snow: ['Snow', 'cloud', 'flakes'],
  thunderstorm: ['Thunderstorm', 'cloud', 'bolt'], wind: ['Windy', 'gusts'],
}
const shapes: Record<string, string> = {
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8',
  moon: 'M20.5 14.3A8.6 8.6 0 0 1 9.7 3.5a8.6 8.6 0 1 0 10.8 10.8Z',
  peek: 'M20 7.5a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 0 1 7.4 0ZM16.3 1v1.2M22.8 7.5h-1.2M11.7 2.9l.9.9M20.9 2.9l-.9.9',
  crescent: 'M21.5 8.6a4.6 4.6 0 0 1-6-6 4.8 4.8 0 1 0 6 6Z',
  cloud: 'M6.8 17a4.3 4.3 0 0 1-.4-8.6 6 6 0 0 1 11.5 1.5 3.6 3.6 0 0 1-.3 7.1Z',
  drops: 'M8 19.3l-.8 2.2M12.5 19.3l-.8 2.2M17 19.3l-.8 2.2',
  flakes: 'M8 20h.01M12.3 21.8h.01M16.5 20h.01',
  mist: 'M5 19.8h14M7.5 22.5h9',
  bolt: 'M12.8 13.5l-3 4.6h3.6l-2 4.4',
  gusts: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7',
}
export function drawing(box: string, ...paths: [cls: string, d: string][]) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', box)
  for (const [cls, d] of paths) {
    const path = document.createElementNS(svg.namespaceURI, 'path')
    path.setAttribute('class', cls)
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}
const skyOf = (sky: string) => skies[sky] ?? skies.cloudy!
function skyIcon(sky: string, night = false) {
  const [name, ...parts] = skyOf(sky), dark = night && parts[0] === 'sun'
  const drawn = dark ? ['moon'] : parts.map((part) => (night && part === 'peek' ? 'crescent' : part))
  const svg = drawing('0 0 24 24', ...drawn.map((part): [string, string] => [part, shapes[part]!]))
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', dark ? 'Clear night' : name)
  svg.setAttribute('class', 'sky')
  return svg
}
/** The color behind the forecast. White words stay readable on each of them. */
function tone(sky: string, night = false) {
  if (night) return skyOf(sky)[1] === 'sun' ? 'night' : 'dark'
  return { clear: 'clear', partly_cloudy: 'clear', thunderstorm: 'storm', rain: 'wet', drizzle: 'wet', sleet: 'wet' }[sky] ?? 'grey'
}
const degrees = (v: number) => Math.round(v) + '°'
export function outside(text: string, url: string, cls = '') {
  const link = el('a', cls, text)
  Object.assign(link, { href: url, target: '_blank', rel: 'noopener noreferrer' })
  return link
}
const isApple = (url?: string) => URL.canParse(url ?? '') && new URL(url!).protocol === 'https:' && /(^|\.)apple\.com$/.test(new URL(url!).hostname)

export function weatherCard(f: Forecast) {
  const day = (at: string) => new Date(at).toLocaleDateString('sv', { timeZone: f.zone })
  const first = f.now ?? f.hours?.[0], shown = f.days?.find((d) => first && d.date === day(first.at)) ?? f.days?.[0]
  const sky = first?.sky ?? shown?.sky
  const card = el('section', 'card weather ' + tone(sky ?? 'cloudy', first?.night))
  card.setAttribute('aria-label', 'Weather in ' + f.place)
  const time = (at: string, options: Intl.DateTimeFormatOptions) => new Date(at).toLocaleString([], { ...options, timeZone: f.zone })
  const head = div('card-head'), words = div('')
  words.append(el('strong', '', f.place))
  // Without current conditions the card is about another day.
  if (!f.now && (first || shown)) words.append(el('span', '', time(first?.at ?? shown!.date + 'T12:00:00Z', { weekday: 'long', day: 'numeric', month: 'long' })))
  if (sky) words.append(el('span', '', skyOf(sky)[0]))
  if (shown) words.append(el('span', '', `High ${degrees(shown.high)}, low ${degrees(shown.low)}`))
  head.append(words)
  if (sky) head.append(skyIcon(sky, first?.night))
  const lead = f.now?.celsius ?? (first ? undefined : shown?.high)
  if (lead != null) head.append(el('span', 'degrees', degrees(lead)))
  card.append(head)
  for (const a of list(f.alerts)) {
    const text = a.title + (a.until ? ' until ' + time(a.until, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '')
    card.append(isApple(a.link) ? outside(text, a.link!, 'warning') : el('p', 'warning', text))
  }
  if (f.hours?.length) {
    const hours = div('hours')
    hours.tabIndex = 0
    hours.setAttribute('role', 'group')
    hours.setAttribute('aria-label', 'Next hours')
    for (const h of f.hours) {
      const hour = div('')
      hour.append(el('small', '', time(h.at, { hour: '2-digit' })), skyIcon(h.sky, h.night), el('span', '', degrees(h.celsius)), el('small', 'rain', h.rainPercent >= 10 ? h.rainPercent + '%' : ''))
      hours.append(hour)
    }
    // Fade the edge only while there is more to see.
    const edge = () => hours.classList.toggle('more', hours.scrollWidth - hours.clientWidth - Math.abs(hours.scrollLeft) > 4)
    hours.onscroll = edge
    setTimeout(edge)
    card.append(hours)
  }
  if (f.days && f.days.length > 1) {
    const coldest = Math.min(...f.days.map((d) => d.low)), span = Math.max(1, Math.max(...f.days.map((d) => d.high)) - coldest)
    const days = el('ul', 'days')
    for (const [i, d] of f.days.slice(0, 7).entries()) {
      const row = el('li'), range = el('span', 'range'), bar = el('i')
      bar.style.marginInline = `${((d.low - coldest) / span) * 100}% ${100 - ((d.high - coldest) / span) * 100}%`
      range.append(bar)
      if (!i && f.now) {
        const mark = el('b')
        mark.style.insetInlineStart = `${Math.min(100, Math.max(0, ((f.now.celsius - coldest) / span) * 100))}%`
        range.append(mark)
      }
      row.append(el('span', '', new Date(d.date + 'T12:00:00Z').toLocaleDateString([], { weekday: 'short', timeZone: 'UTC' })), skyIcon(d.sky),
        el('small', 'rain', d.rainPercent >= 10 ? d.rainPercent + '%' : ''), el('span', 'low', degrees(d.low)), range, el('span', '', degrees(d.high)))
      days.append(row)
    }
    card.append(days)
  }
  card.append(f.provider === 'apple' ? outside('Apple Weather', 'https://weatherkit.apple.com/legal-attribution.html', 'credit') : outside('Open-Meteo', 'https://open-meteo.com/', 'credit'))
  return card
}

const modes: Record<string, string> = { walking: 'on foot', cycling: 'by bike', driving: 'by car', transit: 'by public transport' }
function travelTime(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60)), hours = Math.floor(minutes / 60)
  return [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ')
}
function distance(meters: number) {
  return meters < 950 ? `${Math.max(50, Math.round(meters / 50) * 50)} m` : `${(meters / 1000).toLocaleString([], { maximumFractionDigits: meters < 10_000 ? 1 : 0 })} km`
}

/** Shows Apple's map in a frame that can reach neither this page nor its session. */
async function appleMap(box: Element, title: string, shown: { route: Route } | { places: RoutePoint[] }) {
  const access = await call('/map').catch(() => null) as MapAccess | null
  if (!access || !box.isConnected) return
  const frame = el('iframe')
  frame.title = title
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.src = '/map.html'
  // It needs its size to draw, so it waits invisibly over the sketch.
  frame.className = 'waiting'
  const hear = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow) return
    if (event.data === 'ready') frame.contentWindow!.postMessage({ token: access.token, ...shown, dark: matchMedia('(prefers-color-scheme: dark)').matches }, '*')
    else {
      removeEventListener('message', hear)
      if (event.data !== 'shown') return frame.remove()
      frame.className = ''
      box.classList.remove('drawn')
      box.replaceChildren(frame)
    }
  }
  addEventListener('message', hear)
  box.append(frame)
}

/** The shape of the way, for a server without Apple's map. North stays up. */
function sketch(route: Route) {
  const path = route.path!, scale = Math.cos((path[0]![0]! * Math.PI) / 180), [width, height, edge] = [400, 112, 14]
  const points = path.map(([lat, lon]) => [lon! * scale, -lat!] as const)
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), [left, top] = [Math.min(...xs), Math.min(...ys)]
  const [across, down] = [Math.max(...xs) - left, Math.max(...ys) - top]
  const size = Math.min((width - 2 * edge) / Math.max(across, 1e-6), (height - 2 * edge) / Math.max(down, 1e-6))
  const at = points.map(([x, y]) => [(width - across * size) / 2 + (x - left) * size, (height - down * size) / 2 + (y - top) * size] as const)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
  svg.setAttribute('aria-hidden', 'true')
  const line = document.createElementNS(svg.namespaceURI, 'polyline')
  line.setAttribute('points', at.map((p) => p.map((v) => v.toFixed(1)).join()).join(' '))
  svg.append(line)
  for (const [i, p] of [at[0]!, at.at(-1)!].entries()) {
    const dot = document.createElementNS(svg.namespaceURI, 'circle')
    for (const [key, v] of Object.entries({ cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 7, class: i ? 'end' : '' })) dot.setAttribute(key, String(v))
    svg.append(dot)
  }
  return svg
}

const point = (p: RoutePoint) => `${p.latitude},${p.longitude}`
export function routeCard(route: Route) {
  const card = el('section', 'card route')
  card.setAttribute('aria-label', 'Route to ' + route.to.name)
  if (route.path && route.path.length > 1) {
    const map = div('map drawn'), ends = div('ends')
    ends.append(el('span', '', route.from.name), el('span', '', route.to.name))
    map.append(sketch(route), ends)
    card.append(map)
    // The card has to be on the page before its frame can load.
    if (route.provider === 'apple') setTimeout(() => appleMap(map, `Map from ${route.from.name} to ${route.to.name}`, { route }))
  }
  const head = div('card-head'), words = div('')
  words.append(el('strong', 'figure', travelTime(route.seconds)), el('span', '', `${distance(route.meters)} ${modes[route.mode] ?? route.mode}`), el('small', '', `${route.from.name} to ${route.to.name}`))
  const query = new URLSearchParams({ source: point(route.from), destination: point(route.to), mode: route.mode })
  head.append(words, outside('Open in Apple Maps', 'https://maps.apple.com/directions?' + query, 'open'))
  card.append(head)
  if (route.provider === 'openrouteservice') card.append(outside('openrouteservice, OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright', 'credit'))
  return card
}

export function placesCard(title: string, rows: Panel['rows']) {
  const card = el('section', 'card places')
  card.setAttribute('aria-label', title)
  const places = rows.flatMap((r) => r.latitude == null || r.longitude == null ? [] : [{ name: r.label, detail: r.detail, latitude: r.latitude, longitude: r.longitude }])
  const map = div('map empty'), found = el('ol', 'found')
  for (const p of places) {
    const row = el('li'), words = div('')
    words.append(el('strong', '', p.name))
    if (p.detail) words.append(el('small', '', p.detail))
    const go = outside('Directions', 'https://maps.apple.com/directions?' + new URLSearchParams({ destination: point(p) }), 'open')
    go.setAttribute('aria-label', 'Directions to ' + p.name)
    row.append(words, go)
    found.append(row)
  }
  card.append(map, el('strong', 'card-title', title), found)
  setTimeout(() => appleMap(map, 'Map of ' + title, { places }))
  return card
}

type Trip = Journeys['trips'][number]
export function journeysCard(j: Journeys) {
  const card = el('section', 'card timetable')
  card.setAttribute('aria-label', `${j.from} to ${j.to}`)
  const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: j.zone })
  const day = (at: number) => new Date(at).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', timeZone: j.zone })
  // What counts is when the train really runs. The plan is a detail.
  const leaves = (t: Trip) => Date.parse(t.departure) + (t.delayMinutes ?? 0) * 60_000
  const arrives = (t: Trip) => Date.parse(t.expected ?? t.arrival)
  const gone = (t: Trip) => leaves(t) < Date.now(), moved = (t: Trip) => leaves(t) !== Date.parse(t.departure) || arrives(t) !== Date.parse(t.arrival)
  const minutes = (t: Trip) => (arrives(t) - leaves(t)) / 1000
  const changes = (t: Trip) => (t.transfers ? `${t.transfers} ${t.transfers === 1 ? 'change' : 'changes'}` : 'direct')
  const title = div('card-title'), date = el('span')
  title.append(el('strong', '', `${j.from} to ${j.to}`), date)
  const lead = div('trip'), others = div('trips')
  lead.setAttribute('aria-live', 'polite')
  others.setAttribute('role', 'group')
  others.setAttribute('aria-label', 'Connections')

  function show(t: Trip) {
    lead.className = 'trip' + (t.cancelled ? ' cancelled' : '')
    date.textContent = day(leaves(t)) === day(Date.now()) ? '' : day(leaves(t))
    const way = div('way'), stops = div('stops'), end = el('time', '', clock(arrives(t)))
    // More rings than this run into each other. The words below have the number.
    for (let i = 0; i < Math.min(t.transfers, 4); i++) stops.append(el('i'))
    way.append(el('span', '', travelTime(minutes(t))), stops, el('span', '', changes(t)))
    if (day(leaves(t)) !== day(arrives(t))) end.append(el('small', '', 'next day'))
    const facts = div('trip-facts')
    if (t.board) facts.append(el('span', '', `Walk to ${t.board}` + (t.boardAt ? ` by ${clock(Date.parse(t.boardAt))}` : '')))
    if (t.line) facts.append(el('span', 'line', t.line))
    if (t.platform) facts.append(el('span', '', 'Platform ' + t.platform))
    if (t.cancelled) facts.append(el('span', 'bad', 'Cancelled'))
    else if (moved(t)) facts.append(el('span', 'late', (t.delayMinutes ? `${t.delayMinutes} min late, ` : '') + `planned ${clock(Date.parse(t.departure))} to ${clock(Date.parse(t.arrival))}`))
    lead.replaceChildren(el('time', '', clock(leaves(t))), way, end, facts)
    if (t.warning && !t.cancelled) lead.append(el('p', 'warning', t.warning))
    for (const [i, b] of [...others.children].entries()) b.setAttribute('aria-pressed', String(j.trips[i] === t))
  }
  for (const t of j.trips.length > 1 ? j.trips : []) {
    const row = button('', () => show(t), t.cancelled ? 'cancelled' : gone(t) ? 'gone' : '')
    row.append(el('b', '', clock(leaves(t))), el('span', '', clock(arrives(t))), el('span', 'length', `${travelTime(minutes(t))}, ${changes(t)}`))
    if (t.cancelled) row.append(el('span', 'bad', 'Cancelled'))
    else if (gone(t)) row.append(el('span', '', 'Left'))
    else if (t.delayMinutes) {
      const late = el('span', 'late', `+${t.delayMinutes} min`)
      late.setAttribute('aria-label', `${t.delayMinutes} minutes late`)
      row.append(late)
    }
    others.append(row)
  }
  const next = j.trips.find((t) => !t.cancelled && !gone(t))
  show(next ?? j.trips.findLast((t) => !t.cancelled) ?? j.trips[0]!)
  card.append(title)
  if (!next) card.append(el('p', 'warning', j.trips.some((t) => !gone(t)) ? 'None of these trains runs.' : 'These trains have left. Ask again for the next ones.'))
  card.append(lead, others, el('small', 'credit', 'Timetable from ' + j.provider))
  return card
}
