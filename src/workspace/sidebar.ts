import type { Workspace } from '../api/contract'
import { companion } from '../ui/bird'
import { el } from '../ui/dom'
import { list } from '../ui/format'
import { icon } from '../ui/icons'
import { documentView } from './documents'
import { needsOwner, tile } from './header'
import { phone, sidebar } from './layout'
import { act, div, symbol } from './parts'
import { closeSidebar, leaveSidebar, lists } from './panes'
import { birdState } from './presence'
import { type List, saveLayout, store } from './store'

const filters = ['All topics', 'Needs you', 'Pinned', 'Archived'] as const
let filter: (typeof filters)[number] = 'All topics'
let query: string | null = null

function row(href: string, lead: Element, label: string, needsYou = false) {
  const a = el('a', 'chat-row')
  a.href = href
  a.append(lead, el('span', 'chat-name', label))
  if (needsYou) {
    const mark = el('span', 'mark')
    mark.setAttribute('role', 'img')
    mark.setAttribute('aria-label', 'Needs you')
    a.append(mark)
  }
  // The address may already be right, for example when a kept list is open.
  a.onclick = () => leaveSidebar()
  return a
}
function shown(topic: Workspace['topics'][number]) {
  if (query) return topic.title.toLowerCase().includes(query.toLowerCase())
  if (filter === 'Archived') return !!topic.archived
  if (topic.archived) return topic.id === store.topic
  return filter === 'All topics' || (filter === 'Pinned' ? !!topic.pinned : needsOwner(topic.id))
}
function chats() {
  const { name, color } = store.ws.identity
  const all = filter === 'All topics' && !query
  const rows: Element[] = []
  if (all) {
    const main = row('#chat', companion(color, birdState()), name, needsOwner(store.page.chatId))
    if (!store.topic) main.setAttribute('aria-current', 'page')
    rows.push(main)
    for (const app of list(store.ws.documents).filter((d) => d.pinnedApp && d.interactive)) {
      const open = act('', () => {
        leaveSidebar()
        return documentView(app)
      }, 'chat-row')
      open.append(icon('apps'), el('span', 'chat-name', app.title))
      rows.push(open)
    }
  }
  const topics = store.ws.topics.filter(shown).sort((a, b) => Number(b.pinned) - Number(a.pinned))
  for (const topic of topics) {
    const a = row('#chat/' + topic.id, tile(topic.title), topic.title, needsOwner(topic.id))
    if (topic.id === store.topic) a.setAttribute('aria-current', 'page')
    rows.push(a)
  }
  if (!topics.length)
    rows.push(el('small', 'topic-hint', all ? 'Topics appear here when ' + name + ' starts one.' : 'No matching topics'))
  return rows
}
/** Occasional choices. Pip starts topics from the conversation, so there is nothing to create here. */
function options() {
  const menu = el('details', 'topic-options')
  const toggle = el('summary')
  toggle.setAttribute('aria-label', 'Topic options')
  toggle.title = 'Topic options'
  toggle.append(icon('more'))
  const choices = div('topic-pop')
  function choice(label: string, pressed: boolean | null, action: () => void) {
    const b = act(label, () => {
      menu.open = false
      action()
    })
    if (pressed !== null) b.setAttribute('aria-pressed', String(pressed))
    choices.append(b)
  }
  choice('Search topics', null, searchTopics)
  choices.append(el('hr'))
  for (const name of filters)
    choice(name, filter === name, () => {
      filter = name
      query = null
      renderSidebar()
      focusOptions()
    })
  if (!phone.matches) {
    choices.append(el('hr'))
    choice('Keep this list open', store.kept.sidebar, () => {
      store.kept.sidebar = !store.kept.sidebar
      saveLayout()
      renderSidebar()
      focusOptions()
    })
  }
  menu.append(toggle, choices)
  // Safari reports no related target when a button is clicked. Keep the menu open for that click.
  menu.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget as Node)) menu.open = false
  })
  menu.onkeydown = (e) => {
    if (e.key !== 'Escape' || !menu.open) return
    e.stopPropagation()
    menu.open = false
    toggle.focus()
  }
  return menu
}
const focusOptions = () => sidebar.querySelector<HTMLElement>('.topic-options summary')?.focus()
export function searchTopics() {
  query ??= ''
  renderSidebar()
  sidebar.querySelector<HTMLInputElement>('.topic-filter')?.focus()
}
export function renderSidebar() {
  if (!store.sidebar || !store.page) return
  const active = document.activeElement
  const focused = active instanceof HTMLAnchorElement && sidebar.contains(active) ? active.hash : ''
  const y = sidebar.querySelector('.chats')?.scrollTop ?? 0
  const head = div('pane-head')
  const close = symbol('close', 'Close chats', closeSidebar)
  close.classList.add('close-list')
  head.append(el('h2', '', filter === 'All topics' ? (phone.matches ? 'Menu' : 'Chats') : filter), options(), close)
  const rows = div('chats')
  rows.append(...chats())
  const parts: Element[] = [head]
  if (query !== null) {
    const field = el('input', 'topic-filter')
    field.type = 'search'
    field.placeholder = 'Search topics'
    field.setAttribute('aria-label', field.placeholder)
    field.value = query
    field.oninput = () => {
      query = field.value
      rows.replaceChildren(...chats())
    }
    field.onkeydown = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      query = null
      renderSidebar()
      focusOptions()
    }
    parts.push(field)
  }
  const places = div('places')
  if (phone.matches)
    for (const key of ['tasks', 'artifacts'] as List[]) places.append(row('#' + key, icon(key), lists[key]))
  places.append(row('#settings/activity', icon('activity'), 'Activity'), row('#settings', icon('settings'), 'Settings'))
  sidebar.replaceChildren(...parts, rows, places)
  rows.scrollTop = y
  if (focused) [...sidebar.querySelectorAll('a')].find((a) => a.hash === focused)?.focus({ preventScroll: true })
}
