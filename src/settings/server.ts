// Forms that the server describes: apps at Google and Slack, keys, models and background work.
import { call } from '../api/access'
import type { ConfigField, ServerGroup } from '../api/contract'
import { row } from './rows'
import { app } from './state'
import { refresh } from '../start'
import { check, dialog, editor, field, modal, notice, problem } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'

type Entry = ServerGroup['entries'][number]
type Values = Record<string, string | boolean | number>

const sections: Record<string, string> = { apps: 'Apps', models: 'Models', background: 'Background' }
const missing: Record<string, string> = {
  models: 'The models can’t be read right now. Is the agent running?',
  google: 'The apps and the quick check can’t be read right now. Is the gateway running?',
  background: 'Background work can’t be read right now. Is the worker running?',
}
const isSecret = (f: ConfigField) => f.type === 'secret' || f.type === 'file'
const known = ['text', 'url', 'secret', 'file', 'toggle', 'select', 'number']

/** What an entry is set to, in the words of its form. */
function summary(fields: ConfigField[], entry: Entry) {
  const parts = fields.filter((f) => !f.advanced).flatMap((f) => {
    const value = entry.values[f.key]
    if (f.type === 'toggle') return `${f.label}: ${value ? 'on' : 'off'}`
    // An empty choice is the recommended one, which the note names.
    if (f.type === 'select' && value) return f.options?.find((o) => o.value === value)?.label ?? []
    return []
  })
  return [...parts, entry.note].filter(Boolean).join(' · ')
}

export function serverPage(list: HTMLElement) {
  const box = el('div', 'server-settings')
  box.append(el('p', 'empty', 'Loading…'))
  list.append(box)
  load(box)
}

async function load(box: HTMLElement) {
  try {
    const found = await call('/server')
    if (!box.isConnected) return
    box.replaceChildren()
    const order = [...new Set([...Object.keys(sections), ...found.groups.map((g) => g.section)])]
    for (const section of order) {
      const groups = found.groups.filter((g) => g.section === section)
      if (!groups.length) continue
      box.append(el('h2', 'server-section', sections[section] ?? section), ...groups.map(draw))
    }
    for (const id of found.missing ?? []) if (missing[id]) box.append(el('p', 'error', missing[id]))
  } catch (error) {
    if (!box.isConnected) return
    box.replaceChildren(el('p', 'error', reason(error)), button('Try again', () => load(box), 'secondary'))
  }
}

function draw(group: ServerGroup) {
  const part = el('section', 'server-group')
  const head = el('div', 'section-title')
  head.append(el('h3', '', group.title))
  const only = !group.several && group.entries.length < 2
  const [single] = group.entries
  if (only) head.append(button(single ? 'Edit' : 'Set up', () => edit(group, single), 'secondary'))
  else if (!group.fixed) head.append(button('Add', () => edit(group), 'secondary'))
  part.append(head)
  if (group.description) part.append(el('small', '', group.description))
  if (group.guide) part.append(guide(group.guide))
  if (only) {
    const state = single && (summary(single.fields ?? group.fields, single) || 'Ready')
    if (state) part.append(el('small', 'good', state))
    return part
  }
  for (const entry of group.entries) {
    const line = row('', entry.name, summary(entry.fields ?? group.fields, entry), () => edit(group, entry), 'Edit')
    part.append(line)
  }
  return part
}

function guide(page: string) {
  const link = el('a', 'server-guide', 'Read the guide ↗')
  Object.assign(link, { href: 'https://waddleby.app/docs/' + encodeURIComponent(page) + '/', target: '_blank', rel: 'noopener noreferrer' })
  return link
}

function addressToCopy(address: string) {
  const box = el('div', 'server-address')
  box.append(el('small', '', 'Register this address at the provider:'), el('code', '', address),
    button('Copy', async () => {
      try {
        await navigator.clipboard.writeText(address)
        notice('Copied')
      } catch { notice('Select the address and copy it.') }
    }, 'secondary'))
  return box
}

function edit(group: ServerGroup, entry?: Entry) {
  const fields = entry?.fields ?? group.fields
  modal(entry ? entry.name : group.several ? 'Add to ' + group.title : group.title, entry ? '' : group.description)
  if (fields.some((f) => !known.includes(f.type))) {
    editor.append(el('p', 'error', 'Update this client to edit these settings.'), button('Close', () => dialog.close()))
    return
  }
  if (group.address) editor.append(addressToCopy(group.address))
  const advanced = el('details'), more = el('div', 'connector-fields')
  advanced.append(el('summary', '', 'Advanced settings'), more)
  const inputs = new Map<ConfigField, HTMLInputElement | HTMLSelectElement>(), areas = new Map<ConfigField, HTMLElement>()
  const all: ConfigField[] = group.several ? [{ key: 'name', type: 'text', label: 'Name', required: true }, ...fields] : fields
  for (const f of all) {
    const area = el('div', 'connector-field')
    ;(f.advanced ? more : editor).append(area)
    const input = control(area, f, f.key === 'name' ? entry?.name : entry?.values[f.key], !!entry?.kept?.includes(f.key))
    if (f.hint) {
      const help = el('small', 'field-hint', f.hint)
      help.id = 'hint-' + f.key
      input.setAttribute('aria-describedby', help.id)
      area.append(help)
    }
    input.addEventListener('invalid', () => { if (f.advanced) advanced.open = true })
    inputs.set(f, input)
    areas.set(f, area)
  }
  if (more.childElementCount) editor.append(advanced)
  // Some fields belong to one choice, such as the address of another provider.
  function fit() {
    for (const [f, input] of inputs) {
      if (!f.only) continue
      const other = [...inputs].find(([o]) => o.key === f.only!.key)?.[1]
      input.disabled = areas.get(f)!.hidden = other?.value !== f.only.value
    }
    advanced.hidden = [...inputs].every(([f, input]) => !f.advanced || input.disabled)
  }
  for (const input of inputs.values()) input.addEventListener('change', fit)
  fit()

  async function values() {
    const out: Values = {}
    for (const [f, input] of inputs) {
      if (input.disabled) continue
      if (f.type === 'toggle') out[f.key] = (input as HTMLInputElement).checked
      else if (f.type === 'file') {
        const file = (input as HTMLInputElement).files?.[0]
        if (file && file.size > 8192) throw Error('This file is too large for ' + f.label + '.')
        if (file) out[f.key] = await file.text()
      } else if (f.type === 'select') out[f.key] = input.value
      // Without a value the server keeps a saved secret.
      else if (input.value.trim()) out[f.key] = f.type === 'number' ? Number(input.value) : input.value.trim()
    }
    return out
  }
  async function send(action: 'save' | 'remove' | 'test') {
    if (app.pending) return
    app.pending = true
    editor.inert = true
    editor.querySelector('.server-result')?.remove()
    try {
      const reply = await call('/server', 'POST', {
        group: group.id, rev: group.rev, action, ...(entry && { id: entry.id }), ...(action !== 'remove' && { values: await values() }),
      })
      if (action === 'test') {
        editor.querySelector('.error')?.remove()
        const result = el('p', 'server-result', reply.message ?? 'It works.')
        result.setAttribute('role', 'status')
        editor.append(result)
        return
      }
      app.pending = false
      dialog.close()
      notice(action === 'save' ? 'Saved' : 'Removed')
      // Another app or key also changes which connectors are there.
      await refresh().catch(() => notice('Saved. Refresh to see the latest settings.'))
    } catch (error) {
      problem(editor, reason(error))
    } finally {
      app.pending = false
      editor.inert = false
    }
  }

  const area = el('div', 'actions'), save = el('button', 'primary', 'Save')
  if (entry && !group.fixed)
    area.append(button('Remove', () => { if (confirm(removal(group, entry))) send('remove') }, 'danger'))
  if (group.test) area.append(button('Test', () => { if (editor.reportValidity()) send('test') }, 'secondary'))
  area.append(button('Cancel', () => dialog.close()), save)
  editor.append(area)
  editor.onsubmit = (event) => {
    event.preventDefault()
    send('save')
  }
  editor.querySelector<HTMLElement>('input,select')?.focus()
}

const removal = (group: ServerGroup, entry: Entry) =>
  group.section === 'apps' ? `Remove ${entry.name}? Accounts that signed in with it stop working until you sign in again.` : `Remove ${entry.name}?`

function control(area: HTMLElement, f: ConfigField, value: unknown, kept: boolean) {
  if (f.type === 'toggle') return check(area, f.label, f.key, value ?? f.defaultOn)
  if (f.type === 'select') {
    const label = el('label', '', f.label), input = el('select')
    input.name = f.key
    for (const o of f.options ?? []) input.add(new Option(o.label, o.value, false, o.value === value))
    label.append(input)
    area.append(label)
    return input
  }
  const shown = isSecret(f) ? '' : typeof value === 'number' ? value : typeof value === 'string' ? value : ''
  const kind = { secret: 'password', file: 'file' }[f.type as string] ?? f.type
  const input = field(area, f.label, f.key, shown, kind, kept ? 'Saved. Leave blank to keep it' : f.placeholder, f.required && !kept)
  if (kind === 'number') input.step = 'any'
  if (kind === 'password') input.autocomplete = 'new-password'
  if (kind === 'file' && kept) area.append(el('small', 'field-hint', 'A file is saved. Choose another one to replace it.'))
  return input
}
