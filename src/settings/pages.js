import { call, passkey, supportsPasskeys } from '../api/access'
import { appearance, personality } from './assistant'
import { edit } from './connector'
import { editHours, editTiming, hoursLabel, morning, timingModes } from './day'
import { actions } from './form'
import { journeys } from './journeys'
import { canLeave } from './navigation'
import { openPairing } from './pair-device'
import { deviceList, passwordEditor, profileForm } from './preferences'
import { row } from './rows'
import { app } from './state'
import { chatGPT } from '../setup/wizard'
import { refresh } from '../start'
import { dialog, editor, field, modal, notice, problem } from '../ui/dialog'
import { $, avatar, button, el } from '../ui/dom'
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
      el('small', '', 'Removing a device ends its access to this server. To reconnect, pair it again.'),
    )
  }
  if (key === 'security') {
    section('Password', [
      row('', 'Change password', 'Use at least 8 characters', () => passwordEditor(ui), '›'),
    ])
    const manage = async () => {
      modal('Passkeys', 'Your password will keep working on other devices.')
      const info = await call('/login')
      if (!supportsPasskeys() || !info.passkey)
        editor.append(
          el('p', '', 'Open the configured HTTPS hostname in a browser with passkey support.'),
        )
      else {
        editor.append(
          button(
            'Add a passkey',
            async (event) => {
              const save = event.currentTarget
              save.disabled = true
              try {
                await passkey(true)
                dialog.close()
                notice('Passkey added')
              } catch (e) {
                problem(editor, e.message)
              } finally {
                save.disabled = false
              }
            },
            'primary',
          ),
        )
        if (info.passkey === 'registered')
          editor.append(
            button(
              'Remove all passkeys',
              async () => {
                if (!confirm('Remove all passkeys? Your password will still work.')) return
                try {
                  await call('/passkey/remove', 'POST', {})
                  dialog.close()
                  notice('Passkeys removed')
                } catch (e) {
                  problem(editor, e.message)
                }
              },
              'danger',
            ),
          )
      }
      editor.append(button('Close', () => dialog.close()))
    }
    section('Sign-in', [
      row(
        '',
        'Passkeys',
        'Use your device to sign in',
        () => manage().catch((e) => problem(editor, e.message)),
        '›',
      ),
    ])
  }
  if(key==='journeys') journeys(list,{el,button,field,notice,edit})
  if (key === 'day') {
    const daily = []
    daily.push(
      row(
        '',
        'Morning brief',
        app.state.morning
          ? app.state.morning.nextAt
            ? app.state.morning.title + ' · ' + app.state.morning.at + ' · ' + app.state.timezone
            : 'Paused'
          : 'Preview today’s meetings, decisions and follow-ups',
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
    list.append(...daily)
    const rules = Object.entries(app.state.attention.areas || {}).filter(
      ([, r]) => r.mode !== 'anytime' && timingModes[r.mode],
    )
    section(
      'Notification rules',
      rules.map(([area, r]) =>
        row(
          '',
          area[0].toUpperCase() + area.slice(1),
          [timingModes[r.mode], r.digest].filter(Boolean).join(' · '),
          () => editTiming(area, r),
          'Edit',
        ),
      ),
    )
    if (rules.length && !app.state.attention.hoursSet)
      list.append(el('small', '', 'Confirm your work hours above to set the timing for these rules.'))
    const adjustments = (app.state.attention.learned || []).map((a) =>
      row(
        '',
        { hours: 'Working hours', meeting: 'Meeting preparation', priority: 'Priority contact' }[a.kind],
        a.text,
        () => {
          modal('Undo this change?', a.text)
          editor.append(el('p', '', 'I’ll keep your previous preference until you tell me otherwise.'))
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
