import type { Page, Route } from '@playwright/test'
import { approval, chatId, history, id, now, railTopic, session } from './fixtures'
import { appears, expect, type Server, test } from './stub'

const composer = 'Message Pip'
const decide = 'POST /v1/chat/prompts'

test('a reply that fails keeps the draft and retries the same command', async ({ page, server, open }) => {
  await open()
  await expect(page.getByText('leaves platform 7')).toBeVisible()
  const input = page.getByLabel(composer)
  server.replies.set('chat.send', Error('work_busy'))
  await input.fill('Book the garden room')
  await input.press('Enter')
  await expect(page.locator('#notice')).toHaveText('Still busy. Try again in a moment.')
  await expect(input).toHaveText('Book the garden room')
  server.replies.delete('chat.send')
  await input.press('Enter')
  await expect(input).toHaveText('')
  const [first, second] = server.sent('chat.send')
  expect(first).toEqual({ chatId, mode: 'codex', body: 'Book the garden room', commandId: expect.any(String) })
  expect(second).toEqual(first)
})

test('while the socket is away, messages and decisions go over HTTP', async ({ page, server, open }) => {
  await open()
  await page.getByLabel(composer).fill('Still there?')
  server.drop()
  await expect(page.locator('.sync')).toHaveText('Reconnecting…')
  await page.getByLabel('Send message').click()
  await expect.poll(() => server.sent('POST /v1/chat')).toEqual([{ body: 'Still there?', commandId: expect.any(String) }])
  await expect(page.getByLabel(composer)).toHaveText('')
  await page.getByRole('button', { name: 'Review Send email' }).click()
  await page.locator('.stage').getByRole('button', { name: 'Don’t send' }).click()
  await expect.poll(() => server.sent(decide)).toMatchObject([{ decisions: [{ id: approval.id, action: 'decline' }] }])
})

test('a message and its draft stay with their topic', async ({ page, server, open }) => {
  await open()
  const input = page.getByLabel(composer)
  await input.fill('Main draft')
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await expect(input).toHaveText('')
  await input.fill('Is it direct?')
  await input.press('Enter')
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ chatId, topicId: railTopic, body: 'Is it direct?' }])
  await page.getByRole('button', { name: 'Back to Pip' }).click()
  await expect(input).toHaveText('Main draft')
})

test('a message about a task goes to its own conversation and survives a failure', async ({ page, server, open }) => {
  await open('#tasks')
  const stage = page.locator('.stage'), field = stage.getByLabel('Tell Pip about this task')
  await page.locator('.pane summary', { hasText: 'To do' }).click()
  await page.locator('.pane .work-row button', { hasText: 'Compare seat' }).click()
  await field.fill('Only window seats')
  server.replies.set('chat.send', Error('busy'))
  await stage.getByLabel('Send to this task').click()
  await expect(stage.getByRole('status')).toContainText('Not sent.')
  await expect(field).toHaveValue('Only window seats')
  server.replies.delete('chat.send')
  // A refresh redraws the page without touching what was typed.
  await server.changed()
  await expect(field).toHaveValue('Only window seats')
  await field.press('Enter')
  await expect(stage.getByRole('status')).toContainText('Pip answers in Rail trip')
  const [first, second] = server.sent('chat.send')
  expect(first).toMatchObject({ topicId: railTopic, body: 'About “Compare seat reservations”: Only window seats' })
  expect(second).toEqual(first) // The same command, so it cannot arrive twice.
  await expect(field).toHaveValue('')
})

test('a document is edited where it is read and keeps its draft', async ({ page, server, open }) => {
  const stage = page.locator('.stage')
  await open()
  await page.getByRole('button', { name: /Packing list/ }).click()
  await expect(stage.getByRole('heading', { name: 'Packing list' })).toBeVisible()
  await stage.getByRole('button', { name: 'Edit', exact: true }).click()
  const text = stage.getByLabel('Text of Packing list')
  await text.fill('Socks and shirts')
  server.replies.set('work.change', Error('work_busy'))
  await stage.getByRole('button', { name: 'Save version' }).click()
  await expect(stage.getByText('Your draft is safe.')).toBeVisible()
  await expect(text).toHaveValue('Socks and shirts')
  // Reading the original or another chat does not lose it.
  await stage.getByRole('button', { name: 'Back to reading' }).click()
  await expect(stage.getByRole('row', { name: 'Socks 4' })).toBeVisible()
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await expect(page.getByRole('heading', { name: 'Chat with Pip' })).toBeVisible()
  await stage.getByRole('button', { name: 'Resume draft' }).click()
  await expect(text).toHaveValue('Socks and shirts')
  server.replies.delete('work.change')
  await stage.getByRole('button', { name: 'Save version' }).click()
  await expect(stage.locator('.reading')).toBeVisible()
  expect(server.sent('work.change').at(-1)).toMatchObject({ action: 'edit_document', rev: 2, answer: 'Socks and shirts' })
})

test('a side question stays out of the conversation until it is kept', async ({ page, server, open }) => {
  await open()
  const input = page.getByLabel('Message Pip')
  await input.fill('/btw which platform was it?')
  await input.press('Enter')
  const panel = page.getByRole('complementary', { name: 'Side question' })
  await appears(page, panel.getByText('Platform 7, as before.'))
  await expect(input).toHaveText('')
  const url = server.calls.find((c) => /^POST .*\/side\//.test(c.via))!.via
  expect(server.sent(url)).toEqual([{ id: expect.any(String), body: 'which platform was it?' }])
  expect(server.sent('chat.send')).toEqual([])
  await panel.getByRole('button', { name: 'Keep in chat' }).click()
  await expect(panel.getByRole('button', { name: 'Added to chat' })).toBeDisabled()
  expect(server.sent(url + '/keep')).toEqual([{ id: server.sent(url)[0]!.id }])
})

test('an approval shows what it sends, keeps a change and runs only when approved', async ({ page, server, open }) => {
  await open('#today')
  const stage = page.locator('.stage'), pane = page.locator('.pane')
  await pane.getByRole('button', { name: 'Review Send email' }).click()
  for (const text of ['Gmail · Studio', 'lea@studio.example', 'lake.hotel@example.org', 'Garden room on Friday', 'Sends one message. Pip does this once, exactly as shown.', 'Waits until 12:00'])
    await expect(stage.getByText(text, { exact: true })).toBeVisible()
  await stage.getByText('Exact request').click()
  await expect(stage.getByText('send_message')).toBeVisible()
  const message = stage.getByLabel('Message')
  await message.fill('Is the garden room free on Friday and Saturday?')
  // The conversation keeps working, and a refresh keeps the changed text.
  await page.getByLabel(composer).fill('Thanks')
  await server.changed()
  await expect(message).toHaveValue('Is the garden room free on Friday and Saturday?')
  await stage.getByLabel('Close without deciding').click()
  await expect(stage).toBeHidden()
  expect(server.sent(decide)).toEqual([])
  await pane.getByRole('button', { name: 'Review Send email' }).click()
  await expect(message).toHaveValue('Is the garden room free on Friday and Saturday?')
  await expect(page.getByLabel(composer)).toHaveText('Thanks')
  await stage.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.locator('#notice')).toHaveText('Sent at 11:00')
  await expect(stage).toBeHidden()
  await expect(pane.getByRole('button', { name: 'Review Send email' })).toHaveCount(0)
  expect(server.sent(decide)).toEqual([{ commandId: expect.any(String), decisions: [{ id: approval.id, action: 'approve', text: 'Is the garden room free on Friday and Saturday?' }] }])
})

test('files arrive whole before their message, and a PDF is read here', async ({ page, server, open }) => {
  server.replies.set('file.put', {})
  await open()
  const input = page.getByLabel(composer), attach = page.locator('input[type=file]')
  await attach.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.alloc(70000, 'a') })
  await input.press('Enter')
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ file: { kind: 'text', name: 'notes.txt', size: 70000 } }])
  expect(server.sent('file.put').map((p) => [p.part, Buffer.from(p.data, 'base64').length])).toEqual([[0, 65536], [1, 4464]])
  expect(server.calls.findLastIndex((c) => c.via === 'file.put')).toBeLessThan(server.calls.findIndex((c) => c.via === 'chat.send'))
  // Pip gets the text of a PDF from this page.
  const text = 'BT /F1 24 Tf 40 100 Td (Platform 7) Tj ET'
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${text.length}>>stream\n${text}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
  const pdf = '%PDF-1.4\n' + objects.map((o, i) => `${i + 1} 0 obj${o}endobj\n`).join('') + 'trailer<</Root 1 0 R/Size 6>>'
  await attach.setInputFiles({ name: 'ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf) })
  await input.press('Enter')
  await expect.poll(() => server.sent('chat.send').length).toBe(2)
  const preview = server.sent('file.put').find((p) => p.preview)
  expect(Buffer.from(preview!.data, 'base64').toString()).toContain('Platform 7')
})

test('images from a failed send are kept, and sent once', async ({ page, server, open }) => {
  server.replies.set('file.put', {})
  const several = { ...history, capabilities: { ...history.capabilities, features: [...history.capabilities.features, 'multipleImages'] } }
  for (const way of ['chat.history', 'GET /v1/chat']) server.replies.set(way, several) // The page loads over HTTP first.
  await open()
  const dot = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  await page.locator('input[type=file]').setInputFiles(['room.png', 'plan.png'].map((name) => ({ name, mimeType: 'image/png', buffer: dot })))
  const input = page.getByLabel(composer), tray = page.locator('.attached-image')
  server.replies.set('chat.send', Error('work_busy'))
  await input.press('Enter')
  await expect(page.locator('#notice')).toHaveText('Still busy. Try again in a moment.')
  await expect(tray).toHaveCount(2)
  server.replies.delete('chat.send')
  await input.press('Enter')
  await expect(tray).toHaveCount(0)
  const [first, second] = server.sent('chat.send')
  expect(second).toEqual(first)
  expect(first).toMatchObject({ file: { name: 'room.png' }, moreImages: [{ name: 'plan.png' }] })
  expect([...new Set(server.sent('file.put').map((p) => p.id))]).toEqual([first!.commandId, first!.moreImages[0].id])
})

for (const load of ['slow', 'failing']) test(`the step of the last chat goes during a ${load} load`, async ({ page, server, open }) => {
  const asked = { id: id(24), seq: 44, rev: 1, author: 'owner', state: 'running', createdAt: now, body: 'Any mail about Friday?' }
  const missing = load === 'slow' ? null : Error('500 fixture')
  server.replies.set('chat.history', (q: { scope: string }) => q.scope === railTopic ? missing : { ...history, messages: [...history.messages, asked] })
  await open()
  // The first page can load over HTTP, before the socket is ready.
  server.replies.set('GET /v1/chat', missing)
  for (const s of server.sockets) s.send(JSON.stringify({ event: 'chat.preview', replyTo: asked.id, text: '', phase: 'reading', activity: 'mail' }))
  const step = page.locator('#who-step'), spoken = page.getByRole('status').filter({ hasText: 'Reading your mail' })
  await appears(page, step.getByText('Reading your mail'))
  await expect(spoken).toHaveCount(1)
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await page.clock.runFor(3000)
  await expect(step).toHaveText('')
  await expect(spoken).toHaveCount(0)
})

test('an update keeps the sign-in and a message without an answer, and the tab stores only a code', async ({ page, server, open }) => {
  let kept = ''
  server.replies.set('POST /v1/settings/handover', (body: { text: string }) => { kept = body.text; return { code: 'one-time' } })
  server.replies.set('POST /v1/settings/handover/claim', () => ({ session: session.session, text: kept }))
  // The server got the message, but its answer was lost.
  server.replies.set('chat.send', Error('503 lost'))
  await page.route('**/version.json', (route) => route.fulfill({ json: { version: 'next', contract: '1.16.0', needs: '1.12.0' } }))
  await open()
  await page.getByLabel(composer).fill('Only for Jo')
  await page.keyboard.press('Enter')
  await expect(page.locator('#notice')).toBeVisible()
  // What the new page finds before the app runs.
  await page.addInitScript(() => { (window as any).left = JSON.stringify({ ...sessionStorage }) })
  await page.locator('#update').getByRole('button', { name: 'Update' }).click()
  await page.waitForFunction(() => (window as any).left)
  expect(await page.evaluate(() => (window as any).left)).toBe('{"waddleby.update":"one-time"}')
  await expect(page.getByLabel(composer)).toHaveText('Only for Jo')
  expect(server.sent('POST /v1/settings/login')).toHaveLength(1)
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0)

  server.replies.delete('chat.send')
  await page.getByLabel(composer).press('Enter')
  await expect.poll(() => server.sent('chat.send').length).toBe(2)
  const [first, second] = server.sent('chat.send')
  expect(second).toEqual(first) // The same command, so the server never runs it twice.
})

test('nothing can be sent or typed while an update waits for the server', async ({ page, server, open }) => {
  let kept = '', answer = () => {}
  const slow = new Promise<void>((done) => { answer = done })
  await page.route('**/version.json', (route) => route.fulfill({ json: { version: 'next', contract: '1.16.0', needs: '1.12.0' } }))
  await open()
  await page.route('**/v1/settings/handover', async (route) => {
    kept = route.request().postDataJSON().text
    await slow
    await route.fulfill({ json: { code: 'one-time' } })
  })
  server.replies.set('POST /v1/settings/handover/claim', () => ({ session: session.session, text: kept }))
  await page.getByLabel(composer).fill('Only once')
  await page.addInitScript(() => { (window as any).fresh = true })
  await page.locator('#update').getByRole('button', { name: 'Update' }).click()
  await expect.poll(() => kept).toContain('Only once')
  await page.locator('[contenteditable]').last().evaluate((field: HTMLElement) => field.focus())
  await page.keyboard.type(' and more')
  await page.keyboard.press('Enter')
  answer()
  await page.waitForFunction(() => (window as any).fresh)
  await expect(page.getByLabel(composer)).toHaveText('Only once')
  expect(server.sent('chat.send')).toEqual([])
})

/** Starts an update with a message that is not sent yet. `reload` answers the request for the new page. */
async function updateWith(page: Page, server: Server, open: () => Promise<unknown>, reload: (route: Route) => unknown) {
  let kept = ''
  server.replies.set('POST /v1/settings/handover', (body: { text: string }) => { kept = body.text; return { code: 'one-time' } })
  server.replies.set('POST /v1/settings/handover/claim', () => ({ session: session.session, text: kept }))
  await page.route('**/version.json', (route) => route.fulfill({ json: { version: 'next', contract: '1.16.0', needs: '1.12.0' } }))
  await open()
  await page.getByLabel(composer).fill('Not sent yet')
  await page.addInitScript(() => { (window as any).fresh = true })
  await page.route((url) => url.pathname === '/', reload)
  await page.locator('#update').getByRole('button', { name: 'Update' }).click()
}

// Playwright cannot reach a page or its clock while the next one loads, so these take real time.
test('an update survives a page that takes 7 seconds', async ({ page, server, open }) => {
  // oxlint-disable-next-line no-restricted-globals
  await updateWith(page, server, open, async (route) => { await new Promise((done) => setTimeout(done, 7000)); await route.continue() })
  await page.waitForFunction(() => (window as any).fresh)
  await expect(page.getByLabel(composer)).toHaveText('Not sent yet')
  expect(server.sent('POST /v1/settings/login')).toHaveLength(1)
})

test('if the new page never comes, the old one goes on with everything', async ({ page, server, open }) => {
  const asked = page.waitForRequest((request) => request.isNavigationRequest() && server.sent('POST /v1/settings/handover').length > 0)
  await updateWith(page, server, open, () => {})
  await asked
  await expect(page.locator('body')).toHaveJSProperty('inert', false, { timeout: 18000 })
  await expect(page.getByLabel(composer)).toHaveText('Not sent yet')
  expect(await page.evaluate(() => [(window as any).fresh ?? 'old', sessionStorage.length])).toEqual(['old', 0])
  await page.getByLabel(composer).press('Enter')
  await expect.poll(() => server.sent('chat.send').length).toBe(1)
})

test('an update gives up if the server never answers', async ({ page, server, open }) => {
  await page.route('**/v1/settings/handover', () => {})
  await updateWith(page, server, open, (route) => route.continue())
  await expect(page.locator('#notice')).toContainText('The server didn’t answer', { timeout: 12000 })
  await expect(page.locator('body')).toHaveJSProperty('inert', false)
  await expect(page.getByLabel(composer)).toHaveText('Not sent yet')
  expect(await page.evaluate(() => (window as any).fresh)).toBeUndefined()
})

test('a version that this server cannot run is not offered', async ({ page, open }) => {
  await page.route('**/version.json', (route) => route.fulfill({ json: { version: 'next', contract: '1.99.0', needs: '1.99.0' } }))
  const looked = page.waitForResponse('**/version.json') // It looks once the socket is ready.
  await open()
  await (await looked).finished()
  await page.evaluate(() => new Promise(requestAnimationFrame))
  await expect(page.locator('#update')).toHaveCount(0)
})
