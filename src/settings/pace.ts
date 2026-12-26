// How much Pip does without being asked, and when it stays quiet.
import type { DoInitiative } from '../api/contract'
import { actions } from './form'
import { app } from './state'
import { editor, field, modal, notice } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'
import { uuid } from '../ui/format'
import { store } from '../workspace/store'
import { work } from '../workspace/sync'

type Pace = DoInitiative['title']
// The Apple app uses the same names and words.
const paces: [Pace, string, string][] = [
  ['Quiet', 'Quiet', 'Answers when you ask. Reminders and app alerts still arrive, everything else stops.'],
  ['Balanced', 'Balanced', 'Writes briefs, does research and checks projects every six hours.'],
  ['Proactive', 'Proactive', 'Checks projects every hour, looks further and follows up on decisions.'],
]

export function paceSection(box: Element) {
  const group = el('div')
  group.id = 'pace'
  box.append(group)
  drawPace()
}

/** The level is part of the workspace. activity.js draws it again after every change. */
export function drawPace() {
  const box = document.querySelector('#pace')
  if (!box) return
  box.replaceChildren()
  const { ws } = store
  if (!ws) return void box.append(el('p', '', 'Loading…'))
  const name = app.state.identity.name
  const group = el('fieldset', 'pace')
  group.append(el('legend', '', `What ${name} does by itself`))
  // While paused the server reports the lowest level, not the saved one.
  if (ws.paused) return void box.append(group, el('small', '', 'Paused. Resume background work to change this.'))
  for (const [value, title, detail] of paces) {
    const option = el('label'), input = el('input'), words = el('span', '', title)
    Object.assign(input, { type: 'radio', name: 'pace', value, checked: ws.initiative === value })
    words.append(el('small', '', detail))
    option.append(input, words)
    group.append(option)
    input.onchange = async () => {
      group.disabled = true
      try {
        await work('initiative', { title: value })
        notice('Settings saved')
      } catch (error) {
        notice(reason(error))
        drawPace()
      }
    }
  }
  box.append(group, el('small', '', 'Research uses web search. Changes in your accounts always need your approval.'))
}

export function quietLabel() {
  const { quietStart: start, quietEnd: end } = app.state.attention
  return start === end ? 'Off' : `${start}–${end} · ${app.state.timezone}`
}

export function editQuiet() {
  const { quietStart, quietEnd, rev } = app.state.attention
  const off = quietStart === quietEnd
  modal('Quiet hours', 'Routine updates wait for your next brief. Urgent alerts still come through.')
  const clock = el('div', 'time-range')
  const start = field(clock, 'From', 'start', off ? '22:00' : quietStart, 'time', '', true)
  const end = field(clock, 'To', 'end', off ? '07:00' : quietEnd, 'time', '', true)
  editor.append(clock)
  let none = false
  const remove = !off && button('Turn off', () => {
    none = true
    editor.requestSubmit()
  }, 'danger')
  actions(editor, 'Save', () => {
    const attention = none ? { mode: 'quiet', start: '00:00', end: '00:00' } : { mode: 'quiet', start: start.value, end: end.value }
    if (!none && start.value === end.value) throw Error('Choose two different times.')
    none = false
    return { command: { action: 'set_attention', chatId: app.state.chatId, mode: 'codex', commandId: uuid(), rev, attention } }
  }, remove || undefined)
}
