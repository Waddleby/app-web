import { dialog } from '../ui/dialog'
import { el } from '../ui/dom'
import { icon } from '../ui/icons'
import { root } from './layout'
import { type Draft, drafts, store } from './store'

export function topicName(id?: string) {
  return store.ws.topics.find((t) => t.id === id)?.title || 'Main Chat'
}
export function goto(id: string) {
  location.hash = id && id !== store.page.chatId ? 'chat/' + id : 'chat'
  if (dialog.open) dialog.close()
  root.classList.remove('drawer')
}
export function draft(id = store.topic): Draft {
  if (!drafts.has(id)) drafts.set(id, { text: '' })
  return drafts.get(id)!
}
export function link(key: string, label: string, url: string) {
  const a = el('a', 'nav-link')
  a.href = '#' + url
  a.append(icon(key), el('span', '', label))
  if (
    (store.section === url && !(url === 'chat' && store.topic)) ||
    (url === 'chat' && store.section === 'chat' && !store.topic)
  ) {
    a.setAttribute('aria-current', 'page')
  }
  a.onclick = () => root.classList.remove('drawer')
  return a
}
