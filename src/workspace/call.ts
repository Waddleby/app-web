import { el } from '../ui/dom'
import { duration } from '../ui/format'
import { icon } from '../ui/icons'
import { phone, room, root, scroller, stage } from './layout'
import { showPanes } from './panes'
import { act, div, symbol } from './parts'
import { keepingNewest } from './stage'
import { saveLayout, store } from './store'
import { goto, topicName } from './topics'

export interface CallControls {
  topic: string
  mute(): void
  quiet(): void
  end(): void
}
export interface CallState {
  status: 'connecting' | 'listening' | 'speaking' | 'working'
  muted: boolean
  quiet: boolean
  seconds: number
  caption?: { owner: boolean; text: string }
}
const statuses = { connecting: 'Connecting…', listening: 'Listening', speaking: 'Speaking', working: 'Working' }

/** Sets a label without replacing the button, so a refresh never takes the focus. */
function write(target: Element, text: string) {
  if (target.textContent !== text) target.textContent = text
}
function captionText(box: HTMLElement, caption: CallState['caption']) {
  box.hidden = !store.kept.captions || !caption
  if (box.hidden) return
  const text = caption!.text.trim()
  const end = text.length > 220 ? '… ' + text.slice(-200).replace(/^\S*\s/, '') : text
  box.replaceChildren(el('strong', '', caption!.owner ? 'You' : store.ws.identity.name), ' ' + end)
}

/**
 * Shows a running call. On a computer it is a card at the end of its conversation. While that is out of
 * sight, one line under the header keeps Mute and End. A phone always has the line.
 */
export function showCall(controls: CallControls) {
  const buttons = () => ({
    mute: act('Mute', controls.mute),
    quiet: act('Stop speaking', controls.quiet),
    end: act('End', controls.end, 'call-end'),
  })
  const captions = () => {
    store.kept.captions = !store.kept.captions
    saveLayout()
    draw()
  }
  let state: CallState = { status: 'connecting', muted: false, quiet: false, seconds: 0 }
  let seen = true

  const card = buttons(), cardTitle = el('strong'), cardNote = el('small'), cardTime = el('time'), cardCaption = div('call-caption')
  const captionsButton = act('Show captions', captions)
  const row = div('call-controls'), words = div('call-words')
  words.append(cardTitle, cardNote)
  const top = div('call-top')
  top.append(icon('phone'), words, cardTime)
  row.append(card.mute, card.quiet, captionsButton, card.end)
  const box = div('call-card')
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', 'Voice call')
  box.append(top, cardCaption, row)

  const line = buttons(), lineTitle = el('strong'), lineNote = el('small'), lineCaption = div('call-caption')
  const go = act('', () => {
    stage.classList.remove('is-wide')
    showPanes()
    if (store.topic !== controls.topic || phone.matches) goto(controls.topic)
    scroller.scrollTop = scroller.scrollHeight
  }, 'call-go')
  go.setAttribute('aria-label', 'Go to the call')
  const lineWords = div('call-words')
  lineWords.append(lineTitle, lineNote)
  go.append(icon('phone'), lineWords)
  let open = false
  const more = symbol('down', 'More call controls', () => {
    open = !open
    draw()
  })
  const lineCaptions = act('Show captions', captions)
  const extra = div('call-extra'), extraRow = div('call-controls')
  extraRow.append(line.quiet, lineCaptions)
  extra.append(lineCaption, extraRow)
  const main = div('call-main')
  main.append(go, more, line.mute, line.end)
  const strip = div('call-line')
  strip.setAttribute('role', 'group')
  strip.setAttribute('aria-label', 'Voice call')
  strip.append(main, extra)
  strip.hidden = true

  // The card is not part of the messages, which are drawn again with every update.
  scroller.append(box)
  room.insertBefore(strip, scroller)
  const watch = new IntersectionObserver(([entry]) => {
    if (box.hidden || !entry) return
    seen = entry.intersectionRatio > 0.9
    place()
  }, { root: scroller, threshold: [0.5, 0.92] })
  watch.observe(row)

  function place() {
    const here = store.topic === controls.topic && !phone.matches
    box.hidden = !here
    const needed = !here || !seen || root.matches('.whole-stage, .settings-cover')
    if (strip.hidden === !needed) return
    const before = strip.offsetHeight
    strip.hidden = !needed
    // The line takes room above the messages. What is being read stays where it is.
    if (here) scroller.scrollTop += strip.offsetHeight - before
  }
  function draw(next = state) {
    state = next
    // Captions change the height of the card. Its buttons stay in view.
    keepingNewest(update)
    place()
  }
  function update() {
    if (!store.ws) return
    const { status, muted, quiet, seconds } = state, name = store.ws.identity.name
    const time = duration(seconds)
    write(cardTitle, status === 'connecting' ? statuses.connecting : name + ' is ' + status)
    write(cardNote, muted ? 'Microphone muted' : 'Microphone on')
    write(cardTime, time)
    write(lineTitle, controls.topic ? topicName(controls.topic) : name)
    write(lineNote, status === 'connecting' ? statuses.connecting : time + ' · ' + (muted ? 'Muted' : statuses[status]))
    for (const set of [card, line]) {
      write(set.mute, muted ? 'Unmute' : 'Mute')
      write(set.quiet, quiet ? 'Resume audio' : 'Stop speaking')
    }
    for (const b of [captionsButton, lineCaptions]) write(b, store.kept.captions ? 'Hide captions' : 'Show captions')
    more.setAttribute('aria-expanded', String(open))
    extra.hidden = !open || !phone.matches
    captionText(cardCaption, state.caption)
    captionText(lineCaption, state.caption)
  }
  draw()
  if (!box.hidden) scroller.scrollTop = scroller.scrollHeight
  return {
    draw,
    close() {
      watch.disconnect()
      box.remove()
      strip.remove()
    },
  }
}
