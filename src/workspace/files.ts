import { download, retrieve } from '../api/files'
import type { ChatFile } from '../api/contract'
import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { face } from './chips'
import { act, div, item } from './parts'
import { present } from './stage'
import { images, store } from './store'
import { topicName } from './topics'

async function getFile(f: ChatFile) {
  download(await retrieve(store.api, store.page.chatId, f), f.name)
}
function thumbnail(f: ChatFile, img = el('img', 'thumb'), name = f.name) {
  img.alt = name
  if (!images.has(f.id))
    images.set(
      f.id,
      retrieve(store.api, store.page.chatId, f, true)
        .then((blob) => URL.createObjectURL(blob))
        // The next look tries again.
        .catch(() => (images.delete(f.id), null)),
    )
  images.get(f.id)!.then((url) => {
    if (url) img.src = url
    else img.remove()
  })
  return img
}
function enlarge(f: ChatFile, src: string) {
  const sheet = present({ key: 'file:' + f.id, label: 'Picture · ' + topicName(f.topicId), title: f.name })
  if (!sheet) return
  const big = el('img', 'large-picture')
  big.src = src
  big.alt = f.name
  sheet.body.append(big)
  sheet.foot.append(act('Download', () => getFile(f), 'secondary'))
}
/** Stands in the text where the owner placed the image. */
export function imageChip(files: ChatFile[], number: number) {
  const f = files[number - 1]!, [img, name] = face(number)
  const chip = act('', () => (img.src ? enlarge(f, img.src) : getFile(f)), 'image-chip')
  chip.setAttribute('aria-label', `Open image ${number}, ${f.name}`)
  chip.append(thumbnail(f, img, ''), name)
  return chip
}
/** The images of one message, side by side. A missing preview leaves the name as the button. */
export function pictures(parent: Element, files: ChatFile[]) {
  const set = div('picture-set')
  files.forEach((f, i) => {
    const button = act('', () => (img.src ? enlarge(f, img.src) : getFile(f)))
    const img = thumbnail(f)
    button.setAttribute('aria-label', `Open image ${i + 1} of ${files.length}, ${f.name}`)
    button.append(el('span', '', f.name), img)
    set.append(button)
  })
  parent.append(set)
}
export function fileRow(parent: Element, f: ChatFile) {
  const row = item(parent, f.name, (f.kind === 'meeting' ? 'Meeting transcript · ' : '') + Math.ceil(f.size / 1024) + ' KB · ' + topicName(f.topicId), () =>
    getFile(f),
  )
  row.prepend(icon('clip'))
  if (f.thumbnailSize) {
    const img = thumbnail(f)
    row.firstElementChild!.replaceWith(img)
    img.onclick = () => enlarge(f, img.src)
  }
}
/** Images the owner sent before, on a card. The chosen one is large and opens on its own. */
export function gallery(items: { file: ChatFile; caption?: string }[], title: string) {
  const box = div('gallery'), frame = div('frame'), caption = el('strong'), strip = div('strip')
  function show(v: (typeof items)[number]) {
    const name = v.caption || title, img = thumbnail(v.file, el('img'), name)
    const lead = act('', () => enlarge(v.file, img.src), 'lead')
    lead.setAttribute('aria-label', 'Enlarge ' + name)
    lead.append(img)
    frame.replaceChildren(lead)
    caption.textContent = name
    for (const [i, b] of [...strip.children].entries()) {
      b.setAttribute('aria-pressed', String(items[i] === v))
      if (items[i] === v) b.replaceChildren(thumbnail(v.file, el('img'), ''))
    }
    images.get(v.file.id)!.then((url) => {
      if (url || !lead.isConnected) return
      const missing = div('missing', 'Picture unavailable')
      missing.append(act('Try again', () => show(v), 'open'))
      frame.replaceChildren(missing)
    })
  }
  if (items.length > 1)
    for (const [i, v] of items.entries()) {
      const pick = act('', () => show(v))
      pick.setAttribute('aria-label', `Picture ${i + 1} of ${items.length}` + (v.caption ? ', ' + v.caption : ''))
      pick.append(thumbnail(v.file, el('img'), ''))
      strip.append(pick)
    }
  caption.setAttribute('aria-live', 'polite')
  show(items[0]!)
  box.append(frame, caption, strip)
  return box
}
