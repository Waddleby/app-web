// The form of a website, shown by us. What the owner types goes to the page and stays nowhere:
// not in the chat, not in the store and not in what the assistant gets.
import type { BrowserForm, BrowserWork } from '../api/contract'
import { http } from '../api/wire'
import { dialog, editor, modal, notice, problem } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'
import { list } from '../ui/format'
import { icon } from '../ui/icons'
import { enlarge } from '../ui/lightbox'
import { canDecide, decline } from './job'
import { act, div } from './parts'
import { store } from './store'
import { reload } from './sync'

const kinds: Record<string, string> = { email: 'email', tel: 'tel', number: 'number', date: 'date', password: 'password' }
type Field = BrowserForm['fields'][number]
function control(f: Field) {
  if (f.kind === 'choice') {
    const select = el('select')
    // The owner chooses. A browser would otherwise start with the first answer.
    const none = new Option(f.required ? 'Choose an option' : '–', '', true, true)
    none.disabled = f.required
    select.append(none)
    for (const o of f.options ?? []) select.append(new Option(o, o))
    return select
  }
  const input = el(f.kind === 'area' ? 'textarea' : 'input') as HTMLInputElement
  if (f.kind === 'check') input.type = 'checkbox'
  else if (f.kind !== 'area') input.type = kinds[f.kind] ?? 'text'
  // The owner's own browser can offer their name or phone number. A password for the site is not one of ours.
  input.autocomplete = (f.kind === 'code' ? 'one-time-code' : f.kind === 'password' ? 'off' : f.autocomplete || 'off') as AutoFill
  if (f.kind === 'code') input.inputMode = 'numeric'
  input.maxLength = 4000
  input.enterKeyHint = 'next'
  return input
}
/** Websites keep days as 2031-05-09. Nobody reads them that way. */
export const day = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Date.parse(v) ? new Date(v).toLocaleDateString([], { dateStyle: 'full', timeZone: 'UTC' }) : v
export const formVerb = (f: BrowserForm) => f.signIn ? 'Sign in' : f.fields.length ? 'Fill in and confirm' : 'Check and confirm'

let sync = () => {}
/** Called after each refresh, because the job can have moved on. */
export const syncForm = () => sync()
export function secureForm(w: BrowserWork, picture?: Promise<string>) {
  const f = w.form
  if (!f) return
  const name = store.ws.identity.name
  let sending = false
  /** The page can change while this is open. An old form is never sent, so it closes. */
  sync = () => {
    if (sending || !foot.isConnected || !dialog.open) return
    const now = list(store.ws.browserWork).find((v) => v.id === w.id)
    if (!now || now.form?.id === f.id) return
    dialog.close()
    notice(now.form ? `The page changed, so nothing was sent. Review it again.` : 'This was settled or has expired. Check the card.')
  }
  const heading = modal(f.signIn ? 'Sign in to ' + f.site : f.fields.length ? 'Your details for ' + f.site : 'Confirm for ' + f.site)
  editor.classList.add('secure-form')
  const promise = el('p', 'secure-note')
  promise.append(...(f.secure ? [icon('lock')] : []), el('span', '', f.fields.length ? `${name} can’t see this, and it isn’t saved here.` : 'Nothing is sent before you confirm.'))
  if (!f.secure) editor.append(el('p', 'secure-warning', 'This page isn’t encrypted. Others could read what you send.'))
  editor.append(promise)
  for (const line of f.summary ?? []) editor.append(el('p', 'secure-line', line))
  if (f.details.length) {
    const facts = el('dl', 'secure-facts')
    for (const d of f.details) facts.append(el('dt', '', d.label || 'Entry'), el('dd', '', day(d.value)))
    editor.append(facts)
  }
  if (picture) {
    const page = el('details', 'secure-page'), img = el('img'), grow = button('', () => img.src && enlarge(img.src, img.alt))
    img.alt = 'The page as ' + name + ' prepared it'
    grow.setAttribute('aria-label', 'Enlarge the picture of the page')
    grow.append(img)
    page.append(el('summary', '', 'Show the page'), grow)
    picture.then((url) => { img.src = url }, () => page.remove())
    editor.append(page)
  }
  const inputs = f.fields.map((field) => {
    const label = el('label', field.kind === 'check' ? 'choice' : ''), input = control(field)
    input.name = field.id
    input.required = field.required
    // This isn't a login for Waddleby. A password manager must not save it as one.
    if (f.signIn) for (const flag of ['data-1p-ignore', 'data-lpignore', 'data-bwignore']) input.setAttribute(flag, 'true')
    if (field.kind === 'check') label.append(input, (field.label || 'Agree') + (field.required ? '' : ' (optional)'))
    else label.append(el('span', '', (field.label || 'Entry') + (field.required ? '' : ' (optional)')), input)
    editor.append(label)
    return input
  })
  // What is pressed stays next to the decision, however long the form is.
  const foot = div('secure-foot'), row = div('row-actions'), verb = f.signIn ? 'Sign in' : 'Confirm'
  const send = button(verb, submit, 'primary'), cancel = button('Cancel', () => dialog.close(), 'secondary')
  row.append(cancel, send)
  if (canDecide()) cancel.after(act('Decline', async () => {
    await decline(w.id, f.id)
    dialog.close()
    notice(`Declined. Nothing was sent to ${f.site}.`)
  }, 'secondary'))
  foot.append(el('small', 'secure-once', `Presses “${f.button}” once.`), row)
  editor.append(foot)
  // Return goes to the next field. Only the button sends.
  editor.onsubmit = (e) => e.preventDefault()
  inputs.forEach((input, i) => {
    input.onkeydown = (e) => {
      if (e.key !== 'Enter' || e.isComposing || input.matches('textarea, select')) return
      e.preventDefault()
      ;(inputs[i + 1] ?? send).focus()
    }
  })
  async function submit() {
    if (!f || send.disabled || !editor.reportValidity()) return
    foot.querySelector('.error')?.remove()
    const values = Object.fromEntries(inputs.map((input, i) => [f.fields[i]!.id, input instanceof HTMLInputElement && input.type === 'checkbox' ? (input.checked ? 'yes' : '') : input.value]))
    sending = send.disabled = true
    send.textContent = 'Sending…'
    cancel.textContent = 'Close'
    // The owner can close this while it is sent, and may look at another form by then.
    const here = () => foot.isConnected
    let open = false
    try {
      const { state, message } = await http(`/browser/runs/${w.id}/form` as '/browser/runs/{id}/form', { form: f.id, values })
      open = state === 'problem'
      if (open) {
        const text = message || 'The page doesn’t accept this. Check what you entered.'
        if (here()) {
          problem(foot, text)
          foot.prepend(foot.lastElementChild!)
        } else notice(`Not sent to ${f.site}. ${text}`)
      } else {
        if (here()) dialog.close()
        notice(state === 'sent' ? `Sent to ${f.site}. ${name} checks the result.` : state === 'unsure' ? `It’s unclear whether this was sent. ${name} looks at the page.` : `The page changed, so nothing was sent. ${name} checks it again.`)
      }
    } catch (err) {
      // Never offer to send it again when the answer is lost.
      if (here()) dialog.close()
      notice('No answer yet. Check the card. ' + reason(err))
    } finally {
      sending = false
      if (open) {
        send.disabled = false
        send.textContent = verb
        cancel.textContent = 'Cancel'
      }
      reload()
    }
  }
  // A warning is read first, and a phone's keyboard must not cover what this is about.
  if (f.secure && inputs[0] && !matchMedia('(pointer: coarse)').matches) return inputs[0].focus()
  heading.tabIndex = -1
  heading.focus()
}
