// What happens to login codes in mail. The server hides them unless told otherwise.
import type { DoLoginCodes } from '../api/contract'
import { actions } from './form'
import { app } from './state'
import { editor, modal } from '../ui/dialog'
import { el } from '../ui/dom'
import { uuid } from '../ui/format'

type Choice = DoLoginCodes['status']
// The Apple app uses the same names and words.
const choices: [Choice, string, (name: string) => string][] = [
  ['hide', 'Hide', () => 'Open the email to use the code.'],
  ['notify', 'Hide and notify me', (name) => `Shows you the code for 10 minutes, even in quiet hours. ${name} can’t read it. Needs automatic Gmail checks.`],
  ['show', 'Don’t hide', (name) => `${name} and its AI provider can read codes. Reset and sign-in links stay hidden.`],
]

export const codesLabel = () => choices.find(([value]) => value === app.state.attention.loginCodes)?.[1] ?? 'Hide'

export function editCodes() {
  const { loginCodes, rev } = app.state.attention
  modal('Login codes', 'Choose what happens to login codes in your Gmail.')
  const group = el('fieldset', 'pace')
  group.setAttribute('aria-label', 'Login codes')
  for (const [value, title, detail] of choices) {
    const option = el('label'), input = el('input'), words = el('span', '', title)
    Object.assign(input, { type: 'radio', name: 'codes', value, checked: value === loginCodes })
    words.append(el('small', '', detail(app.state.identity.name)))
    option.append(input, words)
    group.append(option)
  }
  editor.append(group)
  actions(editor, 'Save', (d: { codes: Choice }) => ({
    command: { action: 'login_codes', chatId: app.state.chatId, mode: 'codex', commandId: uuid(), rev, status: d.codes },
  }), undefined)
}
