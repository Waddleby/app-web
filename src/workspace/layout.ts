import { chatRoom } from '../ui/chat'
import { $, el } from '../ui/dom'
import { closeInspector, positionInspector } from './inspector'
import { act } from './parts'

export const root = $('#workspace')
export const { room, header, titleBox, title, toolbar, scroller, content, foot } = chatRoom(el)
/** Chats, Activity and Settings. Opens at the left. */
export const sidebar = el('aside', 'side')
sidebar.setAttribute('aria-label', 'Chats')
sidebar.hidden = true
/** For You, Tasks or Artifacts, beside the conversation. */
export const pane = el('aside', 'pane')
pane.hidden = true
export const syncStatus = el('small', 'sync')
titleBox.append(syncStatus)
root.append(sidebar, room, pane)
export const inspector = el('aside', 'conversation-inspector')
inspector.id = 'transcriptPanel'
inspector.setAttribute('aria-label', 'Conversation details')
inspector.hidden = true
export const shade = act('', closeInspector, 'inspector-shade')
shade.setAttribute('aria-label', 'Dismiss conversation details')
shade.hidden = true
root.append(shade, inspector)
export const compact = matchMedia('(max-width: 1000px)')
compact.onchange = positionInspector
export const phone = matchMedia('(max-width: 760px)')
/** Room for the sidebar and a list at the same time. */
export const wide = matchMedia('(min-width: 1200px)')
// On a phone the lists cover the conversation and leave its header and message field.
const edges = new ResizeObserver(() => {
  root.style.setProperty('--room-head', header.offsetHeight + 'px')
  root.style.setProperty('--room-foot', foot.offsetHeight + 'px')
})
edges.observe(header)
edges.observe(foot)
