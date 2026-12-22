import { dialog, editor } from '../ui/dialog'
import { el } from '../ui/dom'
import { pretty, when } from '../ui/format'
import { act, div, item, show, words } from './parts'
import { work } from './sync'
import { topicName } from './topics'

export function scheduleView(s) {
  show(s.detail, pretty(s.outcome || s.kind) + ' · ' + when(s.dueAt || s.when))
  if (s.outcome === 'failed') {
    const reasons = {
      busy: 'No model capacity was available.', overloaded: 'No model capacity was available.',
      timeout: 'The model timed out.', interrupted: 'The run was interrupted.',
      permissions: 'Check scheduled read permissions in Connectors.',
      commit_failed: 'The result couldn’t be saved.',
    }
    editor.append(el('p', '', reasons[s.failure] || 'The model didn’t return a usable result.'))
    if (s.totalParts) editor.append(el('p', '', (s.completedParts || 0) + ' of ' + s.totalParts + ' checks saved'))
    if (s.retries) editor.append(el('p', '', 'Automatic retries · ' + s.retries))
    if (s.retryRev) editor.append(act('Retry research', async () => {
      if (!confirm('Retry this research? This can use model quota.')) return
      await work('retry_research', {target:s.id, rev:s.retryRev})
      dialog.close()
    }, 'primary'))
  }
  if (s.findings) editor.append(words(div('reading'), s.findings))
  for (const [label, rows] of [
    ['Searches', s.searchQueries],
    ['Sources', s.sourceLinks],
    ['Sites visited', s.visitedSites],
  ]) {
    if (rows?.length) {
      editor.append(el('h3', '', label))
      for (const line of rows) editor.append(words(div(''), line))
    }
  }
  if (s.rev)
    editor.append(
      act(
        'Cancel schedule',
        async () => {
          if (confirm('Stop future checks for this schedule?')) {
            await work('cancel_schedule', { target: s.id, rev: s.rev })
            dialog.close()
          }
        },
        'danger',
      ),
    )
}
export function reviewRoutine(idea) {
  show('Suggested routine', topicName(idea.topicId) + ' · ' + idea.examples.length + ' similar requests')
  const sources = el('details', 'source-edit')
  sources.append(el('summary', '', 'Why this routine?'))
  for (const example of idea.examples) item(sources, example.request, when(example.at))
  editor.append(sources)
  const task = el('textarea'), cadence = el('select'), date = el('input')
  task.value = idea.detail
  task.maxLength = 240
  task.required = true
  for (const option of ['daily', 'weekly']) cadence.append(new Option(pretty(option), option))
  cadence.value = idea.cadence
  date.type = 'datetime-local'
  date.required = true
  const last = new Date(idea.examples.at(-1).at)
  const first = new Date()
  first.setDate(first.getDate() + (idea.cadence === 'weekly' ? (last.getDay() - first.getDay() + 7) % 7 || 7 : 1))
  first.setHours(last.getHours(), last.getMinutes(), 0, 0)
  date.value = new Date(first - first.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  for (const [label, control] of [['Task', task], ['Repeat', cadence], ['First run', date]]) {
    const field = el('label', 'routine-input', label)
    field.append(control)
    editor.append(field)
  }
  const save = async (status, fields = {}) => {
    await work('routine_idea', { target: idea.id, rev: idea.rev, status, ...fields })
    dialog.close()
  }
  const actions = div('actions')
  actions.append(act('Dismiss', () => save('dismiss')), act('Schedule', async () => {
    if (!editor.reportValidity()) return
    const at = new Date(date.value)
    if (!task.value.trim() || !(at > new Date())) throw Error('Enter a task and a future start time.')
    await save(cadence.value, { answer: task.value.trim(), at: at.toISOString() })
  }, 'primary'))
  editor.append(el('small', '', 'Uses existing permissions. You can cancel it in Scheduled.'), actions)
}
