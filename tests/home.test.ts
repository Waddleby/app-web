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
  const save = find('Save devices', editor) as HTMLButtonElement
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
  ;(find('Save devices', editor) as HTMLButtonElement).click()
  await settle()
  expect(saved).toEqual([{ action: 'save', id: 'homeassistant_1', rev: 'h1', devices: { 'light.desk': 'control', 'sensor.study_temperature': 'read' } }])
})
