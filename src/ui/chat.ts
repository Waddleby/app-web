import type { el as create } from './dom'
import { icon } from './icons'

// Shared room structure. Setup supplies its own submit handler, so none
// of its responses can enter the message outbox.
export function chatRoom(el: typeof create, tag: 'div' | 'form' = 'div') {
  const room = el(tag, 'room')
  const header = el('div', 'room-head')
  const titleBox = el('div', 'room-title')
  const title = el('h1')
  const toolbar = el('div', 'room-tools')
  const scroller = el('div', 'room-scroll')
  const content = el('div', 'room-content chat')
  const foot = el('div', 'room-foot')
  titleBox.append(title)
  header.append(titleBox, toolbar)
  scroller.append(content)
  room.append(header, scroller, foot)
  return { room, header, titleBox, title, toolbar, scroller, content, foot }
}

export function chatBubble<K extends 'div' | 'button' = 'div'>(el: typeof create, mine: boolean, tag = 'div' as K) {
  const box = el('div', mine ? 'message mine' : 'message')
  const bubble = el(tag, 'bubble')
  return { box, bubble }
}

export function chatComposer(el: typeof create, form: HTMLFormElement, placeholder: string, send = el('button')) {
  const input = el('textarea', 'compose-text')
  input.rows = 1
  input.placeholder = placeholder
  input.setAttribute('aria-label', placeholder)
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      form.requestSubmit()
    }
  }
  return { input, send: sendButton(el, send) }
}
export function sendButton(el: typeof create, send = el('button')) {
  send.className = 'send-chat'
  send.replaceChildren(icon('send'))
  send.setAttribute('aria-label', 'Send message')
  return send
}
