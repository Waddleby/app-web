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
/** Edits the rule of one area. Without an area it adds a rule. */
export function editTiming(area, rule = { mode: 'personal' }) {
  if (area) modal('Notification timing', pretty(area))
  else modal('Add a rule', 'Choose when updates about one part of your life reach you.')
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
      work: 'Only critical alerts can interrupt outside work hours.',
      work_briefs:
        'Group routine updates at work start and lunch. Important updates can interrupt, subject to quiet hours.',
      personal:
        'During work hours, hold routine updates until work ends. Important updates can interrupt.',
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
    const attention = { mode: d.mode, area: area || areaKey(title.value), digest: d.digest?.trim() || undefined }
    if (removing) Object.assign(attention, { mode: 'anytime', digest: undefined })
    removing = false
    if (!/^[\p{L}\p{Nd}_ -]{1,48}$/u.test(attention.area)) throw Error('Use letters, numbers, spaces or hyphens for the area.')
    if (!area && (areas[attention.area]?.mode ?? 'anytime') !== 'anytime')
      throw Error('This area already has a rule. Close this and choose Edit beside it.')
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
    notice(command.attention.mode === 'anytime' ? 'Rule removed. These updates now follow your usual preferences.' : 'Settings saved'))
}
export function editHours() {
  const hours = app.state.attention
  modal(
    'Work hours',
    'Work and personal notification rules use this schedule in ' +
      app.state.timezone +
      '. Briefs that follow your day will move with these hours. A fixed time you chose separately stays put.',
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
          ' days of timed events. Meetings may cover only part of your working day.',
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
      throw Error('Choose at least one day and an end time later than the start.')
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
    'See what your brief would include right now. The preview goes to Main Chat without a push notification. It won’t move the next delivery or mark any alerts as read.',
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
      'Open a suggestion in the Apple app to review a draft request. Pip won’t send it for you.',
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
