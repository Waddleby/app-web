import { tools } from '../settings/services'
import { companion } from '../ui/bird'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { icon } from '../ui/icons'
import { inspect } from './inspector'
import { header, inspector, pane, phone, settings, sidebar, title, toolbar } from './layout'
import { act, div, symbol } from './parts'
import { birdState } from './presence'
import { closeSidebar, openList, openSidebar } from './panes'
import { pending } from './requests'
import { type List, store } from './store'
import { goto, topicName } from './topics'
import { callVoice } from './voice'

/** An icon button that names itself as soon as it is pointed at. */
function tool(key: string, label: string, handler: () => unknown) {
  const b = symbol(key, label, handler)
  b.removeAttribute('title')
  b.dataset.tip = label
  b.classList.add('tool')
  return b
}
// These stay in place while the page refreshes, so focus is never lost.
export const toggles: Record<'chats' | List, HTMLButtonElement> = {
  chats: tool('sidebar', 'Chats', () => (store.sidebar && !settings.open ? closeSidebar() : openSidebar())),
  today: tool('today', 'For You', () => openList('today')),
  tasks: tool('tasks', 'Tasks', () => openList('tasks')),
  artifacts: tool('artifacts', 'Artifacts', () => openList('artifacts')),
}
const waiting = el('span', 'mark')
waiting.setAttribute('role', 'img')
const count = el('b', 'count')
const home = tool('back', 'Back to main chat', () => goto(''))
home.classList.add('home')
const call = tool('phone', 'Start voice call', callVoice)
export const details = act('', inspect, 'who')
toggles.chats.append(waiting)
toggles.today.append(count)

const left = div('room-start'), group = div('list-tools')
left.append(toggles.chats, home)
group.append(toggles.today, toggles.tasks, toggles.artifacts)
header.prepend(left)
toolbar.append(call, group)
title.append(details)

/** A question or approval in this conversation still needs the owner. */
export function needsOwner(id: string) {
  return pending().some((r) => r.topicId === id) || list(store.page.approvals).some((a) => a.topicId === id && a.state === 'pending')
}
/** A topic is a rounded square with its initial, as in the Apple apps. Only the assistant is round. */
export function tile(name: string) {
  const mark = el('span', 'tile', [...name.trim()][0]?.toUpperCase() ?? '')
  mark.setAttribute('aria-hidden', 'true')
  return mark
}
export function renderHeader() {
  if (!store.page || !store.ws) return
  const { name, color } = store.ws.identity
  const here = store.topic || store.page.chatId
  const others = [store.page.chatId, ...store.ws.topics.filter((t) => !t.archived).map((t) => t.id)].filter((id) => id !== here && needsOwner(id))
  waiting.hidden = !others.length
  waiting.setAttribute('aria-label', 'Another chat needs you')
  toggles.chats.dataset.tip = phone.matches ? 'Menu' : 'Chats'
  toggles.chats.setAttribute('aria-expanded', String(!sidebar.hidden))
  const requests = pending().length + tools.reviews().length
  count.textContent = requests ? String(requests) : ''
  toggles.today.setAttribute('aria-label', requests ? 'For You, ' + requests + ' waiting' : 'For You')
  for (const key of ['today', 'tasks', 'artifacts'] as const)
    toggles[key].setAttribute('aria-expanded', String(store.pane === key && !pane.hidden && inspector.hidden))
  home.hidden = !store.topic
  home.dataset.tip = 'Back to ' + name
  home.setAttribute('aria-label', home.dataset.tip)
  home.replaceChildren(icon('back'), companion(color, birdState()))
  call.hidden = !store.voiceAvailable
  call.disabled = !!store.voice
  const label = store.topic ? topicName(store.topic) : name
  details.classList.toggle('is-topic', !!store.topic)
  details.setAttribute('aria-label', label + ', conversation details')
  details.setAttribute('aria-expanded', String(!inspector.hidden))
  const text = el('span', 'who-name')
  text.append(el('span', '', label), icon('down'))
  details.replaceChildren(store.topic ? tile(label) : companion(color, birdState()), text)
}
