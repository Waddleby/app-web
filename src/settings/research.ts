// How the server works on larger web questions. A team is the default.
import type { DoResearchTeam } from '../api/contract'
import { actions } from './form'
import { app } from './state'
import { editor, modal } from '../ui/dialog'
import { el } from '../ui/dom'
import { uuid } from '../ui/format'

type Choice = DoResearchTeam['status']
// The Apple app uses the same names and words.
const choices: [Choice, string, string][] = [
  ['on', 'Team', 'Several researchers split a larger question, look for gaps and check the sources again. Uses more of your AI allowance.'],
  ['off', 'One researcher', 'Quicker and lighter. Sources are not checked a second time.'],
]
const current = (): Choice => (app.state.attention.researchTeam ? 'on' : 'off')

export const researchLabel = () => choices.find(([value]) => value === current())![1]

export function editResearch() {
  const { rev } = app.state.attention
  modal('Web research', 'Choose who works on larger questions. Simple ones always get one researcher.')
  const group = el('fieldset', 'pace')
  group.setAttribute('aria-label', 'Web research')
  for (const [value, title, detail] of choices) {
    const option = el('label'), input = el('input'), words = el('span', '', title)
    Object.assign(input, { type: 'radio', name: 'research', value, checked: value === current() })
    words.append(el('small', '', detail))
    option.append(input, words)
    group.append(option)
  }
  editor.append(group)
  actions(editor, 'Save', (d: { research: Choice }) => ({
    command: { action: 'research_team', chatId: app.state.chatId, mode: 'codex', commandId: uuid(), rev, status: d.research },
  }), undefined)
}
