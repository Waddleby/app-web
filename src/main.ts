import { canLeave, route } from './settings/navigation'
import { app } from './settings/state'
import { login } from './sign-in'
import { refresh } from './start'
import { dialog, notice } from './ui/dialog'
import { $, el, reason } from './ui/dom'
import { client, staysInCall } from './workspace/index'
import { finishCall } from './workspace/voice'

$('#refresh').onclick = () =>
  canLeave() &&
  Promise.all([refresh(), client.reload()])
    .then(() => notice('Up to date'))
    .catch((e) => notice(reason(e)))
window.addEventListener('hashchange', () => {
  if (staysInCall()) return
  if (dialog.open) dialog.close()
  if (app.state?.identity.rev && ['#settings', '#plugins'].includes(location.hash)) {
    refresh().catch((e) => notice(reason(e)))
  } else route()
})
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.replace('/')
})
const result = new URL(location.href).searchParams.get('linked')
if (result) {
  history.replaceState(null, '', '/')
  $('#unlock').replaceChildren(
    el('h1', '', result === 'linked' ? 'Account linked' : 'Account not linked'),
    el(
      'p',
      '',
      result === 'linked'
        ? 'Close this tab and refresh your settings.'
        : result === 'cancelled'
          ? 'You cancelled sign-in. No settings changed.'
          : result === 'access'
            ? 'That sign-in could do more than read, so it was ended. Go back to settings, try again and choose Read only.'
          : 'Go back to settings, check the OAuth client and try again.',
    ),
  )
} else login(refresh, () => refresh().then(() => client.open(app.state)), finishCall)
