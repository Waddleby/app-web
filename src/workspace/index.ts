import type { SettingsPanel } from '../api/contract'
import { connect, http } from '../api/wire'
import { askToSignIn, onLimit, onlyCallOpen } from '../api/access'
import { closeSettings, leaveSettings } from '../settings/navigation'
import { tools } from '../settings/services'
import { app } from '../settings/state'
import { dialog } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { preferences } from './activity'
import { renderHeader } from './header'
import { closeInspector } from './inspector'
import { content, foot, inspector, pane, phone, root, settings, sidebar, syncStatus } from './layout'
import { arrange, closePane, closeSidebar, lists, openSidebar, watchWidth } from './panes'
import { showActivity } from './presence'
import { closeSide } from './side'
import { renderSidebar, searchTopics } from './sidebar'
import { checkVersion } from '../update'
import { closeStage } from './stage'
import { type List, type OpenPage, answers, attempts, images, phases, store, textDrafts } from './store'
import { draw, reload, schedule, tellPresence } from './sync'

window.addEventListener('pagehide', () => {
  store.voice?.end()
  tellPresence(false)
  store.api?.close()
})
document.addEventListener('visibilitychange', () => tellPresence())
document.addEventListener('keydown', (e) => {
  if (root.hidden || dialog.open || document.querySelector('.trace-sheet[open]')) return
  if (e.key === 'Escape' && !inspector.hidden) {
    closeInspector()
    return
  }
  if (e.key === 'Escape') {
    if (store.stage) closeStage(true)
    else if (settings.open) closeSettings()
    else if (store.sidebar && !store.kept.sidebar) closeSidebar()
    else if (store.pane && !store.kept.pane) closePane()
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'f' && store.page) {
    e.preventDefault()
    if (settings.open && settings.contains(document.activeElement)) return $('#query').focus()
    openSidebar()
    if (!settings.open) searchTopics()
  }
})

watchWidth()

export const client = { preferences, reload, open }
const callAddress = () => (store.callTopic ? '#chat/' + store.callTopic : '#chat')
/** Leaves only the conversation of the call. Drafts stay, and everything else loads again after signing in. */
onLimit(() => {
  app.closedUnsaved = settings.open && !!(settings.querySelector('[data-dirty=true]') || (dialog.open && dialog.querySelector('input, textarea, select')))
  for (const box of document.querySelectorAll<HTMLDialogElement>('dialog[open]:not(#settings, .sign-in-again)')) box.close()
  closeSide()
  if (store.stage) {
    delete store.stage.leave
    closeStage()
  }
  if (!inspector.hidden) closeInspector()
  const { chatId, identity } = app.state
  app.state = { chatId, identity, version: 0, groups: {}, notes: [], connections: [] } as unknown as typeof app.state
  app.names = {}
  tools.forget()
  images.clear()
  store.prompts = []
  store.older = []
  store.ws = { ...store.ws, ...Object.fromEntries(Object.entries(store.ws).map(([key, value]) => [key, Array.isArray(value) ? [] : key === 'identity' ? value : undefined])) } as typeof store.ws
  store.page = null as unknown as OpenPage
  leaveSettings(callAddress())
  sidebar.replaceChildren()
  pane.querySelector('.pane-body')?.replaceChildren()
  open(app.state)
})
/** Any other address needs the owner. */
export function staysInCall() {
  if (!onlyCallOpen()) return false
  if (location.hash !== callAddress()) {
    history.replaceState(null, '', callAddress())
    askToSignIn()
  }
  return true
}
/** A reply that was being written or saved is about to load, so its turn shows no more work. Any other turn may still run. */
function over(id: string) {
  const last = phases.get(id)
  if (last?.phase === 'writing' || last?.phase === 'finishing') phases.set(id, { ...last, writes: false, ended: true })
  else phases.delete(id)
}
function open(state: SettingsPanel) {
  // Answers from before an update are already here when the page opens.
  if (store.owner && store.owner.chatId !== state.chatId) {
    for (const kept of [textDrafts, answers, attempts]) kept.clear()
    store.prompts = []
    store.voice?.end()
  }
  const same = !!store.page && store.owner?.chatId === state.chatId
  store.owner = state
  const [view = '', key = ''] = location.hash.slice(1).split('/')
  // A list opens beside the conversation that is already there.
  const list = Object.hasOwn(lists, view) ? (view as List) : ''
  const topic = list ? store.topic : /^[0-9a-f-]{36}$/.test(key) ? key : ''
  const stays = same && topic === store.topic
  store.topic = topic
  if (list && !inspector.hidden) closeInspector()
  else if (!stays) inspector.replaceChildren()
  // On a phone the item covers the conversation or list that was just chosen.
  if (store.stage && (list || (phone.matches && !stays))) closeStage()
  arrange(list)
  if (stays) {
    draw()
    renderSidebar()
    if (list && !pane.contains(document.activeElement)) pane.querySelector<HTMLElement>('.close-list')?.focus({ preventScroll: true })
    reload()
    return
  }
  store.generation++
  store.page = null as unknown as OpenPage
  store.older = []
  store.more = false
  showActivity()
  foot.replaceChildren()
  content.replaceChildren(el('p', 'loading', 'Loading…'))
  if (!store.api) {
    store.api = connect(
      schedule,
      (msg) => {
        if (!msg.replyTo) for (const id of phases.keys()) over(id)
        else if (!msg.phase) over(msg.replyTo)
        else {
          // Between the last word and the saved reply the server is finishing. Some turns finish without writing.
          const writes = msg.phase === 'writing' || (msg.phase === 'finishing' && !!phases.get(msg.replyTo)?.writes)
          phases.set(msg.replyTo, { ...msg, writes })
        }
        showActivity()
      },
      (v) => {
        store.online = v
        if (!v) phases.clear()
        showActivity()
        if (v) void checkVersion()
        syncStatus.textContent = v ? '' : 'Reconnecting…'
      },
    )
    setInterval(() => {
      if (document.visibilityState === 'visible' && (!store.online || (store.pane === 'today' && Date.now() - store.lastDayCheck > 60000 && !root.contains(document.activeElement)))) schedule()
    }, 6000)
    http('/voice')
      .then((r) => {
        store.voiceAvailable = !!r.enabled
        if (store.api && store.page) draw()
      })
      .catch(() => {})
    http('/browser')
      .then((r) => {
        store.browserAvailable = r.enabled
        if (store.page) renderHeader()
      })
      .catch(() => {})
  }
  reload(true)
}

