import { appearance, personality } from './assistant'
import { edit } from './connector'
import { codesLabel, editCodes } from './codes'
import { editResearch, researchLabel } from './research'
import { editHours, editTiming, hoursLabel, morning, timingModes } from './day'
import { actions } from './form'
import { journeys } from './journeys'
import { linksPage } from './links'
import { canLeave } from './navigation'
import { editQuiet, paceSection, quietLabel } from './pace'
import { openPairing } from './pair-device'
import { passkeys } from './passkeys'
import { deviceList, passwordEditor, profileForm } from './preferences'
import { row } from './rows'
import { app } from './state'
import { chatGPT } from '../setup/wizard'
import { refresh } from '../start'
import { dialog, editor, field, modal, notice, problem } from '../ui/dialog'
import { $, avatar, button, el } from '../ui/dom'
import { pretty } from '../ui/format'
import { icon } from '../ui/icons'

export function display(key) {
  const list = $('#list')
  list.replaceChildren()
  const profile = $('#profile')
  profile.replaceChildren()
  const ui = { el, button, notice, glyph: icon, canLeave, row, refresh, modal, editor, field, dialog, problem }
  if (key === 'account') {
    profileForm(profile, false, app.state.identity, ui)
    section('ChatGPT', [
      row(
        '',
        'Connection',
        'Check sign-in or reconnect this server',
        () => {
          modal('ChatGPT', 'Your sign-in stays on this installation.')
          chatGPT(editor, { el, button }, () => {})
          editor.append(button('Close', () => dialog.close(), 'secondary'))
        },
        '›',
      ),
    ])
  }
  if (key === 'assistant') {
    const top = el('div', 'identity'),
      heading = el('div', 'grow')
    heading.append(
      el('strong', '', app.state.identity.name),
      el('small', '', app.state.identity.color + ' · Your assistant'),
    )
    top.append(
      avatar(app.state.identity.color),
      heading,
      button(
        'Edit',
        () => {
          if (canLeave()) appearance()
        },
        'secondary',
      ),
    )
    profile.append(top)
    profileForm(profile, true, app.state.identity, ui)
  }
  function section(title, rows, link) {
    if (!rows.length) return
    const line = el('div', 'section-title')
    line.append(el('h2', '', title))
    if (link) line.append(link)
    list.append(line, ...rows)
  }
  if (key === 'devices') {
    const pair = button(
      'Pair device',
      () => {
        dialog.addEventListener(
          'close',
          () => {
            if (list.contains(devices)) {
              devices.replaceChildren()
              deviceList(devices, ui)
            }
          },
          { once: true },
        )
        openPairing()
      },
      'primary',
    )
    pair.id = 'pair'
    const devices = el('div')
    section('Paired devices', [devices], pair)
    deviceList(devices, ui)
    list.append(
      el('small', '', 'A removed device must be paired again.'),
    )
  }
  if (key === 'security') {
    section('Password', [
      row('', 'Change password', 'Use at least 8 characters', () => passwordEditor(ui), '›'),
    ])
    const saved = el('div')
    section('Passkeys', [saved], passkeys(saved))
    list.append(
      el('small', '', 'Your password keeps working. A passkey you remove here stays in your password manager.'),
    )
  }
  if(key==='journeys') journeys(list,{el,button,field,notice,edit})
  if (key === 'links') linksPage(list)
  if (key === 'day') {
    paceSection(list)
    const daily = []
    daily.push(
      row(
        '',
        'Morning brief',
        app.state.morning
          ? app.state.morning.nextAt
            ? app.state.morning.title + ' · ' + app.state.morning.at + ' · ' + app.state.timezone
            : 'Paused'
          : 'Meetings, decisions and follow-ups',
        morning,
        'Preview',
      ),
    )
    daily.push(
      row(
        '',
        'Work hours',
        app.state.attention.adaptive && !app.state.attention.hoursSet
          ? 'Learning · ' + hoursLabel(app.state.attention)
          : app.state.attention.hoursSet
            ? hoursLabel(app.state.attention) + ' · ' + app.state.timezone
            : app.state.pattern
              ? 'Review a suggestion from your calendar'
              : 'Set your working days and times',
        editHours,
      ),
    )
    if (app.state.attention.quietStart) daily.push(row('', 'Quiet hours', quietLabel(), editQuiet))
    section('Your hours', daily)
    if (app.state.attention.loginCodes) section('Privacy', [row('', 'Login codes', codesLabel(), editCodes)])
    // Missing on a server that does not offer the choice yet.
    if (app.state.attention.researchTeam !== undefined) section('Research', [row('', 'Web research', researchLabel(), editResearch)])
    const rules = Object.entries(app.state.attention.areas || {}).filter(
      ([, r]) => r.mode !== 'anytime' && timingModes[r.mode],
    )
    section(
      'Notification rules',
      rules.length
        ? rules.map(([area, r]) =>
            row(
              '',
              pretty(area),
              [timingModes[r.mode], r.digest].filter(Boolean).join(' · '),
              () => editTiming(area, r),
              'Edit',
            ),
          )
        : [el('small', '', 'No rules yet')],
      button('Add rule', () => editTiming(), 'secondary'),
    )
    if (rules.length && !app.state.attention.hoursSet)
      list.append(el('small', '', 'Set your work hours so these rules can apply.'))
    const adjustments = (app.state.attention.learned || []).map((a) =>
      row(
        '',
        { hours: 'Working hours', meeting: 'Meeting preparation', priority: 'Priority contact' }[a.kind],
        a.text,
        () => {
          modal('Undo this change?', a.text)
          editor.append(el('p', '', 'I’ll go back to what you had before.'))
          const command = {
            action: 'undo_adaptation',
            chatId: app.state.chatId,
            mode: 'codex',
            target: a.id,
            commandId: crypto.randomUUID(),
          }
          actions(editor, 'Undo', () => ({ command }), null, 'Previous preference restored')
        },
        'Undo',
      ),
    )
    section('What I learned', adjustments)
  }
  if (key === 'assistant') {
    const notes = app.state.notes.map((n) => {
      const entry = row('', n.category === 'identity' ? 'Role' : 'How to respond', n.body, () => {
        if (canLeave()) personality(n)
      })
      entry.dataset.note = n.id
      return entry
    })
    if (!notes.length)
      notes.push(
        button(
          '＋ Add instructions',
          () => {
            if (canLeave()) personality()
          },
          'secondary',
        ),
      )
    section(
      'Saved instructions',
      notes,
      app.state.notes.length
        ? button('＋ Add instructions', () => {
            if (canLeave()) personality()
          })
        : null,
    )
  }
}
