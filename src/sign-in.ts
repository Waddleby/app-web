import { call, onSignInAgain, ownerSession, passkey, signIn, supportsPasskeys, touch } from './api/access'
import { app } from './settings/state'
import { egg } from './setup/hatch'
import { dialog, editor, notice, problem } from './ui/dialog'
import { $, button, el, reason } from './ui/dom'

import { takeOver } from './update'
import { mismatch, server } from './version'

type Fields = Record<'bootstrap' | 'password' | 'repeat', HTMLInputElement>
/** Lies over whatever is open, so nothing the owner wrote is lost. It never repeats what was refused: someone else may have pressed it. */
function signInAgain(withPasskey: boolean, done: () => Promise<unknown>) {
  if (document.querySelector('.sign-in-again')) return
  const box = el('dialog', 'sign-in-again'), form = el('form'), title = el('h2', '', 'Sign in again')
  title.id = 'sign-in-again'
  box.setAttribute('aria-labelledby', title.id)
  const label = el('label', '', 'Password'), password = el('input')
  Object.assign(password, { type: 'password', name: 'password', autocomplete: 'current-password', required: true })
  label.append(password)
  const actions = el('div', 'actions'), confirm = el('button', 'primary', 'Sign in')
  const attempt = async (run: () => Promise<unknown>) => {
    confirm.disabled = true
    try {
      await run()
      box.close()
      notice('You’re signed in. ' + (app.closedUnsaved ? 'Unsaved settings were closed. ' : '') + 'Choose again what you wanted to do.')
      app.closedUnsaved = false
      done().catch((err) => notice(reason(err)))
    } catch (err) {
      problem(form, reason(err))
    } finally {
      confirm.disabled = false
    }
  }
  actions.append(button('Cancel', () => box.close(), 'secondary'))
  if (withPasskey) actions.append(button('Use a passkey', () => attempt(() => passkey(false)), 'secondary'))
  actions.append(confirm)
  form.append(title, el('p', '', 'Nobody used this page for 30 minutes, so only your call stays open. The call goes on.'), label, actions)
  form.onsubmit = (e) => {
    e.preventDefault()
    attempt(() => signIn(password.value, ''))
  }
  box.onclose = () => box.remove()
  box.append(form)
  document.body.append(box)
  box.showModal()
}
function retry(problem: string, again: () => unknown) {
  const line = $('#unlock p'), action = button('Try again', () => { action.remove(); void again() }, 'secondary')
  line.textContent = problem
  line.hidden = false
  line.after(action)
}
/** Opens the app after an update. A failed first read must not end the session that came along. */
async function enter(refresh: () => Promise<unknown>) {
  try {
    await refresh()
  } catch (error) {
    if (ownerSession()) retry('You are still signed in. ' + reason(error), () => enter(refresh))
  }
}
export async function login(refresh: () => Promise<unknown>, resume: () => Promise<unknown>, finishCall: () => Promise<unknown>) {
  const form = $<HTMLFormElement & Fields>('#login')
  try {
    const reply = await call('/login')
    const { create, hatched, passkey: status } = reply
    Object.assign(server, { contract: reply.contract, oldestClient: reply.oldestClient })
    const unfit = mismatch(reply)
    if (unfit) {
      $('#unlock h1').textContent = 'Versions don’t match'
      $('#unlock p').textContent = unfit
      return
    }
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
      ? ''
      : hatched ? '' : 'Sign in to set up your assistant.'
    $('#unlock p').hidden = !$('#unlock p').textContent
    $('#login button').textContent = create ? 'Create password' : 'Sign in'
    const carried = await takeOver()
    form.hidden = carried
    if (carried) await enter(refresh)
    // Never extend a session for socket heartbeats or AI updates.
    let lastActivity = Date.now()
    const renew = () => {
      if (!ownerSession() || Date.now() - lastActivity < 120000) return
      lastActivity = Date.now()
      touch()
    }
    onSignInAgain(() => signInAgain(!create && status === 'registered' && supportsPasskeys(), resume))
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
            note = el('p', '', 'Your password still works.'),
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
  } catch (error) {
    retry(reason(error), () => login(refresh, resume, finishCall))
  }
  $('#lock').onclick = async () => {
    // Without a session nothing takes the transcript anymore.
    await finishCall()
    try {
      await call('/devices', 'DELETE')
    } finally {
      location.replace('/')
    }
  }
}
