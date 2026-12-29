// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import { homeDevices, wholeHome } from '../e2e/fixtures'
import { find, serve, settle } from './page'

const { homeEditor } = await import('../src/settings/home')
const { editor } = await import('../src/ui/dialog')
const choices = homeDevices.choices

test('shares only what the owner picks', async () => {
  const saved: object[] = []
  serve(({ path, body }) => {
    expect(path).toBe('/v1/settings/home')
    if (body.action === 'list') return { rev: 'h1', devices: { 'sensor.old_meter': 'read', 'sensor.router_signal': 'read' }, choices }
    saved.push(body)
    return { rev: 'h2', devices: body.devices }
  })
  homeEditor({ id: 'homeassistant_1', name: 'Flat' })
  await settle()
  const save = find('Save access', editor) as HTMLButtonElement
  expect(save.disabled).toBe(true)
  expect(editor.textContent).toContain('2 shared')
  const choose = (name: string, value: string) => {
    const input = editor.querySelector<HTMLSelectElement>(`select[aria-label="${name}"]`)!
    input.value = value
    input.dispatchEvent(new Event('change'))
  }
  // A whole room with control only controls what offers actions.
  choose('All in Study', 'control')
  expect(editor.textContent).toContain('5 shared · 1 with control')
  // What Home Assistant no longer has, or hides as technical, stays in sight while it is shared.
  choose('All in No longer in Home Assistant', '')
  choose('All in No room', '')
  ;(find('Study · 3 of 3', editor) as HTMLButtonElement).click()
  expect(editor.querySelector<HTMLSelectElement>('select[aria-label="Window"]')!.textContent).not.toContain('Control')
  choose('Window', '')
  ;(find('Save access', editor) as HTMLButtonElement).click()
  await settle()
  expect(saved).toEqual([{ action: 'save', id: 'homeassistant_1', rev: 'h1', devices: { 'light.desk': 'control', 'sensor.study_temperature': 'read' }, access: {}, unattended: [] }])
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

test('the whole home is shared only as the gateway says and only on request', async () => {
  const saved: object[] = [], asked: { seen?: number; except?: { kind: string; id: string }[] }[] = []
  const except = [{ kind: 'area', id: 'bedroom', access: 'none' }, { kind: 'device', id: 'd-new', access: 'none', name: 'New lock', unsure: true }]
  serve(({ body }) => {
    if (body.action === 'save') { saved.push(body); return { rev: 'h2', devices: {} } }
    if (!body.mode) return { ...wholeHome, mode: 'selected', except: [], choices: wholeHome.choices.map((c) => ({ ...c, access: 'control' })) }
    asked.push(body)
    // The lamp in the study is the same hardware as one in the bedroom, which only the gateway knows.
    return { ...wholeHome, except, choices: wholeHome.choices.map((c) => ({ ...c, access: ['camera.bedroom', 'binary_sensor.bedroom_motion', 'light.bed', 'light.desk'].includes(c.id) ? 'none' : 'control' })) }
  })
  homeEditor({ id: 'homeassistant_1', name: 'Flat' })
  await settle()
  const save = () => (find('Save access', editor) ?? find('Share all devices', editor)) as HTMLButtonElement
  // An existing choice stays until the owner switches, and shows what that adds.
  expect(save().disabled).toBe(true)
  const all = editor.querySelector<HTMLInputElement>('input[type=radio]')!
  all.checked = true
  all.dispatchEvent(new Event('change'))
  expect(editor.textContent).toContain('1 camera, 2 locks, 1 alarm, and 1 person or tracker')
  const room = editor.querySelector<HTMLSelectElement>('select[aria-label="Everything in Bedroom"]')!
  room.value = 'none'
  room.dispatchEvent(new Event('change'))
  expect(save().disabled).toBe(true) // until the gateway has answered
  await settle()
  expect(asked).toEqual([expect.objectContaining({ seen: 9, except: [{ kind: 'area', id: 'bedroom', access: 'none' }] })])
  expect(editor.textContent).not.toContain('1 camera')
  expect(editor.textContent).toContain('6 of 9 devices shared')
  expect(editor.textContent).toContain('New lock')
  save().click()
  await settle()
  expect(saved).toEqual([expect.objectContaining({ mode: 'all', seen: 9, except, unattended: [] })])
})
