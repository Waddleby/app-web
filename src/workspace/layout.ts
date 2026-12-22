import { chatRoom } from '../ui/chat'
import { $, el } from '../ui/dom'
import { closeInspector, positionInspector } from './inspector'
import { act, symbol } from './parts'

export const root = $('#workspace')
export const { room, header, titleBox, title, toolbar, scroller, content, foot } = chatRoom(el)
// The title can grow with the portrait, topic wrapping and text zoom.
new ResizeObserver(([entry]) => {
  const height = entry?.borderBoxSize[0]?.blockSize
  if (height) root.style.setProperty('--header-height', height + 'px')
}).observe(header, { box: 'border-box' })
export const sidebar = el('aside', 'side')
export const syncStatus = el('small', 'sync')
titleBox.append(syncStatus)
header.prepend(symbol('menu', 'Toggle sidebar', () =>
  root.classList.toggle(matchMedia('(max-width:760px)').matches ? 'drawer' : 'collapsed'),
))
root.append(
  sidebar,
  room,
  act('', () => root.classList.remove('drawer'), 'screen-shade'),
)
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
