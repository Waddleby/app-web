import { askToSignIn, onlyCallOpen } from '../api/access'
import { closeSettings } from '../settings/navigation'
import { el } from '../ui/dom'
import { artifacts } from './artifacts'
import { renderHeader, toggles } from './header'
import { closeInspector } from './inspector'
import { foot, inspector, pane, phone, roomy, root, scroller, settings, sidebar, stage, wide } from './layout'
import { act, div, empty, entry, symbol } from './parts'
import { renderSidebar } from './sidebar'
import { closeStage, keepingNewest } from './stage'
import { type List, saveLayout, store } from './store'
import { reload, work } from './sync'
import { today } from './today'
import { workList } from './work'

export const lists: Record<List, string> = { today: 'For You', tasks: 'Tasks', artifacts: 'Artifacts' }

/** The address of the open conversation. A list has its own, so links to it keep working. */
const conversation = () => (store.topic ? '#chat/' + store.topic : '#chat')

export function showPanes() {
  // Settings take the place of the sidebar. What was open there or as a list returns when they close.
  const inSettings = settings.open, covered = inSettings && !roomy.matches
  // An item opened from Settings covers the chat and leaves the settings beside it.
  const whole = !!store.stage && (inSettings || stage.classList.contains('is-wide'))
  keepingNewest(() => {
    sidebar.hidden = !store.sidebar || inSettings
    // An open item lies over the list it came from. Closing it shows the list again.
    pane.hidden = !store.pane || !!store.stage || inSettings
    stage.hidden = !store.stage
    root.classList.toggle('with-sidebar', store.sidebar && !inSettings)
    root.classList.toggle('with-pane', !!store.pane && !store.stage && !inSettings)
    root.classList.toggle('with-stage', !!store.stage)
    root.classList.toggle('whole-stage', whole)
    root.classList.toggle('with-settings', inSettings)
    root.classList.toggle('settings-cover', covered)
  })
  // What is covered leaves the tab order. A phone has room for one thing at a time.
  scroller.inert = whole || covered || (phone.matches && (store.sidebar || !!store.pane || !!store.stage))
  foot.inert = whole || covered
  renderHeader()
  store.voice?.redraw()
}
export function openSidebar() {
  if (onlyCallOpen()) return askToSignIn()
  if (settings.open && !closeSettings()) return
  if (!wide.matches && !closeStage()) return
  store.sidebar = true
  if (!wide.matches) {
    if (!inspector.hidden) closeInspector()
    if (store.pane) closePane(false)
  }
  renderSidebar()
  showPanes()
  sidebar.querySelector<HTMLElement>('.close-list')?.focus({ preventScroll: true })
}
export function closeSidebar() {
  store.sidebar = store.kept.sidebar = false
  saveLayout()
  showPanes()
  toggles.chats.focus({ preventScroll: true })
}
/** Choosing something in the sidebar closes it, unless the owner keeps it open. */
export function leaveSidebar() {
  if (!store.sidebar || (store.kept.sidebar && !phone.matches)) return
  store.sidebar = false
  showPanes()
}
export function openList(list: List) {
  if (store.pane === list && inspector.hidden && !store.stage && !settings.open) return closePane()
  if (!closeStage()) return
  if (!inspector.hidden) closeInspector()
  if (location.hash === '#' + list) return
  location.hash = list
}
/** `forget` is false when the sidebar needs the space. A list the owner keeps open then returns later. */
export function closePane(forget = true) {
  const from = store.pane
  if (!from) return
  if (forget) {
    store.kept.pane = ''
    saveLayout()
  }
  if (['', conversation()].includes(location.hash)) {
    store.pane = ''
    showPanes()
  } else location.hash = conversation()
  if (forget) (toggles[from].offsetParent ? toggles[from] : toggles.chats).focus({ preventScroll: true })
}

const heading = el('h2')
const add = symbol('plus', 'New task', () => entry('New task', '', (title) => work('create_task', { title })))
const keep = symbol('pin', 'Keep this list open', () => {
  store.kept.pane = store.kept.pane === store.pane ? '' : store.pane
  saveLayout()
  renderPane()
})
const close = symbol('close', 'Close list', () => closePane())
close.classList.add('close-list')
const head = div('pane-head')
head.append(heading, add, keep, close)
const body = div('pane-body')
pane.append(head, body)
pane.setAttribute('aria-labelledby', (heading.id = 'pane-title'))

export function renderPane() {
  if (!store.pane || !store.page) return
  const list = store.pane, y = body.dataset.list === list ? body.scrollTop : 0
  heading.textContent = lists[list]
  add.hidden = list !== 'tasks'
  keep.setAttribute('aria-pressed', String(store.kept.pane === list))
  body.dataset.list = list
  body.replaceChildren()
  if (list === 'tasks') workList(body)
  else if (list === 'artifacts') artifacts(body)
  else if (store.page.today) today(body)
  else if (store.todayProblem) {
    empty('Couldn’t load For You', store.todayProblem, body, 'today')
    body.append(act('Try again', () => reload()))
  }
  else body.append(el('p', 'loading', 'Loading…'))
  body.scrollTop = y
}
/** Shows the list an address asks for, or the one the owner keeps open. */
export function arrange(asked: List | '') {
  if (onlyCallOpen()) {
    store.pane = ''
    store.sidebar = false
    return showPanes()
  }
  const room = wide.matches || !store.stage
  if (asked && store.kept.pane && asked !== store.kept.pane) {
    store.kept.pane = asked
    saveLayout()
  }
  if (phone.matches) {
    store.pane = asked
    store.sidebar &&= !asked && room
  } else if (wide.matches) {
    store.pane = asked || store.kept.pane
    store.sidebar ||= store.kept.sidebar
  } else {
    if (asked) store.sidebar = false
    store.pane = asked || (store.sidebar ? '' : store.kept.pane)
    store.sidebar = room && (store.sidebar || (store.kept.sidebar && !store.pane))
  }
  showPanes()
}
/** A smaller window has no room for everything. The list being used stays. */
export function watchWidth() {
  roomy.addEventListener('change', showPanes)
  for (const width of [wide, phone])
    width.addEventListener('change', () => {
      if (!store.page) return
      arrange(store.pane)
      renderSidebar()
      renderPane()
    })
}
