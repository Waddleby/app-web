import { approval, browserReply, browserWork, chatId, history, id, now, railTopic } from './fixtures'
import { appears, expect, type Server, test } from './server'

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

/** Main Chat with a message that Pip works on, and optionally a job in the browser. */
function working(job = false) {
  const page = structuredClone(job ? browserReply : history) as any
  page.messages.push({ id: id(24), seq: 44, rev: 1, author: 'owner', state: 'running', createdAt: now, body: 'Any mail about Friday?' })
  if (job) {
    const work = browserWork('working', 'Looking for a table on Friday')
    page.workspace.browserWork = [work]
    page.workspace.work = [...(page.workspace.work ?? []), { id: work.id, topicId: chatId, kind: 'browser' }]
  }
  return page
}
const progress = (server: Server, frame: object) => { for (const s of server.sockets) s.send(JSON.stringify(frame)) }

for (const load of ['slow', 'failing']) for (const shows of ['step', 'job', 'dots']) test(`no ${shows} of the last chat stays during a ${load} load`, async ({ page, server, open }) => {
  const main = working(shows === 'job'), step = page.locator('#who-step'), dots = page.locator('.typing'), spoken = page.locator('.reply-status').first()
  if (shows === 'job') main.messages.pop()
  const missing = () => load === 'slow' ? null : Error('500 fixture')
  server.replies.set('chat.history', (q: { scope: string }) => q.scope === railTopic ? missing() : main)
  await open()
  await expect.poll(() => server.sockets.length).toBeGreaterThan(0)
  if (shows !== 'job') progress(server, { event: 'chat.preview', replyTo: id(24), text: '', phase: shows === 'dots' ? 'writing' : 'reading', activity: shows === 'dots' ? undefined : 'mail' })
  if (shows === 'dots') await expect(dots).toBeVisible()
  else await appears(page, step.getByText(shows === 'job' ? 'Looking for a table on Friday' : 'Reading your mail'))
  if (shows === 'step') await expect(spoken).toHaveText('Pip: Reading your mail')
  server.replies.set('GET /v1/chat', missing())
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  for (const seconds of [0, 1, 3]) {
    await page.clock.runFor(seconds * 1000)
    await expect(page.locator('.has-step')).toHaveCount(0)
    await expect(step).toHaveText('')
    await expect(dots).toHaveCount(0)
    await expect(spoken).toHaveText('')
  }
})

test('dots show only while Pip writes, and nothing takes their place before the reply', async ({ page, server, open }) => {
  const main = working(), step = page.locator('.has-step #who-step'), dots = page.locator('.typing'), spoken = page.locator('.reply-status').first()
  server.replies.set('chat.history', main)
  await open()
  await expect.poll(() => server.sockets.length).toBeGreaterThan(0)
  progress(server, { event: 'chat.preview', replyTo: id(24), text: '', phase: 'reading', activity: 'mail' })
  await appears(page, step.getByText('Reading your mail'))
  await expect(dots).toHaveCount(0)
  progress(server, { event: 'chat.preview', replyTo: id(24), text: '', phase: 'writing' })
  await expect(dots).toBeVisible()
  await expect(dots).toHaveText('')
  await expect(step).toHaveCount(0)
  await expect(spoken).toHaveText('')
  progress(server, { event: 'chat.preview', replyTo: id(24), text: '', phase: 'finishing' })
  await expect(dots).toBeVisible()
  // One frame ends this reply and the next one says that no reply runs. The page still shows the message as running.
  progress(server, { event: 'chat.preview', replyTo: id(24), text: '' })
  progress(server, { event: 'chat.preview.clear' })
  await expect(dots).toHaveCount(0)
  await page.clock.runFor(4000)
  await expect(step).toHaveCount(0)
  await expect(spoken).toHaveText('')
  // The same turn can go on after all.
  progress(server, { event: 'chat.preview', replyTo: id(24), text: '', phase: 'reading', activity: 'calendar' })
  await appears(page, step.getByText('Reading your calendar'))
})
