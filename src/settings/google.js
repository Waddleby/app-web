import { request } from './form'
import { serviceIcon } from './rows'
import { tools } from './services'
import { app } from './state'
import { refresh } from '../start'
import { check, dialog, editor, modal, notice, problem } from '../ui/dialog'
import { button, el } from '../ui/dom'

// Only the current server-issued account and its existing form can be used.
export function grantGoogle(account) {
  const service = account.service
  const group = app.state.groups[service]
  const entry = group?.entries.find((e) => e.id + '.' + service === account.id)
  if (!entry || group.form.authorization !== 'oauth') {
    notice('This account changed. Refresh settings to continue.')
    return
  }
  const product = tools.title(service)
  const title = product + ' · ' + entry.name
  modal(title, 'Choose the extra access you want to request from Google.')
  editor.firstChild.prepend(serviceIcon(service))
  editor.classList.add('google-grant')
  const choices = []
  for (const field of group.form.fields) {
    if (field.type !== 'toggle' || entry[field.key]) continue
    const option = check(editor, field.label, field.key, false)
    choices.push(option)
  }
  const refreshBase =
    account.accessIssue === 'sign_in' ||
    account.tools.some((t) => t.locked?.startsWith('Sign in again') || t.locked === 'Reconnect account')
  if (refreshBase)
    editor.append(el('small', '', 'Signing in again also updates access to the read-only tools.'))
  editor.append(
    el(
      'small',
      '',
      'Sign in with the same Google account. After you reconnect, review tool permissions and automatic checks again. New tools start blocked.',
    ),
  )
  const footer = el('div', 'actions')
  const back = button('Back', () => tools.show(account))
  const proceed = button(
    'Continue to Google ↗',
    async () => {
      if (app.pending) return
      app.pending = true
      const fields = { ...entry }
      for (const option of choices) fields[option.name] = option.checked
      let tab
      editor.inert = true
      try {
        tab = window.open('about:blank', '_blank')
        if (tab) tab.opener = null
        const { url } = await request({
          service,
          rev: group.rev,
          formRev: group.formRev,
          entry: fields,
          reauthorize: true,
        })
        if (!url || new URL(url).origin !== 'https://accounts.google.com')
          throw Error('Google sign-in is unavailable.')
        modal(title, 'Finish signing in with Google, then refresh to review your tools.')
        const link = el('a', 'secondary', 'Open Google sign-in ↗')
        Object.assign(link, { href: url, target: '_blank', rel: 'noopener noreferrer' })
        if (tab && !tab.closed) tab.location.replace(url)
        else editor.append(link)
        const done = button(
          'Refresh permissions',
          async () => {
            done.disabled = true
            try {
              await refresh()
              const current = tools.accounts().find((a) => a.id === account.id)
              if (!current) {
                dialog.close()
                notice('This account is no longer linked.')
                return
              }
              if (app.state.groups[service].rev === group.rev || current.rev === account.rev) {
                problem(editor, 'No new Google access yet. Finish sign-in or go back to permissions.')
                return
              }
              tools.show(current, !current.tools.length)
            } catch (error) {
              problem(editor, error.message)
            } finally {
              done.disabled = false
            }
          },
          'primary',
        )
        footer.replaceChildren(
          button('Close', () => dialog.close()),
          done,
        )
        editor.append(footer)
      } catch (error) {
        if (tab && !tab.closed) tab.close()
        problem(editor, error.message)
      } finally {
        editor.inert = false
        app.pending = false
      }
    },
    'primary',
  )
  const update = () => {
    proceed.disabled = !refreshBase && !choices.some((x) => x.checked)
  }
  editor.onchange = update
  update()
  footer.append(back, proceed)
  editor.append(footer)
}
