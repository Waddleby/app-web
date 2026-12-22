import type { SettingsPanel } from '../api/contract'
import { connect, http } from '../api/wire'
import { dialog } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { preferences } from './activity'
import { closeInspector } from './inspector'
import { content, foot, inspector, root, syncStatus, title, toolbar } from './layout'
import { showActivity } from './presence'
import { appDrafts, type OpenPage, phases, store } from './store'
import { draw, pages, reload, schedule } from './sync'

window.addEventListener('pagehide', () => {
  store.voice?.end()
  store.api?.close()
})
document.addEventListener('keydown', (e) => {
  if (root.hidden || dialog.open || $<HTMLDialogElement>('#settings').open || document.querySelector('.trace-sheet[open]')) return
  if (e.key === 'Escape' && !inspector.hidden) {
    closeInspector()
    return
  }
  if (e.key === 'Escape') root.classList.remove('drawer')
  const filter = document.querySelector<HTMLElement>('.topic-filter')
  if ((e.metaKey || e.ctrlKey) && e.key === 'f' && filter) {
    e.preventDefault()
    if (matchMedia('(max-width:760px)').matches) root.classList.add('drawer')
    root.classList.remove('collapsed')
    filter.hidden = false
    filter.focus()
  }
})

export const client = { preferences, reload, open }
function open(state: SettingsPanel) {
  if (store.owner?.chatId!==state.chatId) appDrafts.clear()
  store.owner = state
  const [view = '', key = ''] = location.hash.slice(1).split('/')
  store.section = ['today', 'tasks', 'artifacts'].includes(view) ? view : 'chat'
  store.topic = store.section === 'chat' && /^[0-9a-f-]{36}$/.test(key) ? key : ''
  if (store.section !== 'chat' || store.openCall || store.appDock && store.appDock.topicId!==(store.topic||state.chatId)) closeInspector()
  else if (!store.appDock) inspector.replaceChildren()
  store.generation++
  store.page = null as unknown as OpenPage
  store.older = []
  store.more = false
  store.voice?.end()
  foot.replaceChildren()
  toolbar.replaceChildren()
  content.replaceChildren(el('p', 'loading', 'Loading…'))
  root.classList.remove('drawer')
  title.textContent = pages[store.section] || 'Chat'
  if (!store.api) {
    store.api = connect(
      schedule,
      (msg) => {
        if (!msg.replyTo) phases.clear()
        else if (!msg.phase) phases.delete(msg.replyTo)
        else phases.set(msg.replyTo, msg.phase)
        showActivity()
      },
      (v) => {
        if (!v) {
          phases.clear()
          showActivity()
        }
        store.online = v
        syncStatus.textContent = v ? '' : 'Reconnecting…'
      },
    )
    setInterval(() => {
      if (document.visibilityState === 'visible' && (!store.online || (store.section === 'today' && Date.now() - store.lastDayCheck > 60000 && !root.contains(document.activeElement)))) schedule()
    }, 6000)
    http('/voice')
      .then((r) => {
        store.voiceAvailable = !!r.enabled
        if (store.api && store.page && store.section === 'chat') draw()
      })
      .catch(() => {})
  }
  reload(true)
}

