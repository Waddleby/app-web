import { call, ownerSession, passkey, signIn, supportsPasskeys } from './api/access'
import { egg } from './setup/hatch'
import { dialog, editor, problem } from './ui/dialog'
import { $, button, el, reason } from './ui/dom'

type Fields = Record<'bootstrap' | 'password' | 'repeat', HTMLInputElement>
export async function login(refresh: () => Promise<unknown>) {
  const form = $<HTMLFormElement & Fields>('#login')
  try {
    const { create, hatched, passkey: status } = await call('/login')
    const art = $('#unlock .welcome-art')
    if (hatched) {
      $('body > header').hidden = false
      art.innerHTML = '<img src="/pip.svg" width="94" height="94" alt="" />'
    } else {
      egg(art, 0, 9, false)
    }
    $('#bootstrap').hidden = !create
    form.bootstrap.required = create
    form.bootstrap.disabled = !create
    $('#again').hidden = !create
    form.repeat.required = create
    form.repeat.disabled = !create
    form.password.autocomplete = create ? 'new-password' : 'current-password'
    $('#unlock h1').textContent = hatched ? 'Welcome back' : 'Welcome to Waddleby'
    $('#unlock p').textContent = create
      ? 'Use the one-time password in the server console to create your own password.'
      : hatched ? 'Enter your password to open your workspace.' : 'Sign in to set up your assistant.'
    $('#login button').textContent = create ? 'Create password' : 'Sign in'
    form.hidden = false
    // Never extend a session for socket heartbeats or AI updates.
    let lastActivity = Date.now()
    const renew = () => {
      if (!ownerSession() || Date.now() - lastActivity < 120000) return
      lastActivity = Date.now()
      call('/devices').catch(() => {})
    }
    for (const event of ['keydown', 'pointerdown']) document.addEventListener(event, renew)
    if (!create && status === 'registered' && supportsPasskeys()) {
      const use = button('Sign in with a passkey', async () => {
        use.disabled = true
        try {
          await passkey(false)
          await refresh()
        } catch (e) {
          problem(form, reason(e))
        } finally {
          use.disabled = false
        }
      }, 'secondary')
      form.append(use)
    }
    form.onsubmit = async (event) => {
      event.preventDefault()
      if (!isSecureContext) {
        problem(form, 'Open settings over HTTPS or localhost.')
        return
      }
      if (create && form.password.value !== form.repeat.value) {
        problem(form, 'Passwords don’t match.')
        return
      }
      const save = $<HTMLButtonElement>('#login button')
      save.disabled = true
      try {
        await signIn(form.password.value, create ? form.bootstrap.value.trim() : '')
        form.reset()
        await refresh()
        if (create && status && supportsPasskeys()) {
          const h = el('h2', '', 'Add a passkey?'),
            note = el('p', '', 'Use your device to sign in next time. Your password will still work.'),
            skip = button('Later', () => dialog.close())
          const add = button('Add passkey', async () => {
            add.disabled = true
            try {
              await passkey(true)
              dialog.close()
            } catch (e) {
              problem(editor, reason(e))
            } finally {
              add.disabled = false
            }
          }, 'primary')
          editor.replaceChildren(h, note, add, skip)
          dialog.showModal()
        }
      } catch (error) {
        if (ownerSession()) location.replace('/')
        else problem(form, reason(error))
      } finally {
        save.disabled = false
      }
    }
  } catch {
    $('#unlock p').textContent = 'Settings are unavailable. Check your connection and reload.'
  }
  $('#lock').onclick = async () => {
    try {
      await call('/devices', 'DELETE')
    } finally {
      location.replace('/')
    }
  }
}
