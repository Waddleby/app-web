import { chatRoom } from '../ui/chat'
import { $, el } from '../ui/dom'

// The page's elements. This imports no view, so every view finds them ready.

export const root = $('#workspace')
export const { room, header, titleBox, title, toolbar, scroller, content, foot } = chatRoom(el)
/** Chats, Activity and Settings. Opens at the left. */
export const sidebar = el('aside', 'side')
sidebar.setAttribute('aria-label', 'Chats')
sidebar.hidden = true
/** For You, Tasks or Artifacts, beside the conversation. */
export const pane = el('aside', 'pane')
pane.hidden = true
/** The one item being read or decided, beside the conversation. */
export const stage = el('section', 'stage')
stage.hidden = true
export const syncStatus = el('small', 'sync')
titleBox.append(syncStatus)
/** What the assistant does right now, below the name. The button describes itself with it, so it is no live region. */
export const stepLine = el('small', 'who-step')
stepLine.id = 'who-step'
stepLine.ariaHidden = 'true'
export const replyStatus = el('p', 'reply-status')
replyStatus.setAttribute('role', 'status')
room.append(replyStatus)
/** Settings and Activity, in the place of the sidebar. */
export const settings = $<HTMLDialogElement>('#settings')
root.append(settings, sidebar, room, pane, stage)
export const inspector = el('aside', 'conversation-inspector')
inspector.setAttribute('aria-label', 'Conversation details')
inspector.hidden = true
export const shade = el('button', 'inspector-shade')
shade.type = 'button'
shade.setAttribute('aria-label', 'Dismiss conversation details')
shade.hidden = true
root.append(shade, inspector)
export const compact = matchMedia('(max-width: 1000px)')
export const phone = matchMedia('(max-width: 760px)')
/** Room for the settings and the conversation. Below this the settings cover it. */
export const roomy = matchMedia('(min-width: 1100px)')
/** Room for the sidebar and a list at the same time. */
export const wide = matchMedia('(min-width: 1200px)')
// Lists and items cover the messages at most. The header, a running call and, beside a list, the message field stay.
const edges = new ResizeObserver(() => {
  root.style.setProperty('--room-head', scroller.offsetTop + 'px')
  root.style.setProperty('--room-foot', foot.offsetHeight + 'px')
})
edges.observe(header)
edges.observe(scroller)
edges.observe(foot)
