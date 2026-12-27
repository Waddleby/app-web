// A message points at its images with a marker such as [Image 2]. The composer and the
// conversation show a small preview in its place. Everything else keeps the plain text.
import { el } from '../ui/dom'

const markers = /\[Image ([1-6])\]/g
export const marker = (number: number) => `[Image ${number}]`
/** Splits a text at the markers of images it has. */
export function pieces(text: string, count: number) {
  const out: (string | number)[] = []
  let from = 0
  for (const m of text.matchAll(markers)) {
    if (Number(m[1]) > count) continue
    out.push(text.slice(from, m.index), Number(m[1]))
    from = m.index + m[0].length
  }
  return [...out, text.slice(from)].filter((v) => v !== '')
}
export const withoutMarkers = (text: string, count: number) => pieces(text, count).filter((v) => typeof v === 'string').join('')

/** Replaces the markers in text that is already on the page. */
export function showChips<T extends Element>(target: T, count: number, chip: (number: number) => Element) {
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT), found: Text[] = []
  while (walker.nextNode()) if (!walker.currentNode.parentElement?.closest('a, code')) found.push(walker.currentNode as Text)
  for (const text of found) {
    const parts = pieces(text.data, count)
    if (parts.some((v) => typeof v === 'number')) text.replaceWith(...parts.map((v) => (typeof v === 'number' ? chip(v) : v)))
  }
  return target
}
/** `url` is missing until a preview has loaded. */
export function face(number: number, url?: string) {
  const img = el('img')
  img.alt = ''
  if (url) img.src = url
  return [img, el('span', '', 'Image ' + number)] as const
}

const chipOf = (node: Node) => (node instanceof HTMLElement && node.dataset.image ? node : null)
function textOf(parent: Node) {
  let out = ''
  for (const node of parent.childNodes) {
    const chip = chipOf(node)
    if (chip) out += marker(Number(chip.dataset.number))
    else if (node instanceof Text) out += node.data.replaceAll('\u00a0', ' ')
    else if (node.nodeName === 'BR') out += '\n'
    else out += (out && !out.endsWith('\n') ? '\n' : '') + textOf(node)
  }
  return out
}

/**
 * A text field that can hold chips. A textarea cannot. `images` lists the previews of the draft in
 * order. A chip remembers its preview, so it follows its image when the numbers change.
 */
export function chipField(label: string, images: () => string[], submit: () => void) {
  const input = el('div', 'compose-text')
  input.contentEditable = 'true'
  input.role = 'textbox'
  input.ariaMultiLine = 'true'
  input.ariaLabel = label
  input.dataset.placeholder = label
  let caret: Range | null = null

  const chip = (number: number) => {
    const node = el('span', 'image-chip'), url = images()[number - 1]!
    node.contentEditable = 'false'
    node.dataset.image = url
    node.dataset.number = String(number)
    node.append(...face(number, url))
    return node
  }
  const nodes = (text: string) => pieces(text, images().length).map((v) => (typeof v === 'number' ? chip(v) : v))
  const selected = () => {
    const now = getSelection()
    return now?.rangeCount && input.contains(now.getRangeAt(0).commonAncestorContainer) ? now.getRangeAt(0) : null
  }
  const focus = () => {
    const range = selected() ?? caret
    HTMLElement.prototype.focus.call(input)
    if (range && input.contains(range.commonAncestorContainer)) {
      getSelection()!.removeAllRanges()
      getSelection()!.addRange(range)
    } else {
      getSelection()!.selectAllChildren(input)
      getSelection()!.collapseToEnd()
    }
  }
  /** The text on each side of the selection. */
  const around = () => {
    const range = selected()!, before = range.cloneRange(), after = range.cloneRange()
    before.setStart(input, 0)
    before.setEnd(range.startContainer, range.startOffset)
    after.setStart(range.endContainer, range.endOffset)
    after.setEnd(input, input.childNodes.length)
    return [textOf(before.cloneContents()), textOf(after.cloneContents())] as const
  }
  const caretBefore = (end: string) => {
    const spot = document.createRange()
    let rest = end.length
    spot.setStart(input, input.childNodes.length)
    for (let last: Node = input.lastChild ?? input; rest > 0 && last !== input; last = last.previousSibling ?? input) {
      const size = last instanceof Text ? last.length : chipOf(last) ? marker(Number(chipOf(last)!.dataset.number)).length : 1
      if (last instanceof Text && size >= rest) spot.setStart(last, size - rest)
      else spot.setStartBefore(last)
      rest -= size
    }
    spot.collapse(true)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(spot)
  }
  /** Goes through the browser, so undo covers it. Chrome can leave the cursor in front of it. */
  const insert = (text: string) => {
    focus()
    const [, end] = around(), holder = el('div')
    holder.append(...nodes(text))
    document.execCommand('insertHTML', false, holder.innerHTML)
    caretBefore(end)
  }
  /** Puts chips at the cursor, apart from the words around them. */
  const insertImages = (numbers: number[]) => {
    if (!numbers.length) return
    focus()
    const [start, end] = around()
    insert((start && !/\s$/.test(start) ? ' ' : '') + numbers.map(marker).join(' ') + (/^[^\S\n]/.test(end) ? '' : ' '))
  }
  /** Drops chips without an image and numbers the rest again. */
  const tidy = () => {
    const urls = images()
    for (const node of input.querySelectorAll<HTMLElement>('[data-image]')) {
      const number = urls.indexOf(node.dataset.image!) + 1
      if (number) {
        if (node.dataset.number === String(number)) continue
        node.dataset.number = String(number)
        node.lastElementChild!.textContent = 'Image ' + number
        continue
      }
      const { previousSibling: before, nextSibling: after } = node
      node.remove()
      if (after instanceof Text && after.data.startsWith(' ') && (!before || (before instanceof Text && /\s$/.test(before.data)))) after.data = after.data.slice(1)
    }
    input.toggleAttribute('data-blank', !textOf(input).replace(/\n$/, ''))
  }

  input.focus = focus
  input.addEventListener('blur', () => { caret = selected()?.cloneRange() ?? caret })
  input.addEventListener('input', tidy)
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
    e.preventDefault()
    submit()
  })
  input.addEventListener('beforeinput', (e) => {
    if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
      e.preventDefault()
      // The browser adds the second break that the end needs, but also one in front of a chip.
      if (around()[1]) insert('\n')
      else document.execCommand('insertLineBreak')
    } else if (e.inputType === 'insertFromDrop') {
      e.preventDefault()
      const at = e.getTargetRanges()[0], text = e.dataTransfer?.getData('text/plain')
      if (at) getSelection()!.setBaseAndExtent(at.startContainer, at.startOffset, at.endContainer, at.endOffset)
      if (text) insert(text)
    } else if (/^(format|insert(Ordered|Unordered|Horizontal|Link))/.test(e.inputType)) e.preventDefault()
  })
  const copy = (e: ClipboardEvent) => {
    const range = selected()
    if (!range || range.collapsed) return
    e.preventDefault()
    e.clipboardData!.setData('text/plain', textOf(range.cloneContents()))
    if (e.type === 'cut') document.execCommand('delete')
  }
  input.addEventListener('copy', copy)
  input.addEventListener('cut', copy)

  return {
    input, insert, insertImages, tidy,
    get value() { return textOf(input) },
    set value(text: string) {
      input.replaceChildren(...nodes(text))
      caret = null
      tidy()
    },
    set disabled(off: boolean) {
      input.contentEditable = String(!off)
      input.ariaDisabled = String(off)
    },
  }
}

/** The text of a copied message with a marker where each of its images was, counted from `first`. */
export function withMarkers(text: string, copied: HTMLElement, first: number, count: number) {
  const found = [...copied.querySelectorAll('img')]
  // The clipboard rarely has every image, and its two versions can differ. Then the images follow the text.
  const same = (value: string | null) => value?.replace(/\s/g, '')
  const known = found.length === count && same(copied.textContent) === same(text)
  const ends = [...Array(count).keys()].map((i) => {
    if (!known) return text.trimEnd().length
    const before = document.createRange()
    before.setStart(copied, 0)
    before.setEndBefore(found[i]!)
    let letters = before.toString().replace(/\s/g, '').length, at = 0
    while (letters && at < text.length) if (/\S/.test(text[at++]!)) letters--
    return at
  })
  let out = text
  for (let i = count - 1; i >= 0; i--) {
    const at = ends[i]!, before = out.slice(0, at), after = out.slice(at)
    out = before + (before && !/\s$/.test(before) ? ' ' : '') + marker(first + i) + (after && !/^\s/.test(after) ? ' ' : '') + after
  }
  return out
}
