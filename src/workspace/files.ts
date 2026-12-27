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
        .catch(() => null),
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
