import { actions, confirmRemoval, forgetsChat, keepsWording } from './form'
import { app } from './state'
import { editor, field, modal } from '../ui/dialog'
import { avatar, button, el } from '../ui/dom'

export function appearance() {
  const id = app.state.identity,
    form = editor
  modal('Edit assistant')
  field(form, 'Name', 'name', id.name || 'Pip', 'text', 'Assistant name', true).maxLength = 48
  const palette = el('div', 'plumage')
  const presets = { Lake: '#0038EE', Moss: '#009D80', Ember: '#EF5026' }
  const initial = presets[id.color] || id.color || presets.Lake
  const preview = avatar(initial)
  const picker = el('input')
  Object.assign(picker, { type: 'color', value: initial })
  picker.setAttribute('aria-label', 'Choose a bird color')
  const hex = el('input')
  Object.assign(hex, {
    type: 'text',
    name: 'color',
    required: true,
    pattern: '#[0-9a-fA-F]{6}',
    maxLength: 7,
    value: initial,
    title: 'Use a color such as #0088CC',
  })
  hex.setAttribute('aria-label', 'Hex color')
  picker.oninput = () => {
    hex.value = picker.value.toUpperCase()
    preview.src = avatar(hex.value).src
  }
  hex.oninput = () => {
    if (hex.validity.valid) {
      picker.value = hex.value
      preview.src = avatar(hex.value).src
    }
  }
  palette.append(preview, el('strong', '', 'Bird color'), picker, hex)
  form.append(palette)
  const commandId = crypto.randomUUID()
  actions(form, 'Save changes', (d) => ({
    identity: {
      action: 'set_identity',
      chatId: app.state.chatId,
      commandId,
      mode: 'codex',
      title: d.name.trim(),
      rev: id.rev,
      status: d.color,
    },
  }))
}
export function personality(note) {
  const category = note?.category || 'communication'
  modal(category === 'identity' ? 'Assistant role' : 'Personality')
  field(
    editor,
    'Instructions',
    'body',
    note?.body || '',
    'textarea',
    'Keep replies short and friendly.',
    true,
  ).maxLength = 1024
  if (note) editor.append(el('p', '', keepsWording))
  const id = note?.id || crypto.randomUUID()
  const memory = { category, id, chatId: app.state.chatId, version: app.state.version }
  actions(
    editor,
    'Save',
    (d) => ({ memory: { ...memory, body: d.body.trim(), action: note ? 'edit' : 'add' } }),
    note &&
      button(
        'Remove',
        () => confirmRemoval('Remove these instructions?', { memory: { ...memory, action: 'forget' } }, forgetsChat),
        'danger',
      ),
  )
}
