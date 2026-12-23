import { download, retrieve } from '../api/files'
import type { ChatFile } from '../api/contract'
import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { act, item } from './parts'
import { present } from './stage'
import { images, store } from './store'
import { topicName } from './topics'

async function getFile(f: ChatFile) {
  download(await retrieve(store.api, store.page.chatId, f), f.name)
}
export function fileRow(parent: Element, f: ChatFile) {
  const row = item(parent, f.name, (f.kind === 'meeting' ? 'Meeting transcript · ' : '') + Math.ceil(f.size / 1024) + ' KB · ' + topicName(f.topicId), () =>
    getFile(f),
  )
  row.prepend(icon('clip'))
  if (f.thumbnailSize) {
    const img = el('img', 'thumb')
    img.alt = f.name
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
    row.firstElementChild!.replaceWith(img)
    img.onclick = () => {
      const sheet = present({ key: 'file:' + f.id, label: 'Picture · ' + topicName(f.topicId), title: f.name })
      if (!sheet) return
      const big = el('img', 'large-picture')
      big.src = img.src
      big.alt = f.name
      sheet.body.append(big)
      sheet.foot.append(act('Download', () => getFile(f), 'secondary'))
    }
  }
}
