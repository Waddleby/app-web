// Cards for what Pip found or does on the web. Every link shows where it leads.
import type { BrowserWork, ChatFile, WebPictures, WebResults } from '../api/contract'
import { retrieve } from '../api/files'
import { button, el } from '../ui/dom'
import { icon } from '../ui/icons'
import { outside } from './cards'
import { act, div } from './parts'
import { present } from './stage'
import { images, store } from './store'

const secure = (link?: string) => URL.canParse(link ?? '') && new URL(link!).protocol === 'https:'
const host = (link: string) => new URL(link).hostname.replace(/^www\./, '')
const checkedAt = (at: string) => {
  const when = new Date(at), today = when.toDateString() === new Date().toDateString()
  return (today ? 'at ' : 'on ') + when.toLocaleString([], today ? { timeStyle: 'short' } : { dateStyle: 'medium', timeStyle: 'short' })
}

/** The server's copy of a picture. The website it comes from never learns who looks at it. */
function photo(file: ChatFile, alt: string, failed?: () => unknown) {
  const img = el('img')
  img.alt = alt
  if (!images.has(file.id))
    images.set(file.id, retrieve(store.api, store.page.chatId, file, true).then((blob) => URL.createObjectURL(blob)).catch(() => null))
  const fail = () => {
    // The next look tries again.
    images.delete(file.id)
    if (failed) failed()
    else img.remove()
  }
  img.onerror = fail
  images.get(file.id)!.then((url) => (url ? (img.src = url) : fail()))
  return img
}

function money(amount: string, currency: string) {
  const value = Number(amount), digits = Number.isInteger(value) ? 0 : 2
  return !Number.isFinite(value) ? `${currency} ${amount}` : value.toLocaleString([], { style: 'currency', currency, currencyDisplay: 'code', minimumFractionDigits: digits, maximumFractionDigits: digits })
}
type Item = WebResults['items'][number]
function offer(v: Item) {
  const block = div('price')
  const cost = v.total ?? v.price
  if (!cost || !v.currency) block.append(el('small', '', 'Price unavailable'))
  else {
    block.append(el('b', '', money(cost, v.currency)))
    if (v.total == null || v.delivery == null) block.append(el('small', '', 'delivery unknown'))
    else block.append(el('small', '', Number(v.delivery) ? `includes ${money(v.delivery, v.currency)} delivery` : 'delivery included'))
  }
  return block
}

export function resultsCard(title: string, r: WebResults) {
  const offers = r.style === 'offers', items = r.items.filter((v) => secure(v.link))
  const card = el('section', `card results ${offers ? 'offers' : r.style === 'sources' ? 'sources' : 'options'}`)
  card.setAttribute('aria-label', title)
  if (!items.length) return ''
  const head = div('results-head'), words = div('')
  if (r.picture) head.append(photo(r.picture, ''))
  words.append(el('strong', '', title), el('small', '', (offers ? 'Prices checked ' : 'Checked ') + checkedAt(r.checked)))
  head.append(words)
  const rows = el('ul')
  for (const v of items) {
    const row = el('li'), link = outside('', v.link), text = div('')
    if (v.picture) link.append(photo(v.picture, ''))
    if (v.cheapest) text.append(el('em', '', 'Cheapest found'))
    else if (v.pick) text.append(el('em', 'pick', (store.ws.identity?.name || 'Pip') + '’s pick'))
    text.append(el('strong', '', v.name))
    if (v.detail) text.append(el('span', '', v.detail))
    text.append(el('small', 'host', host(v.link)))
    link.append(text)
    if (offers) link.append(offer(v))
    if (v.cheapest) row.className = 'best'
    row.append(link)
    rows.append(row)
  }
  card.append(head, rows)
  return card
}

function enlarged(file: ChatFile, name: string, link = '') {
  const sheet = present({ key: 'picture:' + file.id, label: 'Picture', title: name })
  if (!sheet) return
  const big = photo(file, name)
  big.className = 'large-picture'
  sheet.body.append(big)
  if (link) sheet.foot.append(outside('Open ' + host(link), link, 'secondary'))
}

export function picturesCard(title: string, p: WebPictures) {
  // An image the owner sent has no page to open.
  const items = p.items.filter((v) => !v.link || secure(v.link)), card = el('section', 'card pictures')
  card.setAttribute('aria-label', title)
  if (!items.length) return ''
  card.classList.toggle('saved', items.every((v) => !v.link))
  const frame = div('frame'), caption = div('caption'), strip = div('strip')
  function show(v: (typeof items)[number]) {
    const name = v.caption || title
    const lead = button('', () => enlarged(v.file, name, v.link), 'lead')
    lead.setAttribute('aria-label', 'Enlarge ' + name)
    lead.append(photo(v.file, name, () => {
      const missing = div('missing', 'Picture unavailable')
      missing.append(act('Try again', () => show(v), 'open'))
      frame.replaceChildren(missing)
    }))
    frame.replaceChildren(lead)
    caption.replaceChildren(el('strong', '', name), ...(v.link ? [outside(host(v.link), v.link, 'host')] : []))
    for (const [i, b] of [...strip.children].entries()) b.setAttribute('aria-pressed', String(items[i] === v))
  }
  if (items.length > 1)
    for (const [i, v] of items.entries()) {
      const pick = button('', () => show(v))
      pick.setAttribute('aria-label', `Picture ${i + 1} of ${items.length}` + (v.caption ? ', ' + v.caption : ''))
      pick.append(photo(v.file, ''))
      strip.append(pick)
    }
  caption.setAttribute('aria-live', 'polite')
  show(items[0]!)
  card.append(frame, caption, strip)
  return card
}

const states: Record<string, string> = { working: 'Working', waiting: 'Needs you', done: 'Done', stopped: 'Stopped', failed: 'Didn’t work' }
/** What Pip does in its own browser. The step comes first, then the page as Pip sees it. Without controls the card only reports. */
export function browserCard(title: string, w: BrowserWork, controls?: { stop: () => unknown; takeOver: () => unknown }) {
  const known = !!states[w.state], card = el('section', 'card browser' + (known ? ' is-' + w.state : ''))
  card.setAttribute('aria-label', title)
  const words = div('progress')
  words.append(el('span', 'state', states[w.state] ?? 'Update'), el('strong', '', title), el('span', '', w.step))
  card.append(words)
  const link = w.link && secure(w.link) ? w.link : ''
  if (w.picture || link) {
    const view = div('view')
    if (link) {
      const bar = div('address')
      const seen = el('time', '', new Date(w.updated).toLocaleTimeString([], { timeStyle: 'short' }))
      seen.setAttribute('aria-label', 'Seen at ' + seen.textContent)
      bar.append(icon('lock'), el('span', '', host(link)), seen)
      view.append(bar)
    }
    if (w.picture) {
      const picture = w.picture, enlarge = button('', () => enlarged(picture, title, link))
      enlarge.setAttribute('aria-label', 'Enlarge the page as Pip sees it')
      enlarge.append(photo(picture, 'The page as Pip sees it', () => enlarge.remove()))
      view.append(enlarge)
    }
    card.append(view)
  }
  if (controls && (w.state === 'working' || w.state === 'waiting')) {
    const row = div('controls')
    row.append(act('Stop', controls.stop), act('Take over', controls.takeOver))
    card.append(row)
  } else if (link && known) card.append(outside('View the page', link, 'open'))
  return card
}
