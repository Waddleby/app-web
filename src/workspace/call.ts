import { companion } from '../ui/bird'
import { el } from '../ui/dom'
import { duration } from '../ui/format'
import { icon } from '../ui/icons'
import { phone, root, scroller, titleBox } from './layout'
import { act, div, symbol } from './parts'
import { scrollMessage } from './messages'
import { promptView } from './prompts'
import { birdState } from './presence'
import { callQuestions, callReview } from './spoken'
import { keepingNewest } from './stage'
import { type ShownCard, saveLayout, store } from './store'
import { goto, topicName } from './topics'
import { current as newestOf, widgetCard } from './widgets'

export interface CallControls {
  topic: string
  mute(): void
  quiet(): void
  end(): void
}
export interface CallState {
  status: 'connecting' | 'reconnecting' | 'listening' | 'speaking' | 'working'
  muted: boolean
  quiet: boolean
  /** Background research from this call. The conversation goes on meanwhile. */
  researching?: boolean
  seconds: number
  turns: Turn[]
  /** What Pip showed, oldest first. */
  cards?: ShownCard[]
}
interface Turn { owner: boolean; text: string }
const statuses = { connecting: 'Connecting…', reconnecting: 'Reconnecting…', listening: 'Listening', speaking: 'Speaking', working: 'Working' }

/** Sets a label without replacing the button, so a refresh never takes the focus. */
function write(target: Element, text: string) {
  if (target.textContent !== text) target.textContent = text
}
function captionText(box: HTMLElement, caption?: Turn) {
  box.hidden = !store.kept.captions || !caption
  if (box.hidden) return
  const end = caption!.text.trim()
  const speaker = caption!.owner ? 'You' : store.ws.identity.name
  if (box.textContent === speaker + ' ' + end) return
  // Someone who scrolled back to read keeps their place.
  const newest = box.scrollHeight - box.clientHeight - box.scrollTop < 30
  box.replaceChildren(el('strong', '', speaker), ' ' + end)
  if (newest) box.scrollTop = box.scrollHeight
  cut(box)
}
/** Fades the first line only while earlier words are above it. */
function cut(box: HTMLElement) {
  box.classList.toggle('is-cut', box.scrollTop > 4)
}
/** Everything said so far. Only the newest words change, so a selection in earlier ones stays. */
function transcript(box: HTMLElement, turns: Turn[]) {
  box.hidden = !turns.length
  const newest = box.scrollHeight - box.clientHeight - box.scrollTop < 30
  turns.forEach((turn, i) => {
    const speaker = (turn.owner ? 'You' : store.ws.identity.name) + ':', text = ' ' + turn.text.trim()
    const line = box.children[i] ?? box.appendChild(el('p'))
    if (line.textContent !== speaker + text) line.replaceChildren(el('strong', '', speaker), text)
  })
  if (newest) box.scrollTop = box.scrollHeight
}
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Many choices scroll between the question and its buttons, so sending stays in reach. */
function scrolling(card: HTMLElement, hint: HTMLElement) {
  const choices = card.querySelector<HTMLElement>('.choices')
  card.querySelector('.prompt-head')?.replaceChildren(card.querySelector('.prompt-head strong') ?? '', hint)
  if (!choices) return card
  choices.classList.add('call-choices')
  const more = () => choices.classList.toggle('has-more', choices.scrollHeight - choices.clientHeight - choices.scrollTop > 8)
  choices.onscroll = more
  new ResizeObserver(more).observe(choices)
  return card
}
/** A round button with its name below, like the ones on a phone. */
function key(name: string, label: string, handler: () => void, cls = '') {
  const b = act('', handler, 'call-key ' + cls), disc = el('span', 'call-disc'), text = el('span', '', label)
  disc.append(icon(name))
  b.append(disc, text)
  return { b, set(name: string, label: string, on: boolean) {
    if (text.textContent !== label) {
      text.textContent = label
      disc.replaceChildren(icon(name))
    }
    b.classList.toggle('is-on', on)
  } }
}

/**
 * Shows a running call. It floats at the top of every page, in the place of the picture and in Pip's color.
 * It opens downwards over the chat, for what was said and for a question. On a phone the call fills the
 * screen first, and the bar is what stays of it while the owner looks at something else.
 */
export function showCall(controls: CallControls) {
  const captions = () => {
    store.kept.captions = !store.kept.captions
    saveLayout()
    draw()
  }
  let state: CallState = { status: 'connecting', muted: false, quiet: false, seconds: 0, turns: [] }

  // One question at a time, in the bar or on the screen of a phone. It is only built again when it changes.
  const question = div('call-question')
  let asked = ''
  const hint = el('small')

  // The newest card of an answer, and the way back to earlier ones. A question goes first.
  const card = div('call-card'), pager = div('call-pager'), shelf = div('call-shown')
  const count = el('span'), hide = act('Hide', () => putAway(true), 'call-hide')
  const earlier = symbol('back', 'Earlier card', () => turn(-1)), later = symbol('back', 'Later card', () => turn(1))
  const again = act('', () => putAway(false), 'call-answer'), line = el('span')
  let newest = '', picked = '', away = false, drawn = ''
  later.classList.add('is-later')
  pager.append(earlier, count, later, hide)
  card.append(pager, shelf)
  again.append(line, el('b', '', 'Show'))
  const position = () => {
    const cards = state.cards ?? [], at = cards.findIndex((v) => v.id === picked)
    return at < 0 ? cards.length - 1 : at
  }
  function turn(step: number) {
    picked = state.cards![position() + step]?.id ?? ''
    draw()
  }
  function putAway(hidden: boolean) {
    away = hidden
    picked = ''
    if (!hidden) open = ''
    draw()
    ;(hidden ? again : hide).focus()
  }

  const bar = div('call-bar'), main = div('call-main'), more = div('call-more')
  const barTitle = el('strong'), barNote = el('small'), barTime = el('span'), barDoing = el('span'), said = div('call-turns-now'), small = companion(store.ws.identity.color, 'idle')
  let minimized = false, open: '' | 'question' | 'all' = ''
  const go = act('', () => {
    if (phone.matches) return enter()
    open = open ? '' : 'all'
    draw()
  }, 'call-go')
  const barWords = div('call-words')
  barNote.append(barTime, barDoing)
  barWords.append(barTitle, barNote)
  go.append(small, barWords, icon('down'))
  const mute = symbol('mic', 'Mute', controls.mute), end = symbol('hangup', 'End', controls.end)
  end.classList.add('call-end')
  main.append(go, mute, end)
  const prompt = el('span'), answer = act('', () => {
    if (phone.matches) return enter()
    open = 'question'
    draw()
    question.querySelector<HTMLElement>('.poll-choice, input')?.focus()
  }, 'call-answer')
  answer.append(prompt, el('b', '', 'Answer'))
  const quiet = act('Stop speaking', controls.quiet, 'call-quiet')
  more.append(said, quiet)
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'Voice call')
  bar.append(main, more, answer, again)
  bar.onkeydown = (e) => {
    if (e.key !== 'Escape' || !open && card.hidden) return
    e.stopPropagation()
    if (!open) return putAway(true)
    open = ''
    draw()
    go.focus()
  }
  // Keeps the place in the header while the bar is open over the chat.
  const place = div('call-place')
  place.append(bar)
  titleBox.prepend(place)
  root.classList.add('in-call')

  // The whole screen of a phone.
  const screen = el('section', 'call-screen'), face = companion(store.ws.identity.color, 'idle', 900, 6)
  screen.setAttribute('aria-label', 'Voice call')
  for (const part of [bar, screen]) part.style.setProperty('--shade', face.style.getPropertyValue('--shade'))
  const screenTime = el('time'), screenTitle = el('strong'), screenNote = el('small'), screenCaption = div('call-said'), slot = div('call-slot')
  const who = div('call-who'), keys = div('call-keys')
  who.append(screenTime, screenTitle, screenNote)
  const review = act('', () => {
    const target = callReview()?.message
    leave(controls.topic)
    if (target) scrollMessage(target)
    else scroller.scrollTop = scroller.scrollHeight
  }, 'call-review')
  const keyCaptions = key('captions', 'Captions', captions), keyQuiet = key('silent', 'Stop speaking', controls.quiet)
  const keyMute = key('mic', 'Mute', controls.mute), keyEnd = key('hangup', 'End', controls.end, 'call-end')
  keys.append(keyCaptions.b, keyQuiet.b, keyMute.b, keyEnd.b)
  const shrink = symbol('down', 'Show the chat', () => leave())
  function enter() {
    minimized = false
    draw()
    shrink.focus()
  }
  /** The call goes on in the bar above the chat. */
  function leave(topic?: string) {
    minimized = true
    open = ''
    if (topic !== undefined && store.topic !== topic) goto(topic)
    draw()
    go.focus()
  }
  screen.onkeydown = (e) => { if (e.key === 'Escape') leave() }
  // A large picture opens in the workspace, which waits behind the screen of a phone.
  card.addEventListener('click', (e) => {
    if (!screen.hidden && (e.target as Element).closest('.lead')) leave()
  }, true)
  screen.append(shrink, who, face, screenCaption, review, slot, keys)
  root.append(screen)
  screenCaption.onscroll = () => cut(screenCaption)
  const refit = () => draw()
  // The keyboard covers a fixed screen on some phones, so the call keeps to what is visible.
  const view = window.visualViewport
  const fit = () => {
    const typing = !!view && view.height < innerHeight - 120
    screen.classList.toggle('is-typing', typing)
    screen.style.height = typing ? view.height + 'px' : ''
    screen.style.top = typing ? view.offsetTop + 'px' : ''
  }
  view?.addEventListener('resize', fit)
  view?.addEventListener('scroll', fit)
  phone.addEventListener('change', refit)

  function arrange() {
    const whole = phone.matches && !minimized
    screen.hidden = !whole
    bar.hidden = whole
    // Nothing behind the call can be reached until it is minimized.
    for (const part of root.children) if (part !== screen) (part as HTMLElement).inert = whole
    // The bar already names the conversation of the call.
    root.classList.toggle('call-here', store.topic === controls.topic)
    if (whole && question.parentElement !== slot) slot.append(question)
    else if (!whole && question.parentElement !== bar) bar.append(question)
    const around = whole ? slot : bar
    if (card.parentElement !== around) around.append(card, again)
    if (whole && review.parentElement !== screen) screen.insertBefore(review, slot)
    else if (!whole && review.parentElement !== more) more.append(review)
  }
  function draw(next = state) {
    state = next
    // The header can change its height. What is being read stays where it is.
    keepingNewest(() => {
      const before = scroller.offsetTop
      arrange()
      update()
      scroller.scrollTop += scroller.offsetTop - before
    })
  }
  function update() {
    if (!store.ws) return
    const { status, muted, quiet: silent, researching, seconds, turns } = state, name = store.ws.identity.name
    const time = duration(seconds), whole = !screen.hidden
    const deaf = muted && status === 'listening'
    const doing = status === 'reconnecting' ? statuses[status] : deaf ? 'Microphone muted' : silent && status !== 'working' ? 'Voice off' : researching && status === 'listening' ? 'Listening and researching' : statuses[status]
    const waiting = callQuestions(), next = waiting[0], version = next ? [next.id, store.topic, waiting.length].join() : ''
    // Another conversation that is open already shows its own question.
    const from = next && (next.topicId === store.owner.chatId ? '' : next.topicId)
    const shown = next && (whole || from === controls.topic || from !== store.topic)
    if (!shown && open === 'question') open = ''
    question.hidden = !shown || !whole && !open
    answer.hidden = !shown || whole || !!open
    // A new card shows by itself, because the caller asked for it.
    const shownCards = state.cards ?? [], top = shownCards.at(-1), at = position()
    if ((top?.id ?? '') !== newest) {
      newest = top?.id ?? ''
      picked = ''
      away = false
      if (open === 'all') open = ''
    }
    const showing = !!top && !away && !shown && (whole || open !== 'all')
    card.hidden = !showing
    again.hidden = !top || showing || !!shown || !whole && !!open
    if (showing) {
      const { id, widget } = shownCards[at]!, version = id + JSON.stringify(newestOf(widget))
      if (drawn !== version) {
        drawn = version
        shelf.replaceChildren(widgetCard(widget))
        card.scrollTop = 0
      }
      for (const b of [earlier, count, later]) b.hidden = shownCards.length < 2
      earlier.disabled = !at
      later.disabled = at === shownCards.length - 1
      write(count, at + 1 + ' of ' + shownCards.length)
    }
    write(line, top?.widget.summary ?? '')
    screen.classList.toggle('is-showing', whole && showing)
    place.classList.toggle('is-asking', !!shown || !again.hidden)
    more.hidden = open !== 'all'
    write(prompt, next ? next.title : '')
    write(barTitle, controls.topic ? topicName(controls.topic) : name)
    write(barTime, status === 'connecting' ? '' : time)
    write(barDoing, doing)
    const label = phone.matches ? 'Open the call' : open ? 'Show less' : 'Show transcript'
    go.setAttribute('aria-label', label)
    go.title = label
    if (phone.matches) go.removeAttribute('aria-expanded')
    else go.setAttribute('aria-expanded', String(!!open))
    if (mute.classList.contains('is-on') !== muted) {
      mute.classList.toggle('is-on', muted)
      mute.replaceChildren(icon(muted ? 'muted' : 'mic'))
      mute.setAttribute('aria-label', mute.title = muted ? 'Unmute' : 'Mute')
    }
    write(quiet, silent ? 'Turn voice on' : 'Stop speaking')
    quiet.classList.toggle('is-on', silent)
    quiet.disabled = status === 'connecting'
    if (open === 'all') transcript(said, turns)
    if (version !== asked) {
      asked = version
      question.replaceChildren(...(next ? [
        ...(from !== store.topic ? [el('small', '', 'From ' + topicName(from!))] : []),
        ...(waiting.length > 1 ? [el('small', '', 'First of ' + waiting.length + ' questions')] : []),
        scrolling(promptView(next), hint)] : []))
    }
    if (next) {
      const several = next.question?.mode === 'multiple', written = !next.question?.options?.length
      const how = written ? 'write it' : several ? 'choose one or more' : 'choose one'
      write(hint, muted ? how[0]!.toUpperCase() + how.slice(1) : 'Say your answer or ' + how)
    }
    // Once Pip has asked, the question beside its answers is enough.
    const last = turns.at(-1), asks = next && last && !last.owner && status !== 'speaking' && plain(last.text).endsWith(plain(next.title))
    captionText(screenCaption, asks ? undefined : last)
    face.dataset.state = small.dataset.state = status === 'connecting' ? 'idle' : birdState()
    write(screenTime, status === 'connecting' ? '' : time)
    write(screenTitle, name)
    write(screenNote, doing + (muted && !deaf && !silent ? ', microphone muted' : ''))
    screen.classList.toggle('is-asking', !!next)
    keyCaptions.set('captions', 'Captions', store.kept.captions)
    keyQuiet.b.disabled = status === 'connecting'
    keyCaptions.b.setAttribute('aria-pressed', String(store.kept.captions))
    keyQuiet.set(silent ? 'sound' : 'silent', silent ? 'Turn voice on' : 'Stop speaking', silent)
    keyMute.set(muted ? 'muted' : 'mic', muted ? 'Unmute' : 'Mute', muted)
    const todo = callReview()
    review.hidden = !todo
    review.classList.toggle('is-failed', !!todo?.failed)
    write(review, todo?.label ?? '')
  }
  draw()
  return {
    draw,
    close() {
      place.remove()
      root.classList.remove('in-call', 'call-here')
      phone.removeEventListener('change', refit)
      view?.removeEventListener('resize', fit)
      view?.removeEventListener('scroll', fit)
      screen.remove()
      for (const part of root.children) (part as HTMLElement).inert = false
    },
  }
}
