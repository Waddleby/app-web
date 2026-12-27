import { dialog, editor, notice } from '../ui/dialog'
import { el } from '../ui/dom'
import { list, pretty, when } from '../ui/format'
import { scrollMessage } from './messages'
import { act, div, item, show } from './parts'
import { store } from './store'
import { work } from './sync'
import { goto, topicName } from './topics'

function commitmentLabel(c) {
  if (!['waiting', 'due'].includes(c.state)) return pretty(c.state)
  const who = c.waitingOn === 'other' ? 'Waiting for a reply' : c.waitingOn === 'owner' ? 'Your commitment' : 'Tracking'
  return [who, c.state === 'due' ? 'Follow up' : c.checkOnly ? 'Check in' : 'Due', when(c.dueAt)].join(' · ')
}
/** The time, the sources and the next step of something being waited for. */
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
        if (confirm('Keep this one and stop the other reminder? You can undo this.')) return connect('merge',row.id,row.rev)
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
