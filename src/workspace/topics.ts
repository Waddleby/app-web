import { dialog } from '../ui/dialog'
import { composer } from './composer'
import { leaveSidebar } from './panes'
import { type Draft, drafts, store } from './store'

export function topicName(id?: string) {
  return store.ws.topics.find((t) => t.id === id)?.title || 'Main Chat'
}
export function goto(id: string) {
  location.hash = id && id !== store.page.chatId ? 'chat/' + id : 'chat'
  if (dialog.open) dialog.close()
  leaveSidebar()
  // A list can prepare a draft for the conversation that is already open beside it.
  const field = document.querySelector<HTMLTextAreaElement>('#compose-text')
  if ((id === store.page.chatId ? '' : id) === store.topic && field && field.value !== draft().text) composer()
}
export function draft(id = store.topic): Draft {
  if (!drafts.has(id)) drafts.set(id, { text: '' })
  return drafts.get(id)!
}
