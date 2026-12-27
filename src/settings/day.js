import { actions } from './form'
import { app } from './state'
import { editor, field, modal, notice } from '../ui/dialog'
import { button, el } from '../ui/dom'
import { pretty } from '../ui/format'

const weekdays = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }
export function hoursLabel(h) {
  return h.days.map((d) => weekdays[d]).join(', ') + ' · ' + h.start + '–' + h.end
}
export const timingModes = {
  work: 'During work hours',
  work_briefs: 'Morning and lunch briefs',
  personal: 'After work',
  anytime: 'No timing rule',
}
// Pip and the Apple app know open source by this key.
const areaKey = (name) => {
  const words = name.trim().toLowerCase().replace(/\s+/g, ' ')
  const known = Object.keys(app.state.attention.areas || {}).find((key) => key.replaceAll('_', ' ') === words)
  return known || (words === 'open source' ? 'open_source' : words)
}
/** Turns a typed name into the key of an area. */
export function newArea(name) {
  const area = areaKey(name)
  if (!/^[\p{L}\p{Nd}_ -]{1,48}$/u.test(area)) throw Error('Use letters, numbers, spaces or hyphens for the area.')
  return area
}
/** Edits the rule of one area. Without an area it adds a rule. */
export function editTiming(area, rule = { mode: 'personal' }) {
  if (area) modal('Notification timing', pretty(area))
  else modal('Add a rule', 'Choose when these updates reach you.')
  const areas = app.state.attention.areas || {}
  let title
  if (!area) {
    title = field(editor, 'Area', 'area', '', 'text', 'Volunteering', true)
    title.maxLength = 48
    const unused = el('datalist')
    unused.id = 'unused-areas'
    unused.append(...Object.keys(areas).filter((key) => areas[key].mode === 'anytime').map((key) => new Option('', pretty(key))))
    title.setAttribute('list', unused.id)
    editor.append(unused)
  }
  const mode = el('select')
  mode.name = 'mode'
  for (const [key, label] of Object.entries(timingModes)) if (key !== 'anytime') mode.append(new Option(label, key))
  mode.value = rule.mode
  const label = el('label', '', 'Delivery')
  label.append(mode)
  editor.append(label)
  field(editor, 'Brief name (optional)', 'digest', rule.digest || '')
  const help = el('p')
  editor.append(help)
  mode.onchange = () => {
    help.textContent = {
      work: 'Routine updates wait for work hours. Important ones come right away.',
      work_briefs:
        'Routine updates come when work starts and at lunch. Important ones come right away.',
      personal:
        'Routine updates wait until after work. Important ones come right away.',
    }[mode.value]
  }
  mode.onchange()
  // A plain button, so that Enter in a field always saves.
  let removing = false
  const remove = area && button('Remove rule', () => {
    removing = true
    editor.requestSubmit()
  }, 'danger')
  actions(editor, area ? 'Save' : 'Add rule', (d) => {
    const attention = { mode: d.mode, area: area || newArea(title.value), digest: d.digest?.trim() || undefined }
    if (removing) Object.assign(attention, { mode: 'anytime', digest: undefined })
    removing = false
    if (!area && (areas[attention.area]?.mode ?? 'anytime') !== 'anytime')
      throw Error('This area already has a rule. Edit that one.')
    return {
      command: {
        action: 'set_attention',
        chatId: app.state.chatId,
        mode: 'codex',
        rev: app.state.attention.rev,
        commandId: crypto.randomUUID(),
        attention,
      },
    }
  }, remove, '', ({ command }) =>
    notice(command.attention.mode === 'anytime' ? 'Rule removed' : 'Settings saved'))
}
export function editHours() {
  const hours = app.state.attention
  modal(
    'Work hours',
    'Your notification rules use these hours. Time zone: ' +
      app.state.timezone +
      '. Briefs move with them unless you set a fixed time.',
  )
  const box = el('div', 'work-days')
  const options = Object.entries(weekdays).map(([day, name]) => {
    const input = el('input')
    Object.assign(input, {
      name: 'day-' + day,
      type: 'checkbox',
      value: day,
      checked: (hours.hoursSet || hours.adaptive
        ? hours.days
        : ['mon', 'tue', 'wed', 'thu', 'fri']
      ).includes(day),
    })
    const tile = el('label', '', name)
    tile.prepend(input)
    box.append(tile)
    return input
  })
  editor.append(box)
  const clock = el('div', 'time-range')
  const start = field(
    clock,
    'Start',
    'start',
    hours.hoursSet || hours.adaptive ? hours.start : '09:00',
    'time',
    '',
    true,
  )
  const end = field(
    clock,
    'End',
    'end',
    hours.hoursSet || hours.adaptive ? hours.end : '17:00',
    'time',
    '',
    true,
  )
  editor.append(clock)
  const pattern = app.state.pattern
  if (pattern && !hours.hoursSet) {
    const help = el('div', 'account-info')
    help.append(
      el('strong', '', 'From your work calendar'),
      el(
        'small',
        '',
        hoursLabel(pattern) +
          ' · Based on ' +
          pattern.samples +
          ' days in your calendar. Your real hours may be longer.',
      ),
    )
    help.append(
      button(
        'Use these times',
        () => {
          start.value = pattern.start
          end.value = pattern.end
          options.forEach((input) => (input.checked = pattern.days.includes(input.value)))
        },
        'secondary',
      ),
    )
    editor.append(help)
  }
  actions(editor, 'Save hours', (d) => {
    const days = options.filter((e) => e.checked).map((e) => e.value)
    if (!days.length || d.start >= d.end)
      throw Error('Choose a day, and an end after the start.')
    return {
      command: {
        action: 'set_attention',
        chatId: app.state.chatId,
        mode: 'codex',
        commandId: crypto.randomUUID(),
        rev: hours.rev,
        attention: { mode: 'hours', days, start: d.start, end: d.end },
      },
    }
  })
}
export function morning() {
  const slot = app.state.morning
  modal(
    'Morning brief',
    'Sends a preview to Main Chat, without a notification. Your next brief comes as planned.',
  )
  if (slot)
    editor.append(
      el(
        'p',
        '',
        slot.title +
          ' · ' +
          (slot.nextAt
            ? new Date(slot.nextAt).toLocaleString(undefined, { timeZone: app.state.timezone }) +
              ' · ' +
              app.state.timezone
            : 'Paused'),
      ),
    )
  editor.append(
    el(
      'small',
      '',
      'Nothing in a brief is sent by itself.',
    ),
  )
  const command = {
    action: 'preview_morning',
    chatId: app.state.chatId,
    mode: 'codex',
    commandId: crypto.randomUUID(),
  }
  actions(editor, 'Preview in Main Chat', () => ({ command }), null, 'Preview sent to Main Chat')
}
