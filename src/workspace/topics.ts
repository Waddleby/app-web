import { onlyCallOpen } from '../api/access'
import { dialog } from '../ui/dialog'
import { composer, composerText } from './composer'
import { phone } from './layout'
import { leaveSidebar } from './panes'
import { closeStage } from './stage'
import { type Draft, drafts, store } from './store'

export function topicName(id?: string) {
  return store.ws.topics.find((t) => t.id === id)?.title || (onlyCallOpen() && id && id !== store.owner.chatId ? 'Another chat' : 'Main Chat')
}
export function goto(id: string) {
  location.hash = id && id !== store.page.chatId ? 'chat/' + id : 'chat'
  if (dialog.open) dialog.close()
  leaveSidebar()
  if (phone.matches) closeStage()
  // A list can prepare a draft for the conversation that is already open beside it.
  const text = composerText()
  if ((id === store.page.chatId ? '' : id) === store.topic && text !== undefined && text !== draft().text) composer()
}
export function draft(id = store.topic): Draft {
  if (!drafts.has(id)) drafts.set(id, { text: '', files: [] })
  return drafts.get(id)!
}
