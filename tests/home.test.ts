// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import { homeDevices } from '../e2e/fixtures'
import { find, serve, settle } from './page'

const { homeEditor, rooms } = await import('../src/settings/home')
const { editor } = await import('../src/ui/dialog')
const choices = homeDevices.choices

test('groups by room and keeps technical entities out of the way', () => {
  const shared = { 'light.desk': 'control', 'sensor.old_meter': 'read' } as const
  const all = rooms(choices, shared)
  expect(all.groups.map(([room, list]) => [room, list.map((d) => d.id)])).toEqual([
    ['Hallway', ['lock.front_door']],
    ['Study', ['light.desk', 'sensor.study_temperature', 'binary_sensor.window']],
    ['No room', ['vacuum.rosie']],
    // Still shared, so the owner can remove it.
    ['No longer in Home Assistant', ['sensor.old_meter']],
  ])
  expect(all.technical).toBe(1)
  expect(rooms(choices, shared, 'router').groups).toHaveLength(1)
  expect(rooms(choices, { 'sensor.router_signal': 'read' }).technical).toBe(0)
  expect(rooms(choices, {}, 'study window').groups[0]![1].map((d) => d.id)).toEqual(['binary_sensor.window'])
})

test('shares only what the owner picks', async () => {
  const saved: object[] = []
  serve(({ path, body }) => {
    expect(path).toBe('/v1/settings/home')
    if (body.action === 'list') return { rev: 'h1', devices: {}, choices }
    saved.push(body)
    return { rev: 'h2', devices: body.devices }
  })
  homeEditor({ id: 'homeassistant_1', name: 'Flat' })
  await settle()
  const save = find('Save access', editor) as HTMLButtonElement
  expect(save.disabled).toBe(true)
  expect(editor.textContent).toContain('Nothing shared')
  const choose = (name: string, value: string) => {
    const input = editor.querySelector<HTMLSelectElement>(`select[aria-label="${name}"]`)!
    input.value = value
    input.dispatchEvent(new Event('change'))
  }
  // A whole room with control only controls what offers actions.
  choose('All in Study', 'control')
  expect(editor.textContent).toContain('3 shared · 1 with control')
  expect(editor.querySelector('select[aria-label="All in No room"]')).not.toBeNull()
  ;(find('Study · 3 of 3', editor) as HTMLButtonElement).click()
  expect(editor.querySelector<HTMLSelectElement>('select[aria-label="Window"]')!.textContent).not.toContain('Control')
  choose('Window', '')
  ;(find('Save access', editor) as HTMLButtonElement).click()
  await settle()
  expect(saved).toEqual([{ action: 'save', id: 'homeassistant_1', rev: 'h1', devices: { 'light.desk': 'control', 'sensor.study_temperature': 'read' }, access: {}, unattended: [] }])
})

test('features stay off until chosen and explain a missing right', async () => {
  const saved: object[] = []
  let admin: boolean | undefined = false
  serve(({ body }) => {
    if (body.action === 'list') return { rev: 'h1', devices: {}, access: { logs: 'read' }, admin, choices }
    saved.push(body)
    return { rev: 'h2', devices: {}, access: body.access }
  })
  const input = (name: string) => editor.querySelector<HTMLSelectElement>(`select[aria-label="${name}"]`)!
  const choose = (name: string, value: string) => { input(name).value = value; input(name).dispatchEvent(new Event('change')) }
  const warnings = () => [...editor.querySelectorAll<HTMLElement>('.home-warning')].filter((w) => !w.hidden).map((w) => w.textContent)
  homeEditor({ id: 'homeassistant_1', name: 'Flat' })
  await settle()
  expect(editor.textContent).toContain('More from Home Assistant · 1 on')
  expect(input('Updates').value).toBe('')
  // Reading and managing are separate, and only where both exist.
  expect([...input('Logs').options].map((o) => o.value)).toEqual(['', 'read'])
  expect([...input('Areas and devices').options].map((o) => o.value)).toEqual(['', 'read', 'manage'])
  expect(warnings()).toEqual(['Home Assistant refuses this for your current token. It needs one from an administrator.'])
  choose('Areas and devices', 'read')
  expect(warnings()).toHaveLength(1)
  choose('Areas and devices', 'manage')
  expect(warnings()).toHaveLength(2)
  choose('Updates', 'read')
  expect(warnings()).toContain('Full release notes need an administrator’s token.')
  choose('Logs', '')
  ;(find('Save access', editor) as HTMLButtonElement).click()
  await settle()
  expect(saved).toEqual([{ action: 'save', id: 'homeassistant_1', rev: 'h1', devices: {}, access: { areas: 'manage', updates: 'read' }, unattended: [] }])

  // An older server does not say. Then there is nothing to warn about.
  admin = undefined
  homeEditor({ id: 'homeassistant_1', name: 'Flat' })
  await settle()
  expect(warnings()).toEqual([])
})

test('scheduled tasks read only the features chosen for them', async () => {
  const saved: { unattended?: string[] }[] = []
  serve(({ body }) => {
    if (body.action === 'list') return { rev: 'h1', devices: {}, access: { logs: 'read', repairs: 'read' }, unattended: ['logs'], admin: true, choices }
    saved.push(body)
    return { rev: 'h2', devices: {}, access: body.access, unattended: body.unattended }
  })
  homeEditor({ id: 'homeassistant_1', name: 'Flat', automation: false })
  await settle()
  const box = editor.querySelector<HTMLInputElement>('.home-more input[type=checkbox]')!
  const turn = (name: string, value: string) => {
    const input = editor.querySelector<HTMLSelectElement>(`select[aria-label="${name}"]`)!
    input.value = value
    input.dispatchEvent(new Event('change'))
  }
  // An earlier choice for logs says nothing about repairs.
  expect([box.checked, box.indeterminate]).toEqual([false, true])
  expect(box.closest('label')!.textContent).toContain('Now only Logs.')
  expect(box.closest('label')!.textContent).toContain('under Permissions')
  box.checked = true
  box.dispatchEvent(new Event('change'))
  turn('Updates', 'read')
  expect([box.checked, box.indeterminate]).toEqual([false, true])
  // Turning a feature off ends its consent.
  turn('Logs', '')
  turn('Logs', 'read')
  ;(find('Save access', editor) as HTMLButtonElement).click()
  await settle()
  expect(saved[0]!.unattended).toEqual(['repairs'])
})
