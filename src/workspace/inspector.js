import { companion } from '../ui/bird'
import { dialog, editor } from '../ui/dialog'
import { button, el } from '../ui/dom'
import { list, pretty, when } from '../ui/format'
import { icon } from '../ui/icons'
import { documentView } from './documents'
import { fileRow } from './files'
import { details, renderHeader } from './header'
import { compact, inspector, room, root, shade, sidebar } from './layout'
import { learning, notes } from './memory'
import { act, disclosure, div, entry, item, show, symbol } from './parts'
import { birdState } from './presence'
import { syncDock } from './programs'
import { projectPanel } from './project'
import { pending, requestView } from './requests'
import { scheduleView } from './schedules'
import { store } from './store'
import { work } from './sync'
import { commitmentRows, taskRows } from './tasks'
import { goto } from './topics'

export function positionInspector() {
  root.classList.toggle('transcribing', !!store.openCall)
  const visible = !inspector.hidden
  root.classList.toggle('inspecting', visible)
  shade.hidden = !visible || !compact.matches
  room.inert = sidebar.inert = visible && (compact.matches || root.classList.contains('is-expanded'))
}
export function closeInspector() {
  store.appDock = null
  inspector.classList.remove('app-dock')
  const call = store.openCall && document.getElementById('message-' + store.openCall)?.querySelector('.call-entry')
  store.openCall = ''
  root.classList.remove('is-expanded')
  inspector.classList.remove('transcript-panel')
  inspector.setAttribute('aria-label', 'Conversation details')
  inspector.hidden = true
  inspector.replaceChildren()
  positionInspector()
  if (call) {
    call.setAttribute('aria-expanded', 'false')
    call.focus({ preventScroll: true })
  } else details.focus({ preventScroll: true })
  renderHeader()
}
export function inspect() {
  if (!inspector.hidden) {
    closeInspector()
    return
  }
  inspector.hidden = false
  positionInspector()
  renderInspector()
  renderHeader()
  inspector.querySelector('button').focus()
}
let tab = 'Tasks'
export function renderInspector() {
  if (store.appDock) { syncDock(); return }
  if (inspector.hidden || !store.page || store.openCall) return
  const previous = inspector.querySelector('.inspector-body')?.scrollTop || 0
  const t = store.ws.topics.find((v) => v.id === store.topic)
  const id = store.topic || store.page.chatId
  const scoped = (items) => list(items).filter((v) => v.topicId === id)
  const head = div('inspector-head')
  const tabs = div('inspector-tabs')
  const panel = div('inspector-body')
  head.append(
    symbol('close', 'Close inspector', closeInspector),
    companion(store.ws.identity.color, birdState()),
    el('strong', '', t?.title || store.ws.identity.name),
  )
  if (t) {
    const fields = { target: t.id, rev: t.rev }
    const actions = div('row-actions')
    actions.append(
      act('Rename', () =>
        entry('Rename topic', t.title, (title) => work('update_topic', { ...fields, title })),
      ),
    )
    if (!t.archived)
      actions.append(
        act(t.pinned ? 'Unpin' : 'Pin', async () => {
          await work(t.pinned ? 'unpin' : 'pin', fields)
          dialog.close()
        }),
      )
    actions.append(
      act(t.archived ? 'Restore' : 'Archive', async () => {
        if (t.archived || confirm('Archive this topic?')) {
          await work(t.archived ? 'restore' : 'archive', fields)
          dialog.close()
          goto('')
        }
      }),
    )

    const options = el('details', 'topic-actions')
    options.append(el('summary', '', 'Topic options'), actions)
    if (t.nextStep) options.append(el('small', '', 'Next · ' + t.nextStep))
    if (t.blocker) options.append(el('small', '', 'Blocked by ' + t.blocker))
    head.append(options)
  }
  for (const label of ['Tasks', 'Media', 'Documents', 'Memory']) {
    const b = button(label, () => {
      tab = label
      renderInspector()
      inspector.querySelector('.inspector-body').scrollTop = 0
      inspector.querySelector('[aria-pressed=true]').focus()
    })
    b.setAttribute('aria-pressed', String(tab === label))
    tabs.append(b)
  }
  inspector.replaceChildren(head, tabs, panel)
  const heading = (label) => panel.append(el('h2', '', label))
  const hint = (text) => panel.append(el('p', 'inspector-hint', text))
  if (tab === 'Tasks') {
    const tasks = scoped(store.ws.tasks)
    const active = tasks.filter((v) => ['running', 'queued'].includes(v.state))
    const open = tasks.filter((v) => !['running', 'queued', 'done', 'cancelled'].includes(v.state))
    const jobs = scoped(store.ws.schedules)
    const running = jobs.filter((v) => v.running || v.kind === 'research')
    const scheduled = jobs.filter((v) => !v.running && v.kind !== 'research')
    const plans = scoped(store.ws.briefPlans)
    const briefs = scoped(store.ws.activeBriefs)
    const replies = store.page.messages.filter(
      (v) => (v.topicId || store.page.chatId) === id && ['queued', 'running'].includes(v.state),
    )
    const project = store.ws.topics.find(t => t.id === id && !t.archived)
    if (project) projectPanel(panel, project)
    heading('In progress')
    if (!running.length && !active.length && !briefs.length && !replies.length) hint('Nothing running')
    for (const brief of briefs)
      item(panel, brief.kind === 'morning' ? 'Morning brief' : 'Meeting brief', 'Preparing…')
    for (const job of running)
      item(panel, job.detail, job.running ? 'Running' : 'Queued', () => scheduleView(job)).prepend(
        icon('clock'),
      )
    for (const m of replies)
      item(panel, store.ws.identity.name, m.state === 'queued' ? 'Reply queued' : 'Preparing a reply…')
    taskRows(panel, active)
    const requests = scoped(pending())
    if (requests.length) heading('Needs you')
    for (const r of requests)
      item(panel, r.presentation?.prompt || r.proposal?.detail || 'Review request', 'Waiting for input', () =>
        requestView(r),
      )
    const promises = scoped(store.ws.commitments).filter(c => ['waiting','due'].includes(c.state))
    if (promises.length) { heading('Commitments'); commitmentRows(panel, promises) }
    heading('Scheduled')
    if (!scheduled.length && !plans.length) hint('Ask for a reminder or recurring brief in this chat.')
    for (const plan of plans) {
      const row = item(panel, plan.title, plan.nextAt ? when(plan.nextAt) : 'Paused', () => {
        show(plan.title)
        editor.append(disclosure('Routine details', plan))
      })
      row.append(
        act(plan.nextAt ? 'Pause' : 'Resume', () =>
          work('brief_status', {
            target: plan.id,
            rev: plan.rev,
            status: plan.nextAt ? 'pause' : 'resume',
          }),
        ),
      )
    }
    for (const job of scheduled)
      item(panel, job.detail, when(job.dueAt) || 'Scheduled', () => scheduleView(job))
    if (open.length) {
      heading('Open tasks')
      taskRows(panel, open)
    }
    if (!t?.archived)
      panel.append(
        act(
          'New task',
          () => entry('New task', '', (title) => work('create_task', { title, target: id })),
          'inline-link',
        ),
      )
    const runs = scoped(store.ws.scheduleActivity).filter((r) => r.outcome !== 'running')
    if (runs.length) heading('Recent runs')
    for (const run of runs)
      item(panel, run.detail, pretty(run.outcome) + ' · ' + when(run.startedAt), () =>
        scheduleView(run),
      )
  } else if (tab === 'Memory') {
    const book = store.topic ? store.page.topicMemory : store.page.memory
    if (book?.book === id) {
      notes(panel, null, [book])
      if (!store.topic) learning(panel, book)
    }
    else hint('Memory is unavailable.')
  } else {
    if (tab === 'Documents')
      for (const d of scoped(store.ws.documents))
        item(panel, d.title, 'Version ' + d.rev, () => documentView(d))
    for (const f of scoped(store.ws.files)) {
      const media = ['image', 'video'].includes(f.kind) || /\.(mp4|mov|webm|m4v)$/i.test(f.name)
      if (media === (tab === 'Media')) fileRow(panel, f)
    }
    if (!panel.childElementCount)
      hint(tab === 'Media' ? 'No shared photos or videos' : 'No documents or files yet')
  }
  panel.scrollTop = previous
}
