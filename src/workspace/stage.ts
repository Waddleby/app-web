import { dialog, editor } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { icon } from '../ui/icons'
import { details, renderHeader } from './header'
import { closeInspector, inspect } from './inspector'
import { inspector, scroller, stage, wide } from './layout'
import { div, show, symbol } from './parts'
import { showPanes } from './panes'
import { store } from './store'

export interface Piece {
  /** Identifies what is open, so the same item keeps its scroll position. */
  key: string
  /** What kind of thing this is, such as "Document · Version 2". */
  label: string
  title: string
  close?: string
  /** Ask before work that is kept nowhere else is lost. False keeps the item open. */
  leave?: () => boolean
  closed?: () => void
}
/** Where an item is shown. Its parts stay the same beside the chat and in a dialog. */
export interface Sheet {
  heading: HTMLElement
  body: HTMLElement
  foot: HTMLElement
  live(): boolean
  close(): void
}

// Views import each other, so the frame is built when the first item opens.
let built: ReturnType<typeof build> | undefined
const frame = () => (built ??= build())
function build() {
  const label = el('span', 'stage-label')
  const expand = symbol('expand', 'Use the whole window', () => {
    stage.classList.toggle('is-wide')
    showStage()
  })
  const shut = symbol('close', 'Close', () => closeStage(true))
  const head = div('stage-head'), body = div('stage-body'), paper = div('stage-paper'), foot = div('stage-foot')
  head.append(label, expand, shut)
  body.append(paper)
  stage.append(head, body, foot)
  return { label, expand, shut, body, paper, foot }
}

let origin: HTMLElement | null = null, fromDetails = false

function showStage() {
  const whole = !!store.stage && stage.classList.contains('is-wide')
  const { expand } = frame()
  expand.replaceChildren(icon(whole ? 'shrink' : 'expand'))
  expand.title = whole ? 'Show the chat again' : 'Use the whole window'
  expand.setAttribute('aria-label', expand.title)
  showPanes()
}
/** Settings is a modal window. What is opened from it has to be a dialog above it. */
const covered = () => $<HTMLDialogElement>('#settings').open

/** Opens an item beside the conversation. Undefined means the owner kept the one that is open. */
export function present(piece: Piece): Sheet | undefined {
  if (covered()) return inDialog(piece)
  const before = store.stage
  if (before && before.leave?.() === false) return
  if (!before) {
    origin = document.activeElement as HTMLElement | null
    fromDetails = !inspector.hidden && !store.openCall
  }
  const { label, shut, body, paper, foot } = frame()
  const y = before?.key === piece.key ? body.scrollTop : 0
  before?.closed?.()
  store.stage = piece
  if (dialog.open) dialog.close()
  if (!inspector.hidden) closeInspector()
  if (!wide.matches) store.sidebar = false
  label.textContent = piece.label
  shut.title = piece.close ?? 'Close'
  shut.setAttribute('aria-label', shut.title)
  const heading = el('h1', '', piece.title)
  stage.setAttribute('aria-label', piece.title)
  paper.replaceChildren(heading)
  foot.replaceChildren()
  showStage()
  // The caller fills the item in this same task, so the position can return right after.
  queueMicrotask(() => {
    if (store.stage === piece) body.scrollTop = y
  })
  if (!before || !stage.contains(document.activeElement)) shut.focus({ preventScroll: true })
  return { heading, body: paper, foot, live: () => store.stage === piece, close: () => void (store.stage === piece && closeStage(true)) }
}
function inDialog(piece: Piece): Sheet {
  show(piece.title, piece.label)
  const { leave, closed } = piece
  const heading = editor.querySelector('h2')!
  const mine = () => dialog.open && heading.isConnected
  if (leave) {
    const ask = (e: Event) => {
      if (!mine() || leave()) return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    editor.querySelector('.detail-close')!.addEventListener('click', ask, true)
    dialog.addEventListener('cancel', ask)
    dialog.addEventListener('close', () => dialog.removeEventListener('cancel', ask), { once: true })
  }
  if (closed) dialog.addEventListener('close', closed, { once: true })
  return { heading, body: editor, foot: editor, live: mine, close: () => void (mine() && dialog.close()) }
}
/** Closing decides nothing. `back` returns to the details the item came from. A list is still underneath. */
export function closeStage(back = false) {
  const piece = store.stage
  if (!piece) return true
  if (piece.leave?.() === false) return false
  const { paper, foot } = frame()
  const focused = stage.contains(document.activeElement)
  store.stage = null
  stage.classList.remove('is-wide')
  piece.closed?.()
  paper.replaceChildren()
  foot.replaceChildren()
  showStage()
  if (back && fromDetails && inspector.hidden && focused) inspect()
  else if (focused) {
    if (origin?.isConnected && origin.checkVisibility()) origin.focus({ preventScroll: true })
    else details.focus({ preventScroll: true })
  }
  origin = null
  fromDetails = false
  renderHeader()
  return true
}
/** Tells the reader that the open item changed. The text being read is never swapped. */
export function markChanged(heading: HTMLElement, text: string, action: HTMLElement) {
  if (heading.previousElementSibling?.classList.contains('stage-changed')) return
  const note = div('stage-changed')
  note.setAttribute('role', 'status')
  note.append(el('span', '', text), action)
  heading.before(note)
}
/** Keeps the newest message in view when the column beside it changes width. */
export function keepingNewest(change: () => void) {
  const newest = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 64
  change()
  if (newest) scroller.scrollTop = scroller.scrollHeight
}
