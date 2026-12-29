import type { HistoryQuery, WorkChange } from '../api/contract'
import { tools } from '../settings/services'
import { dialog } from '../ui/dialog'
import { reason } from '../ui/dom'
import { mismatch, server } from '../version'
import { uuid } from '../ui/format'
import { preferences } from './activity'
import { arrive, holdCard, placeHint } from './card'
import { composer } from './composer'
import { syncDocument } from './documents'
import { renderHeader } from './header'
import { renderInspector } from './inspector'
import { content, foot, pane, root, scroller, sidebar, syncStatus } from './layout'
import { timeline } from './messages'
import { renderPane } from './panes'
import { act, empty } from './parts'
import { receive } from './prompts'
import { syncReview } from './review'
import { syncForm } from './secure'
import { renderSidebar } from './sidebar'
import { type OpenWorkspace, store } from './store'
import { syncBrowser } from './browser'
import { syncWork } from './work'

export type Action = WorkChange['action']
type Command<A, T = WorkChange> = T extends { action: infer Named } ? (A extends Named ? T : never) : never
type Rest<T> = T extends unknown ? Omit<T, 'action' | 'chatId' | 'mode' | 'commandId'> : never
/** What an action needs besides the envelope that work() adds. */
export type Fields<A extends Action> = Rest<Command<A>>
export async function work<A extends Action>(action: A, fields = {} as Fields<A>) {
  const params = { chatId: store.owner.chatId, mode: 'codex', action, commandId: uuid(), ...fields } as unknown as WorkChange
  const p = await store.api.request('work.change', params, '/work', true)
  if (p.chatId !== store.owner.chatId) throw Error('Workspace changed. Reload this tab.')
  schedule()
  return params.commandId
}
/** What the owner reads keeps its place, also when a card above it grows. */
function holdPlace() {
  const top = scroller.getBoundingClientRect().top, first = [...content.children].find((n) => n.id && n.getBoundingClientRect().bottom > top)
  if (!first) return () => {}
  const { id } = first, at = first.getBoundingClientRect().top
  return () => { scroller.scrollTop += (document.getElementById(id)?.getBoundingClientRect().top ?? at) - at }
}
export function draw() {
  if (!store.page || !store.ws) return
  const y = scroller.scrollTop, hold = holdCard(), stay = holdPlace(), active = document.activeElement as HTMLInputElement | null, at = active?.selectionStart ?? null
  const place = [content, pane].find((part) => part.contains(active)), writing = place && active!.closest<HTMLElement>('.question')?.dataset.prompt
  content.replaceChildren()
  renderHeader()
  timeline()
  renderInspector()
  renderPane()
  syncDocument()
  syncWork()
  syncReview()
  syncBrowser()
  store.voice?.redraw()
  scroller.scrollTop = y
  stay()
  hold()
  syncForm()
  placeHint()
  // The answer being written keeps the cursor.
  const field = writing && !dialog.open && [...place!.querySelectorAll<HTMLElement>('.question')].find((n) => n.dataset.prompt === writing)?.querySelector('input')
  if (!field) return
  field.focus({ preventScroll: true })
  if (field.type === 'text') field.setSelectionRange(at, at)
}
export function historyPage(before?: number, topic = store.topic) {
  const params: HistoryQuery = { workspace: 1, limit: 60, scope: topic || store.owner.chatId }
  if (before) params.before = before
  return store.api.request('chat.history', params, '?' + new URLSearchParams(params as Record<string, string>))
}
/** The server notifies the phone about an answer that arrives after the owner left. */
export function tellPresence(here = document.visibilityState === 'visible') {
  if (store.page?.capabilities?.features?.includes('presence')) store.api?.present(here)
}
export function schedule() {
  clearTimeout(store.refreshTimer)
  if (!root.hidden) store.refreshTimer = setTimeout(() => reload(), 120)
}
/** A call reports work from its own conversation, which may not be the one on screen. */
function callUpdate() {
  const call = store.voice
  if (!call) return
  call.questions()
  if (call.topic === store.topic) call.sync(store.page)
  else if (call.managed || call.waiting()) historyPage(undefined, call.topic).then((page) => call.sync(page)).catch(() => {}) // The next update tries again.
}
/** For You needs two more requests. When they fail, the conversation still loads. */
async function forYou() {
  try {
    const [plan] = await Promise.all([store.api.request('plan.today', {}, '/today'), tools.load()])
    return { today: plan.today, problem: '' }
  } catch (err) {
    return { problem: reason(err) }
  }
}
export async function reload(bottom = false) {
  if (root.hidden || !store.api) return
  const ticket = ++store.generation
  const first = !store.page
  try {
    const [snapshot, plan] = await Promise.all([historyPage(), store.pane === 'today' ? forYou() : null])
    if (ticket !== store.generation || root.hidden) return
    // Servers before contract 1.16 name their version only here.
    server.contract = snapshot.capabilities?.contract ?? server.contract
    const problem = mismatch(server)
    if (problem) throw Error(problem)
    if (snapshot.chatId !== store.owner.chatId || snapshot.mode !== 'codex') return location.reload()
    if (!snapshot.workspace?.identity?.rev) return location.reload()
    const stick =
      bottom || first || scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 64
    const active = document.activeElement as HTMLInputElement | null
    const pos = active?.selectionStart ?? null
    store.page = { ...snapshot, today: plan?.today }
    tellPresence()
    store.todayProblem = plan?.problem ?? ''
    // After a failure the next check is due at once.
    if (plan) store.lastDayCheck = plan.problem ? 0 : Date.now()
    store.ws = store.page.workspace as OpenWorkspace
    receive(snapshot)
    callUpdate()
    if (store.preference) preferences(store.preference)
    if (!store.older.length) store.more = store.page.more
    if (active?.className !== 'topic-filter' && !sidebar.querySelector('details[open]')) renderSidebar()
    draw()
    if (
      !foot.children.length ||
      foot.dataset.locked !== String(!!store.ws.topics.find((t) => t.id === store.topic)?.archived)
    )
      composer()
    if (stick) scroller.scrollTop = scroller.scrollHeight
    arrive()
    placeHint()
    if (active?.classList.contains('artifact-filter')) {
      const field = document.querySelector<HTMLInputElement>('.artifact-filter')
      field?.focus({ preventScroll: true })
      field?.setSelectionRange(pos, pos)
    }
    syncStatus.textContent = store.online ? '' : 'Reconnecting…'
  } catch (err) {
    if (ticket !== store.generation) return
    syncStatus.textContent = 'Offline · Retrying'
    if (!store.page) {
      content.replaceChildren()
      empty('Couldn’t load this view', reason(err))
      content.append(act('Try again', () => reload(true)))
    }
    clearTimeout(store.refreshTimer)
    store.refreshTimer = setTimeout(() => reload(), 5000)
  }
}
