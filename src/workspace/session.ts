// Work that Pip did on its own comes back as one entry with a summary, like a call. It opens the whole session.
import type { BrowserWork, Message } from '../api/contract'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { shot } from './job'
import { replay } from './jobs'
import { act, div, prose, words } from './parts'
import { closeStage, present } from './stage'
import { siteOf } from './steps'
import { store } from './store'

// The pinned contract doesn't have these yet.
export type Result = BrowserWork & { sites?: string[] }
export const resultOf = (m: Message) => (m as Message & { session?: Result }).session

/** The first paragraph in words. Older results have their whole report in the message. */
export function opening(body: string) {
  const plain = body.split('\n').filter((line) => !/^\s*(\||https?:\/\/\S+\s*$)/.test(line)).join('\n').trim()
  return plain.split(/\n\s*\n/)[0]!.trim()
}
// A refresh draws the timeline again and must not load the same picture each time.
const pages = new Map<string, Promise<string>>()
function page(id: string, n: number) {
  const key = id + '/' + n, known = pages.get(key) ?? shot(id, n)
  pages.set(key, known)
  known.catch(() => pages.delete(key))
  return known
}
const took = (seconds = 0) => (seconds < 60 ? 'under a minute' : seconds < 3600 ? Math.round(seconds / 60) + ' min' : Math.round(seconds / 360) / 10 + ' h')

/** The answer as an ordinary bubble, and right below it a preview of where it is from, like a link in Messages. */
function entry(title: string, about: string, text: string, open: (key: string) => unknown, key: string, picture?: Promise<string>) {
  const box = div('session'), names = div('session-names')
  const head = act('', () => {
    if (store.stage?.key === key) return closeStage(true)
    open(key)
    head.setAttribute('aria-expanded', String(store.stage?.key === key))
  }, 'session-head')
  if (picture) {
    const img = el('img')
    img.alt = ''
    head.classList.add('has-picture')
    head.append(img)
    // Pictures are deleted after a week. Then only the words stay.
    picture.then((url) => { img.src = url }, () => {
      img.remove()
      head.classList.remove('has-picture')
    })
  }
  names.append(el('strong', '', title), el('small', '', about))
  head.append(names, el('span', '', '›'))
  head.setAttribute('aria-label', [title, about].filter(Boolean).join(', '))
  head.setAttribute('aria-expanded', String(store.stage?.key === key))
  if (text) box.append(prose(div('bubble'), text))
  box.append(head)
  return box
}

/** Its entry says that a session is no longer open. */
export function sessionClosed() {
  for (const head of document.querySelectorAll('.session-head')) head.setAttribute('aria-expanded', 'false')
}
export const researchOf = (m: Message) => list(m.scheduleLinks).find((s) => s.delivery && s.kind === 'research')
/** The entry of a message that is the result of a session, if it is one. */
export function sessionEntry(m: Message) {
  if (m.author !== 'assistant') return undefined
  if (m.browsed) return endedEntry(m.browsed, m.browsed.title || 'Browser session', m)
  const s = researchOf(m)
  if (!s) return undefined
  const sites = [...new Set((list(s.sourceLinks).length ? list(s.sourceLinks).map(siteOf) : list(s.visitedSites)).filter(Boolean))]
  const about = sites.length ? `${sites.length} ${sites.length === 1 ? 'source' : 'sources'} · ${sites.slice(0, 3).join(', ')}` : 'Research'
  return entry(s.detail || 'Research', about, opening(m.body), (key) => research(key, m, s), 'research:' + m.id)
}
/** A finished session, with its summary if a message has one. */
export function endedEntry(w: BrowserWork, title: string, m?: Message) {
  const about = [w.state === 'failed' ? 'Didn’t work' : '', siteOf(w.link ?? '') || 'Browser', w.seconds ? took(w.seconds) : ''].filter(Boolean).join(' · ')
  return entry(title, about, m ? opening(m.body) : '', () => replay(w.id, title, w.link, m), 'job:' + w.id, w.shot ? page(w.id, w.shot) : undefined)
}
/** Below a complete result: the way into the session it comes from. */
export function resultEntry(w: Result, m: Message) {
  const sites = list(w.sites), from = sites.length > 1 ? `${sites.length} sites` : sites[0] || siteOf(w.link ?? '')
  const about = [w.state === 'failed' ? 'Didn’t work' : w.state === 'stopped' ? 'Stopped' : '', from, w.seconds ? took(w.seconds) : ''].filter(Boolean).join(' · ')
  return entry('Browser session', about, '', () => replay(w.id, w.title || 'Browser session', w.link, m), 'job:' + w.id)
}
/** What is left of a card once its job is over. The result is a message of its own. */
export function finishedEntry(w: BrowserWork, title: string) {
  return entry(title, w.state === 'failed' ? 'Didn’t work' : 'Finished', '', () => replay(w.id, title, w.link), 'job:' + w.id)
}
/** A job that the owner stopped has no result, so its entry stands where its card was. */
export function stoppedEntry(id: string, title: string, link?: string) {
  return entry(title, ['Stopped', siteOf(link ?? '')].filter(Boolean).join(' · '), '', () => replay(id, title, link), 'job:' + id)
}

function research(key: string, m: Message, s: NonNullable<ReturnType<typeof researchOf>>) {
  const sheet = present({ key, label: 'Research', title: s.detail || 'Research', closed: sessionClosed })
  if (!sheet) return
  sheet.body.append(prose(div('reading'), m.body))
  for (const [label, rows] of [['Searches', s.searchQueries], ['Sites visited', s.visitedSites]] as const) {
    if (!rows?.length) continue
    const more = el('details', 'fold'), items = el('ul')
    for (const line of rows) items.append(words(el('li'), line))
    more.append(el('summary', '', `${label} · ${rows.length}`), items)
    sheet.body.append(more)
  }
}
