import type { BrowserStep } from '../api/contract'

const doing: Record<string, string> = { open: 'Opening', read: 'Reading', look: 'Looking at', click: 'Clicking', type: 'Typing in', choose: 'Choosing', scroll: 'Scrolling', back: 'Going back', share: 'Sharing', form: 'Preparing', send: 'Sending with', switch: 'Switching to', close: 'Closing' }
const done: Record<string, string> = { open: 'Opened', read: 'Read', look: 'Looked at', click: 'Clicked', type: 'Typed in', choose: 'Chose', scroll: 'Scrolled', back: 'Went back', share: 'Shared', form: 'Prepared', send: 'Sent with', switch: 'Switched to', close: 'Closed' }
/** What happened, in the words of the server's record. */
export function stepText({ kind, state, label }: Pick<BrowserStep, 'kind' | 'state' | 'label'>) {
  const verb = (state === 'done' ? done : doing)[kind]
  const what = kind === 'scroll' ? label.toLowerCase() : label
  return [verb, what].filter(Boolean).join(' ') + (state === 'failed' ? ' · didn’t work' : '')
}
export const siteOf = (url: string) => URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : ''

/** An address as people write it, such as /wiki/Adélie_penguin. */
export function readable(url: string) {
  try {
    return decodeURI(url)
  } catch {
    return url
  }
}

/** Where a point on the shown picture is on the page. */
export function onPage(point: { clientX: number; clientY: number }, shown: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, page: { width: number; height: number }) {
  const clamp = (v: number, high: number) => Math.round(Math.min(high - 1, Math.max(0, v)))
  return { x: clamp((point.clientX - shown.left) / shown.width * page.width, page.width), y: clamp((point.clientY - shown.top) / shown.height * page.height, page.height) }
}
