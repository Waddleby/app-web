// @vitest-environment happy-dom
import { beforeEach, expect, test } from 'vitest'
import { find, type Request, serve, settle } from './page'

const { gateway, pollingLabel } = await import('../src/settings/gateway')
const { check, dialog, editor, modal, notice } = await import('../src/ui/dialog')
const { button, el } = await import('../src/ui/dom')

const later = (ms: number) => new Date(Date.now() + ms).toISOString()
const invite = () => ({
  id: 'one', provider: 'Google Calendar', label: 'Studio', service: 'calendar', expires: later(600000), state: 'pending',
  originId: undefined as string | undefined, editField: undefined as string | undefined,
  query: { action: 'call_mcp_tool', account: 'work.calendar', tool: 'respond_to_event', arguments: '{"eventId":"123"}' },
  card: {
    version: 1, kind: 'calendar', confirm: 'Decline invitation', title: 'Decline invitation', reject: 'Don’t send', effect: 'Notify organizer',
    fields: [{ label: 'Meeting', value: 'Planning <script>' }, { label: 'When', value: 'Monday at noon' }],
  } as Record<string, any>,
})
let rows: ReturnType<typeof invite>[], decisions: Request['body'][]
const tools = gateway({
  el, button, icon: () => el('i'), modal, editor, dialog, notice, check, refresh: async () => {}, grant() {},
  row: (_: string, title: string, _detail: string, click: () => unknown) => button(title, click),
})
async function open() {
  await tools.load()
  tools.reviews()[0].click()
  await settle()
}
beforeEach(() => {
  if (dialog.open) dialog.close()
  rows = [invite()]
  decisions = []
  serve(({ method, body }) => {
    if (method === 'GET') return { accounts: [], reviews: rows }
    decisions.push(body)
    return { state: 'denied' }
  })
})

test('shows the exact change as text and closing decides nothing', async () => {
  await open()
  expect(find('Planning <script>', editor)).toBeTruthy()
  expect(editor.querySelector('script')).toBeNull()
  expect(editor.querySelector('details')!.open).toBe(false)
  expect(editor.textContent).toContain('Google Calendar · Studio')
  editor.querySelector<HTMLElement>('[aria-label="Close without deciding"]')!.click()
  expect(decisions).toEqual([])
})
test('two quick clicks send one decision', async () => {
  await open()
  const deny = find('Don’t send', editor)!
  deny.click()
  deny.click()
  await settle()
  expect(decisions).toEqual([{ action: 'deny', id: 'one' }])
})
test('an expired request cannot be approved', async () => {
  await open()
  rows[0]!.expires = later(-1000)
  await open()
  find('Decline invitation', editor.querySelector('.review-actions')!)?.click()
  await settle()
  expect(editor.textContent).toContain('This request has expired.')
  expect(decisions).toEqual([])
})
test('grouped requests keep separate decisions and an edited draft', async () => {
  const email = invite()
  Object.assign(email, { id: 'two', provider: 'Gmail', service: 'gmail', editField: 'body', card: { ...email.card, title: 'Send email', fields: [{ label: 'Message', value: 'Hello' }] } })
  rows.push(email)
  for (const row of rows) row.originId = 'same'
  await open()
  expect(tools.reviews()).toHaveLength(1)
  const include = editor.querySelector<HTMLInputElement>('input[type=checkbox]')!
  include.checked = false
  include.dispatchEvent(new Event('change'))
  const draft = editor.querySelector('textarea')!
  draft.value = 'Revised'
  draft.dispatchEvent(new Event('input'))
  find('Approve 1 · Skip 1', editor)!.click()
  await settle()
  expect(decisions).toEqual([{ action: 'decide', id: 'one', decisions: [{ id: 'one', action: 'deny' }, { id: 'two', action: 'approve', text: 'Revised' }] }])
})
test('an unknown card version shows the raw request, then closes when it is no longer pending', async () => {
  rows[0]!.card = { version: 99, title: 'Ignored' }
  await open()
  expect(find('Approve once', editor)).toBeTruthy()
  expect(editor.querySelector('details')!.open).toBe(true)
  tools.syncReviews([])
  expect(find('Approve once', editor)).toBeFalsy()
})
test('a failing connector check still has a label', () => {
  const route = { service: 'weather', pollStatus: { failures: 2, reason: 'retry' } }
  expect(pollingLabel(route)).toBe('No completed check · Retrying after an error')
  expect(pollingLabel({ ...route, service: 'sbb', pollStatus: { failures: 1, reason: 'waiting' } })).toBe('No completed check · Journey watch')
})
