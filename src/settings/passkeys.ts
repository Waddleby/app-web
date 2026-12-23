import { call, passkey, supportsPasskeys } from '../api/access'
import { notice } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'
import { icon } from '../ui/icons'

const day = (date: string) => new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

/** Lists the saved passkeys in `parent`. The returned button adds one and stays hidden where that can't work. */
export function passkeys(parent: Element) {
  const list = el('div', 'devices-list')
  parent.append(list)
  const add = button('Add passkey', async () => {
    add.disabled = true
    try {
      await passkey(true)
      notice('Passkey added')
      await update()
    } catch (e) {
      const name = e instanceof DOMException ? e.name : ''
      // The browser reports closing its window and running out of time the same way.
      if (name === 'NotAllowedError') notice('No passkey was added.')
      else if (name === 'InvalidStateError') notice('You already have a passkey there. Remove it first to replace it.')
      else notice(reason(e))
    } finally {
      add.disabled = false
    }
  }, 'primary')
  add.hidden = true
  async function update() {
    try {
      const [saved, info] = await Promise.all([call('/passkeys'), call('/login')])
      add.hidden = !info.passkey || !supportsPasskeys()
      list.replaceChildren()
      if (!saved.length) list.append(el('p', '', 'No passkeys yet.'))
      for (const entry of saved) {
        const line = el('div', 'device-line'), label = el('div', 'grow', entry.name)
        const when = entry.added ? 'Added ' + day(entry.added) : ''
        if (when) label.append(el('small', '', when))
        const remove = button('Remove', async () => {
          if (!confirm(`Remove “${entry.name}”? You can’t sign in with it anymore. Your password still works.`)) return
          remove.disabled = true
          try {
            await call('/passkey/revoke', 'POST', { id: entry.id })
            notice('Passkey removed')
            await update()
          } catch (e) {
            remove.disabled = false
            notice(reason(e))
          }
        }, 'danger')
        remove.setAttribute('aria-label', ['Remove', entry.name, when.toLowerCase()].filter(Boolean).join(' '))
        line.append(icon('key'), label, remove)
        list.append(line)
      }
      if (add.hidden)
        list.append(el('p', '', 'To add a passkey, open Waddleby at its HTTPS address in a browser that supports them.'))
    } catch (e) {
      list.replaceChildren(el('p', 'error', reason(e)), button('Try again', update))
    }
  }
  void update()
  return add
}
