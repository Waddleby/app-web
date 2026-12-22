import { dialog, editor, notice } from '../ui/dialog'
import { el } from '../ui/dom'
import { list, pretty, when } from '../ui/format'
import { icon } from '../ui/icons'
import { scrollMessage } from './messages'
import { act, disclosure, div, entry, item, show, words } from './parts'
import { ask, pending } from './requests'
import { store } from './store'
import { work } from './sync'
import { goto, topicName } from './topics'

export function taskView(t) {
  show(t.title, topicName(t.topicId) + ' · ' + pretty(t.state))
  const fields = { target: t.id, rev: t.rev }
  const change = async (action) => {
    await work(action, fields)
    dialog.close()
  }
  if (t.status) editor.append(words(div('reading'), t.status))
  if (t.plan) editor.append(disclosure('Plan', t.plan))
  if (t.result) editor.append(words(div('reading'), t.result))
  for (const r of pending().filter((r) => r.taskId === t.id)) editor.append(ask(r))
  const bar = div('row-actions')
  if (['done', 'cancelled'].includes(t.state)) bar.append(act('Reopen', () => change('reopen')))
  else {
    if (['open', 'failed'].includes(t.state))
      bar.append(
        act('Edit', () =>
          entry('Edit task', t.title, (title) =>
            work('update_task', { ...fields, title, status: t.status }),
          ),
        ),
        act('Run', () => change('run')),
      )
    bar.append(
      act('Cancel task', () => {
        if (confirm('Cancel this task?')) return change('cancel')
      }),
    )
    if (t.state === 'open') bar.append(act('Mark complete', () => change('complete'), 'primary'))
  }
  editor.append(
    bar,
    act('Open conversation', () => goto(t.topicId), 'inline-link'),
  )
}
export function taskRows(target, tasks) {
  for (const t of tasks) {
    const done = ['done', 'cancelled'].includes(t.state)
    const row = item(target, t.title, topicName(t.topicId) + ' · ' + pretty(t.state), () => taskView(t))
    if (done || t.state === 'open') {
      const mark = act(
        done ? '✓' : '',
        () => work(done ? 'reopen' : 'complete', { target: t.id, rev: t.rev }),
        'task-check',
      )
      mark.setAttribute('aria-label', (done ? 'Reopen ' : 'Complete ') + t.title)
      row.prepend(mark)
    } else row.prepend(icon('clock'))
    row.append(el('small', '', '›'))
  }
}
export function commitmentLabel(c) {
  if (!['waiting', 'due'].includes(c.state)) return pretty(c.state)
  const who = c.waitingOn === 'other' ? 'Waiting for a reply' : c.waitingOn === 'owner' ? 'Your commitment' : 'Tracking'
  return [who, c.state === 'due' ? 'Follow up' : c.checkOnly ? 'Check in' : 'Due', when(c.dueAt)].join(' · ')
}
export function commitmentRows(parent, rows) {
  for (const c of rows) item(parent, c.title, topicName(c.topicId) + ' · ' + commitmentLabel(c), () => commitmentView(c))
}
export function commitmentView(c) {
  show(c.title, commitmentLabel(c))
  const trail = list(c.trail).filter(v=>v.kind !== 'separate')
  const active = ['waiting','due'].includes(c.state)
  const connect = async (status,answer,restore) => {
    await work('connect_commitment', {target:c.id,rev:c.rev,status,answer,restore})
    dialog.close()
  }
  if (trail.length || active && list(store.ws.assignments).length) editor.append(el('strong','','Sources and progress'))
  for (const row of trail) {
    const group = div('commitment-source')
    group.append(el('small','',row.label + (row.kind === 'suggestion' ? ' · Possible match' : '')))
    if (row.title || row.ref) group.append(el('div','',row.title || row.ref))
    if (row.kind === 'origin') group.append(act('Open conversation',()=>{
      const here = document.getElementById('message-' + row.id)
      goto(c.topicId)
      if (here) scrollMessage(row.id)
    },'inline-link'))
    if (active) {
      const control = (name,status)=>act(name,()=>connect(status,row.id,row.rev),'inline-link')
      if (row.kind === 'assignment') group.append(control('Unlink','separate'))
      if (row.kind === 'suggestion') group.append(control('Link','link'),control('Keep separate','separate'))
      if (row.kind === 'merged') group.append(control('Undo combination','split'))
      if (row.kind === 'possible') group.append(act('Combine…',()=>{
        if (confirm('Keep this commitment and its check date? The other reminder will stop. You can undo this here.')) return connect('merge',row.id,row.rev)
      },'inline-link'))
    }
    editor.append(group)
  }
  if (active && list(store.ws.assignments).length) {
    const selector = el('select')
    selector.setAttribute('aria-label','Linked task')
    selector.append(new Option('Link a task from an app…',''))
    for (const task of store.ws.assignments) selector.append(new Option(task.title + ' · ' + task.source,task.id))
    const link=act('Link',()=>connect('link',selector.value),'secondary')
    link.disabled = true
    selector.onchange=()=>{link.disabled = !selector.value}
    const controls=div('source-controls')
    controls.append(selector,link)
    editor.append(controls)
  }
  for (const [label, text] of [['Outcome', c.goal], ['Blocked by', c.blocker], ['Next step', c.nextStep], ['Evidence', c.evidence], ['Unsent draft', c.followUp?.draft]])
    if (text && text !== c.title) item(editor, label, text)
  if (['waiting', 'due'].includes(c.state)) {
    const change = async (action, at) => {
      await work(action, { target: c.id, rev: c.rev, at })
      dialog.close()
    }
    const at = el('input')
    at.type = 'datetime-local'
    at.setAttribute('aria-label', 'Next check in local time')
    const time = new Date(c.dueAt)
    at.value = new Date(time.getTime() - time.getTimezoneOffset()*60000).toISOString().slice(0,16)
    const buttons = div('row-actions')
    buttons.append(act('Stop tracking', () => {
      if (confirm('Stop tracking this commitment?')) return change('cancel_commitment')
    }, 'danger'), act('Reschedule', () => {
      if (!(Date.parse(at.value) > Date.now())) return notice('Choose a future time.')
      return change('reschedule_commitment', new Date(at.value).toISOString())
    }), act('Mark done', () => change('complete_commitment'), 'primary'))
    editor.append(at, buttons)
  }
  editor.append(act('Open ' + topicName(c.topicId), () => goto(c.topicId), 'inline-link'))
}
