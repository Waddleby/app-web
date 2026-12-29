import { call } from '../api/access'
import { app } from './state'
import { refresh } from '../start'
import { dialog, editor, modal, notice, problem } from '../ui/dialog'
import { button, el } from '../ui/dom'

export function request(body) {
  return call('', body ? 'POST' : 'GET', body)
}
export function actions(form, label, callback, extra, success = 'Settings saved', after = null) {
  const area = el('div', 'actions')
  if (extra) area.append(extra)
  if (form === editor) area.append(button('Cancel', () => dialog.close()))
  const save = el('button', 'primary', label)
  area.append(save)
  form.append(area)
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (app.pending) return
    app.pending = true
    save.disabled = true
    const data = Object.fromEntries(new FormData(form))
    const controls = [...form.elements].filter((x) => !x.disabled)
    controls.forEach((x) => (x.disabled = true))
    try {
      const change = callback(data, event.submitter)
      const value = await request(change)
      if (value?.url) {
        const name = app.state.groups?.[change.service]?.form.name
        modal(
          name ? 'Connect ' + name : 'Connect account',
          'Choose the account, then come back here.',
        )
        const link = el('a', 'primary', name ? 'Sign in with ' + name + ' ↗' : 'Open sign-in ↗')
        Object.assign(link, { href: value.url, target: '_blank', rel: 'noopener noreferrer' })
        editor.append(
          link,
          button(
            'Refresh connections',
            async () => {
              dialog.close()
              await refresh()
            },
            'secondary',
          ),
        )
        return
      }
      let feedback = success
      try {
        await refresh()
      } catch {
        feedback = 'Saved. Refresh to see the latest settings.'
      }
      if (form === editor) dialog.close()
      if (after) await after(change, value)
      else notice(feedback)
    } catch (error) {
      problem(form, error.message)
    } finally {
      app.pending = false
      controls.forEach((x) => (x.disabled = false))
      save.disabled = false
    }
  }
}
export const forgetsChat =
  'Pip also stops using all earlier messages, documents and meeting notes, in all topics. You still see them. Tasks, reminders, promises, project details, workflows, watches and ordered research stay. Open questions and browser sessions end. Unconfirmed suggestions go too.'
export const keepsWording =
  'Earlier messages may still contain the old wording. To hide them from Pip, remove the text instead.'
export function confirmRemoval(title, body, effect = 'Your history stays.') {
  modal(title, effect)
  actions(editor, 'Confirm removal', () => body)
}
