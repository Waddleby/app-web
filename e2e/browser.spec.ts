import type { WebSocketRoute } from '@playwright/test'
import { id } from './fixtures'
import { expect, type Server, test } from './server'
import type { BrowserCommand, BrowserEvent, BrowserWindow } from '../src/api/contract'
import { browserReply, browserWork, reservation, session } from './fixtures'
import type { Page } from '@playwright/test'

const his: BrowserWindow = { id: id(81), title: 'Reserve', url: 'https://lago.example/reserve', owner: 'pip', driver: 'pip', loading: false }

/** Stands in for Chrome. Each watched window sends one plain picture of 800 by 500. */
async function chrome(page: Page, server: Server, windows: BrowserWindow[]) {
  server.replies.set('GET /v1/chat/browser', { enabled: true })
  const got: BrowserCommand[] = [], jpeg = Buffer.from(await page.evaluate(() => {
    const c = document.createElement('canvas')
    Object.assign(c, { width: 800, height: 500 })
    const g = c.getContext('2d')!
    g.fillStyle = '#dfe9e4'
    g.fillRect(0, 0, 800, 500)
    return c.toDataURL('image/jpeg').split(',')[1]!
  }), 'base64')
  const head = Buffer.alloc(4)
  head.writeUInt16BE(800, 0)
  head.writeUInt16BE(500, 2)
  let socket: WebSocketRoute | undefined
  const tell = (e: BrowserEvent) => socket!.send(JSON.stringify(e))
  await page.routeWebSocket('**/v1/chat/browser/socket', (s) => {
    socket = s
    s.onMessage((raw) => {
      if (raw === session.session) return tell({ type: 'state', windows })
      const m = JSON.parse(String(raw)) as BrowserCommand
      got.push(m)
      if (m.type === 'watch') {
        tell({ type: 'steps', window: m.window, steps: [] })
        s.send(Buffer.concat([head, jpeg]))
      }
      if (m.type === 'take') tell({ type: 'state', windows: windows.map((w) => ({ ...w, driver: 'you' as const })) })
    })
  })
  return { got, tell, of: <T extends BrowserCommand['type']>(type: T) => got.filter((m) => m.type === type) }
}

test('only the owner’s takeover allows input', async ({ page, server, open }) => {
  const remote = await chrome(page, server, [his])
  await open()
  await page.getByRole('button', { name: 'Browser', exact: true }).click()
  await expect(page.locator('.browse canvas')).toBeVisible()
  const picture = (await page.locator('.browse canvas').boundingBox())!
  await page.mouse.click(picture.x + 50, picture.y + 50)
  await page.keyboard.type('Hi')
  await page.getByRole('button', { name: 'Take over' }).click()
  await expect(page.getByRole('button', { name: 'Hand back to Pip' })).toBeVisible()
  // Nothing from before the takeover arrived.
  expect(remote.got.filter((m) => m.type === 'pointer' || m.type === 'key')).toEqual([])
  await page.mouse.click(picture.x + 50, picture.y + 50)
  await expect.poll(() => remote.of('pointer').length).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Hand back to Pip' }).click()
  await expect.poll(() => remote.of('give').length).toBe(1)
})

const card = 'Reserve a table at Trattoria Lago'
function waiting(form: object) {
  const v = structuredClone(browserReply) as any
  v.workspace.browserWork = [{ ...browserWork('waiting', 'Needs your details for lago.example'), title: card, form }]
  return v
}

test('the owner fills in a form that Pip never sees, and it is sent only once', async ({ page, server, open }) => {
  const path = `POST /v1/chat/browser/runs/${id(110)}/form`
  server.replies.set('chat.history', waiting({ ...reservation, secure: false }))
  await open()
  await page.getByRole('region', { name: card }).getByRole('button', { name: 'Review' }).click()
  const form = page.locator('dialog:has(.secure-form)')
  await expect(form).toContainText('Pip can’t see this, and it isn’t saved here')
  await expect(form).toContainText('isn’t encrypted')
  await form.getByRole('button', { name: 'Confirm' }).click()
  expect(server.sent(path)).toEqual([])
  await form.getByLabel('First and last name').fill('Nora Keller')
  await form.getByLabel('Phone').fill('+41 79 555 01 23')
  await form.getByLabel('I accept the house rules').check()
  // Return goes on to the next field. Only the button sends.
  await form.getByLabel('Phone').press('Enter')
  await expect(form.getByLabel('Occasion')).toBeFocused()
  expect(server.sent(path)).toEqual([])
  await form.getByLabel('Occasion').selectOption('Birthday')
  // A refresh of the chat behind it leaves the form alone.
  await server.changed()
  await expect(form.getByLabel('Phone')).toHaveValue('+41 79 555 01 23')
  server.replies.set(path, { state: 'problem', message: 'The page doesn’t accept “Phone”.' })
  await form.getByRole('button', { name: 'Confirm' }).click()
  await expect(form.getByRole('alert')).toContainText('doesn’t accept “Phone”')
  // Without an answer it may have worked, so it is not offered again.
  server.replies.set(path, Error('502 gateway'))
  await form.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.locator('#notice')).toContainText('No answer yet. Check the card.')
  await expect(form).toBeHidden()
  const answer = { form: reservation.id, values: { f1: 'Nora Keller', f2: '+41 79 555 01 23', f3: 'Birthday', f4: 'yes' } }
  expect(server.sent(path)).toEqual([answer, answer])
  // Nothing of it stays anywhere else. The browser clears a closed form a moment later.
  expect(JSON.stringify(server.calls.filter((c) => c.via !== path))).not.toContain('Keller')
  await expect.poll(() => page.evaluate(() => document.documentElement.outerHTML + JSON.stringify({ ...localStorage, ...sessionStorage }) + [...document.querySelectorAll('input,textarea')].map((e) => (e as HTMLInputElement).value))).not.toContain('Keller')
})

test('declining names the form that was reviewed, and a form that changed can’t be confirmed', async ({ page, server, open }) => {
  const path = `POST /v1/chat/browser/runs/${id(110)}/decide`, first = waiting({ ...reservation, fields: [] })
  first.capabilities = { ...first.capabilities, features: ['browserDecisions'] }
  server.replies.set('chat.history', first)
  await open()
  const review = page.getByRole('region', { name: card }).getByRole('button', { name: 'Review' }), form = page.locator('dialog:has(.secure-form)')
  await review.click()
  await expect(form).toContainText('Presses “Reserve now” once.')
  const second = structuredClone(first)
  Object.assign(second.workspace.browserWork[0].form, { id: id(113), button: 'Reserve for CHF 50' })
  server.replies.set('chat.history', second)
  await server.changed()
  await expect(form).toBeHidden()
  await expect(page.locator('#notice')).toContainText('nothing was sent')
  await review.click()
  server.replies.set(path, { state: 'sent' })
  await form.getByRole('button', { name: 'Decline' }).click()
  await expect(form).toBeHidden()
  expect(server.sent(path)).toEqual([{ action: 'decline', form: id(113) }])
  expect(server.sent(`POST /v1/chat/browser/runs/${id(110)}/form`)).toEqual([])
})
