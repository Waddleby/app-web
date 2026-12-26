// A login code sent straight to the owner. It is only ever in memory and leaves with its time.
import type { Message } from '../api/contract'
import { notice } from '../ui/dialog'
import { button, el } from '../ui/dom'

export function codeCard({ code, expiresAt }: NonNullable<Message['loginCode']>) {
  const card = el('section', 'card login-code'), left = Date.parse(expiresAt) - Date.now()
  if (!(left > 0)) return null
  card.setAttribute('aria-label', 'Login code')
  const time = new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  card.append(el('strong', '', code), button('Copy', async () => {
    try {
      await navigator.clipboard.writeText(code)
      notice('Code copied')
    } catch { notice('Select the code to copy it.') }
  }, 'secondary'), el('small', '', 'Disappears at ' + time))
  setTimeout(() => card.remove(), left)
  return card
}
