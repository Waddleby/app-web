// Weather and route cards. The server fills them with the provider's answer.
import { div } from './parts'
import type { Forecast, MapAccess, Route, RoutePoint } from '../api/contract'
import { call } from '../api/access'
import { el } from '../ui/dom'
import { list } from '../ui/format'

const sun = 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'
const moon = 'M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10Z'
const cloud = 'M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.3 1.6A3.3 3.3 0 0 1 17 18Z'
const low = 'M7 14a4 4 0 0 1-.5-8 6 6 0 0 1 11.3 1.6A3.3 3.3 0 0 1 17 14Z'
const skies: Record<string, [name: string, path: string]> = {
  clear: ['Clear', sun], partly_cloudy: ['Partly cloudy', cloud + 'M6 6 4.5 4.5M11 4V2'], cloudy: ['Cloudy', cloud],
  fog: ['Fog', low + 'M5 18h14M7 21h10'], drizzle: ['Drizzle', low + 'M9 18v1M15 18v1'], rain: ['Rain', low + 'M8 18l-1 3M13 18l-1 3M18 18l-1 3'],
  sleet: ['Sleet', low + 'M8 18l-1 3M12 20h.01M17 18l-1 3'], snow: ['Snow', low + 'M8 18h.01M12 20h.01M16 18h.01M9 22h.01M15 22h.01'],
  thunderstorm: ['Thunderstorm', low + 'M12 15l-2 4h4l-2 4'], wind: ['Windy', 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7'],
}
function skyIcon(sky: string, night = false) {
  const [name, path] = skies[sky] ?? skies.cloudy!
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), line = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', night && sky === 'clear' ? 'Clear night' : name)
  svg.setAttribute('class', `sky ${night && sky === 'clear' ? 'night' : sky}`)
  line.setAttribute('d', night && sky === 'clear' ? moon : path)
  svg.append(line)
  return svg
}
const degrees = (v: number) => Math.round(v) + '°'
function outside(text: string, url: string, cls = '') {
  const link = el('a', cls, text)
  Object.assign(link, { href: url, target: '_blank', rel: 'noopener noreferrer' })
  return link
}
const isApple = (url?: string) => URL.canParse(url ?? '') && new URL(url!).protocol === 'https:' && /(^|\.)apple\.com$/.test(new URL(url!).hostname)

export function weatherCard(f: Forecast) {
  const card = el('section', 'card weather')
  card.setAttribute('aria-label', 'Weather in ' + f.place)
  const time = (at: string, options: Intl.DateTimeFormatOptions) => new Date(at).toLocaleString([], { ...options, timeZone: f.zone })
  const today = f.days?.[0], first = f.now ?? f.hours?.[0]
  const head = div('card-head'), words = div('')
  words.append(el('strong', '', f.place))
  // Without current conditions the card is about another day.
  const date = f.now ? '' : first ? time(first.at, { weekday: 'long', day: 'numeric', month: 'long' }) : ''
  words.append(el('span', '', [date, first && (skies[first.sky] ?? skies.cloudy!)[0]].filter(Boolean).join(' · ')))
  const shown = f.now ? today : f.days?.find((d) => first?.at.startsWith(d.date))
  if (shown) words.append(el('small', '', `High ${degrees(shown.high)}, low ${degrees(shown.low)}`))
  head.append(words)
  if (first) head.append(skyIcon(first.sky, first.night))
  if (f.now) head.append(el('span', 'degrees', degrees(f.now.celsius)))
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
    card.append(hours)
  }
  if (f.days && f.days.length > 1) {
    const coldest = Math.min(...f.days.map((d) => d.low)), span = Math.max(1, Math.max(...f.days.map((d) => d.high)) - coldest)
    const days = el('ul', 'days')
    for (const d of f.days.slice(0, 7)) {
      const row = el('li'), range = el('span', 'range'), bar = el('i')
      bar.style.marginInline = `${((d.low - coldest) / span) * 100}% ${100 - ((d.high - coldest) / span) * 100}%`
      range.append(bar)
      row.append(el('span', '', new Date(d.date + 'T12:00:00Z').toLocaleDateString([], { weekday: 'short', timeZone: 'UTC' })), skyIcon(d.sky),
        el('small', 'rain', d.rainPercent >= 10 ? d.rainPercent + '%' : ''), el('span', 'low', degrees(d.low)), range, el('span', '', degrees(d.high)))
      days.append(row)
    }
    card.append(days)
  }
  card.append(f.provider === 'apple' ? outside('Apple Weather', 'https://weatherkit.apple.com/legal-attribution.html', 'credit') : outside('Open-Meteo', 'https://open-meteo.com/', 'credit'))
  return card
}

const modes: Record<string, string> = { walking: 'Walking', cycling: 'Cycling', driving: 'Driving', transit: 'Public transport' }
function travelTime(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60)), hours = Math.floor(minutes / 60)
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`
}
function distance(meters: number) {
  return meters < 950 ? `${Math.round(meters / 50) * 50} m` : `${(meters / 1000).toLocaleString([], { maximumFractionDigits: meters < 10_000 ? 1 : 0 })} km`
}

/** Shows Apple's map in a frame that can reach neither this page nor its session. */
async function appleMap(box: Element, route: Route) {
  const access = await call('/map').catch(() => null) as MapAccess | null
  if (!access || !box.isConnected) return
  const frame = el('iframe')
  frame.title = `Map from ${route.from.name} to ${route.to.name}`
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.src = '/map.html'
  // It needs its size to draw, so it waits invisibly over the sketch.
  frame.className = 'waiting'
  const hear = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow) return
    if (event.data === 'ready') frame.contentWindow!.postMessage({ token: access.token, route, dark: matchMedia('(prefers-color-scheme: dark)').matches }, '*')
    else {
      removeEventListener('message', hear)
      if (event.data !== 'shown') return frame.remove()
      frame.className = ''
      box.querySelector('svg')?.remove()
    }
  }
  addEventListener('message', hear)
  box.append(frame)
}

/** The shape of the way, for a server without Apple's map. */
function sketch(route: Route) {
  const path = route.path!, scale = Math.cos((path[0]![0]! * Math.PI) / 180)
  const points = path.map(([lat, lon]) => [lon! * scale, -lat!] as const)
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1])
  const [left, top] = [Math.min(...xs), Math.min(...ys)], size = Math.max(Math.max(...xs) - left, (Math.max(...ys) - top) * 1.8, 1e-6)
  const [dx, dy] = [(180 - ((Math.max(...xs) - left) / size) * 160) / 2, (100 - ((Math.max(...ys) - top) / size) * 160) / 2]
  const at = points.map(([x, y]) => [dx + ((x - left) / size) * 160, dy + ((y - top) / size) * 160] as const)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 180 100')
  svg.setAttribute('aria-hidden', 'true')
  const line = document.createElementNS(svg.namespaceURI, 'polyline')
  line.setAttribute('points', at.map((p) => p.map((v) => v.toFixed(1)).join()).join(' '))
  svg.append(line)
  for (const [i, p] of [at[0]!, at.at(-1)!].entries()) {
    const dot = document.createElementNS(svg.namespaceURI, 'circle')
    for (const [key, v] of Object.entries({ cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 4, class: i ? 'end' : '' })) dot.setAttribute(key, String(v))
    svg.append(dot)
  }
  return svg
}

const point = (p: RoutePoint) => `${p.latitude},${p.longitude}`
export function routeCard(route: Route) {
  const card = el('section', 'card route')
  card.setAttribute('aria-label', 'Route to ' + route.to.name)
  if (route.path && route.path.length > 1) {
    const map = div('map')
    map.append(sketch(route))
    card.append(map)
    // The card has to be on the page before its frame can load.
    if (route.provider === 'apple') setTimeout(() => appleMap(map, route))
  }
  const words = div('card-head'), text = div('')
  text.append(el('strong', '', travelTime(route.seconds)), el('span', '', `${distance(route.meters)} · ${modes[route.mode] ?? route.mode}`), el('small', '', `${route.from.name} to ${route.to.name}`))
  words.append(text)
  const query = new URLSearchParams({ source: point(route.from), destination: point(route.to), mode: route.mode })
  card.append(words, outside('Open in Apple Maps', 'https://maps.apple.com/directions?' + query, 'open'))
  if (route.provider === 'openrouteservice') card.append(outside('openrouteservice, OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright', 'credit'))
  return card
}
