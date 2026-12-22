import { app } from '../settings/state'
import { $, el } from './dom'

export const dialog = $('#editor').closest('dialog')!,
  editor = $<HTMLFormElement>('#editor')
let timer: ReturnType<typeof setTimeout> | undefined
export function notice(text: string) {
  clearTimeout(timer)
  const feedback = $('#notice')
  if (dialog.open) dialog.append(feedback)
  else if ($<HTMLDialogElement>('#settings').open) $('#settings').append(feedback)
  else document.body.append(feedback)
  feedback.textContent = text
  feedback.hidden = false
  timer = setTimeout(() => {
    feedback.hidden = true
    document.body.append(feedback)
  }, 4800)
}
export function problem(form: Element, text: string) {
  form.querySelector('.error')?.remove()
  const message = el('p', 'error', text)
  message.setAttribute('role', 'alert')
  form.append(message)
  message.scrollIntoView({ block: 'nearest' })
}
export function field(
  form: Element, title: string, name: string, value: string | number = '', kind = 'text', placeholder = '', required = false,
) {
  const label = el('label', '', title)
  const input = el(kind === 'textarea' ? 'textarea' : 'input') as HTMLInputElement
  if (kind !== 'textarea') input.type = kind
  Object.assign(input, { name, value, required, placeholder, autocomplete: 'off' })
  label.append(input)
  form.append(label)
  return input
}
export function check(form: Element, title: string, name: string, value?: unknown) {
  const label = el('label', 'choice')
  const box = el('input')
  Object.assign(box, { type: 'checkbox', name, checked: !!value })
  label.append(box, title)
  form.append(label)
  return box
}
export function modal(title: string, description?: string) {
  editor.classList.remove('permissions', 'google-grant')
  editor.onchange = null
  const h = el('h2', '', title)
  h.id = 'dialog-title'
  editor.replaceChildren(h)
  editor.onsubmit = (e) => e.preventDefault()
  if (description) editor.append(el('p', '', description))
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  return h
}
dialog.oncancel = (e) => {
  if (app.pending) e.preventDefault()
}
dialog.onclose = () => {
  if (!dialog.open) {
    editor.classList.remove('permissions', 'google-grant')
    editor.onchange = null
    editor.replaceChildren()
    editor.onsubmit = null
  }
}
