import { approval, chatId, gatewaySettings, history, id, railTopic } from './fixtures'
import { expect, test } from './server'

const composer = 'Message Pip'

test('signing in opens Main Chat @phone', async ({ page, open, look }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await look('sign-in')
  await open()
  await expect(page.getByText('leaves platform 7')).toBeVisible()
  await expect(page.locator('.bubble strong', { hasText: '08:02' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'https://example.org/trains' })).toHaveAttribute('rel', 'noopener noreferrer')
  await look('chat')
})

test('a reply that fails keeps the draft and retries the same command', async ({ page, server, open }) => {
  await open()
  const input = page.getByLabel(composer)
  server.replies.set('chat.send', Error('work_busy'))
  await input.fill('Book the garden room')
  await input.press('Enter')
  await expect(page.locator('#notice')).toHaveText('Another operation is in progress. Try again shortly.')
  await expect(input).toHaveValue('Book the garden room')
  server.replies.delete('chat.send')
  await input.press('Enter')
  await expect(input).toHaveValue('')
  const [first, second] = server.sent('chat.send')
  expect(first).toEqual({ chatId, mode: 'codex', body: 'Book the garden room', commandId: expect.any(String) })
  expect(second).toEqual(first)
})

test('a dropped socket falls back to HTTP and keeps the message', async ({ page, server, open }) => {
  await open()
  await page.getByLabel(composer).fill('Still there?')
  server.drop()
  await expect(page.locator('.sync')).toHaveText('Reconnecting…')
  await page.getByLabel('Send message').click()
  await expect.poll(() => server.sent('POST /v1/chat')).toEqual([{ body: 'Still there?', commandId: expect.any(String) }])
  await expect(page.getByLabel(composer)).toHaveValue('')
})

test('drafts stay with their conversation', async ({ page, open }) => {
  await open()
  await page.getByLabel(composer).fill('Main draft')
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await expect(page.locator('.side')).toBeHidden()
  await expect(page.getByText('This conversation has its own tasks')).toBeVisible()
  await expect(page.getByLabel(composer)).toHaveValue('')
  await page.getByLabel(composer).fill('Rail draft')
  await page.getByRole('button', { name: 'Back to Pip' }).click()
  await expect(page.getByLabel(composer)).toHaveValue('Main draft')
})

test('an update keeps the answer being written', async ({ page, server, open }) => {
  await open()
  await page.getByRole('button', { name: 'Garden' }).click()
  const note = page.getByPlaceholder('Add a note (optional)')
  await note.fill('With a balcony')
  await server.changed()
  await expect(note).toHaveValue('With a balcony')
  await page.getByRole('button', { name: 'Send answer' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'answer', selections: ['1'], answer: 'With a balcony' }])
})

test('an external action is reviewed before it is approved', async ({ page, server, open, look }) => {
  server.replies.set('POST /v1/settings/gateway', { state: 'completed' })
  await open()
  await page.getByRole('button', { name: /Send email/ }).click()
  await expect(page.getByText('lake.hotel@example.org').first()).toBeVisible()
  await look('approval')
  await page.getByLabel('Close without deciding').click()
  expect(server.sent('POST /v1/settings/gateway')).toEqual([])
  await page.getByRole('button', { name: /Send email/ }).click()
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.locator('#notice')).toHaveText('Completed')
  expect(server.sent('POST /v1/settings/gateway')).toEqual([{ action: 'approve', id: approval.id }])
})

test('an approval stays beside the chat and closing it decides nothing @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  const reviews = structuredClone(gatewaySettings)
  Object.assign(reviews.reviews[0]!, { editField: 'body' })
  server.replies.set('GET /v1/settings/gateway', reviews)
  server.replies.set('POST /v1/settings/gateway', { state: 'completed' })
  await open('#today')
  const stage = page.locator('.stage'), pane = page.locator('.pane')
  await pane.getByRole('button', { name: /Send email/ }).click()
  await expect(stage.getByText('lake.hotel@example.org').first()).toBeVisible()
  await expect(stage.getByText('Gmail · Studio')).toBeVisible()
  await expect(pane).toBeHidden()
  await look('review')
  const message = stage.getByLabel('Message for Studio')
  await message.fill('Is the garden room free on Friday and Saturday?')
  // The conversation keeps working, and a refresh keeps the edited text.
  await page.getByLabel(composer).fill('Thanks')
  await server.changed()
  await expect(message).toHaveValue('Is the garden room free on Friday and Saturday?')
  await stage.getByLabel('Close without deciding').click()
  await expect(stage).toBeHidden()
  await expect(pane.getByText('Book the early train')).toBeVisible()
  expect(server.sent('POST /v1/settings/gateway')).toEqual([])
  await pane.getByRole('button', { name: /Send email/ }).click()
  await expect(message).toHaveValue('Is the garden room free on Friday and Saturday?')
  await expect(page.getByLabel(composer)).toHaveValue('Thanks')
  if (!phone) await expect(page.getByText('leaves platform 7')).toBeVisible()
  await stage.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.locator('#notice')).toHaveText('Completed')
  await expect(stage).toBeHidden()
  expect(server.sent('POST /v1/settings/gateway')).toEqual([{ action: 'decide', id: approval.id, decisions: [{ id: approval.id, action: 'approve', text: 'Is the garden room free on Friday and Saturday?' }] }])
})

test('an approval with an unknown outcome is not offered again', async ({ page, server, open }) => {
  server.replies.set('POST /v1/settings/gateway', Error('500'))
  await open()
  await page.getByRole('button', { name: /Send email/ }).click()
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.locator('.stage').getByText('Couldn’t confirm the outcome. Check the connected app before trying again.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0)
  expect(server.sent('POST /v1/settings/gateway')).toHaveLength(1)
})

test('a request handled on another device closes for review', async ({ page, server, open }) => {
  await open()
  await page.getByRole('button', { name: /Send email/ }).click()
  server.replies.set('chat.history', { ...history, approvals: [] })
  await server.changed()
  await expect(page.getByText('This request is no longer pending.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0)
})

test('conversation details list work, files and memory', async ({ page, open, look }) => {
  await open()
  await page.getByRole('button', { name: 'Conversation details' }).click()
  await expect(page.getByText('Water the plants')).toBeVisible()
  await look('inspector')
  await page.getByRole('button', { name: 'Documents' }).click()
  await expect(page.locator('.inspector-body').getByText('lease.pdf')).toBeVisible()
  await page.getByRole('button', { name: 'Memory' }).click()
  await expect(page.getByText('Prefers window seats')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.inspector-body')).toHaveCount(0)
})

test('closing a document returns to the conversation details @phone', async ({ page, open }) => {
  await open()
  await page.getByRole('button', { name: /conversation details/ }).click()
  await page.getByRole('button', { name: 'Documents' }).click()
  await page.locator('.inspector-body').getByText('Packing list').click()
  await expect(page.locator('.stage').getByRole('heading', { name: 'Packing list' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('.inspector-body').getByText('Packing list').click()
  if (test.info().project.name !== 'phone') return
  // Following a link out of it leads to the chat, not back to the details.
  await page.locator('.stage').getByRole('button', { name: /^In Main Chat/ }).click()
  await expect(page.locator('.stage')).toBeHidden()
  await expect(page.locator('.inspector-body')).toHaveCount(0)
  await expect(page.getByText('leaves platform 7')).toBeVisible()
})

test('memory can be corrected', async ({ page, server, open }) => {
  await open()
  await page.getByRole('button', { name: 'Conversation details' }).click()
  await page.getByRole('button', { name: 'Memory' }).click()
  await page.getByText('Prefers window seats').click()
  await page.getByRole('textbox', { name: 'Edit memory' }).fill('Prefers aisle seats')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect.poll(() => server.sent('memory.change')).toMatchObject([{ chatId, version: 5, action: 'edit', body: 'Prefers aisle seats', category: 'general' }])
})

test('a memory from a reply can be corrected in place', async ({ page, server, open }) => {
  const note = { id: id(72), ref: 'n3', category: 'delivery', origin: 'assistant', revision: 6, observed: '2031-05-03T08:01:00Z', expires: '2031-05-05T22:00:00Z', body: 'Hold studio updates until Monday', after: 0, savedBy: id(21) }
  const reply = history.messages.find((m) => m.id === id(21))!
  server.replies.set('chat.history', { ...history, memory: { ...history.memory, notes: [...history.memory.notes, note] }, messages: history.messages.map((m) => (m === reply ? { ...m, memoriesSaved: 1 } : m)) })
  await open()
  await page.getByRole('button', { name: '1 memory saved' }).click()
  await expect(page.getByText(/Delivery · Until/)).toBeVisible()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('textbox', { name: 'Edit memory' }).fill('Hold routine studio updates until Monday')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(() => server.sent('memory.change')).toMatchObject([{ action: 'edit', id: note.id, body: 'Hold routine studio updates until Monday' }])
})

test('a workflow needs two complete steps', async ({ page, server, open, look }) => {
  server.replies.set('apps.list', { apps: { items: [{ id: 'studio.gmail', revision: 'r1', title: 'Gmail', label: 'Studio', actions: ['send_message'], writes: ['send_message'] }] } })
  await open('#chat/' + railTopic)
  await page.getByRole('button', { name: 'Conversation details' }).click()
  await page.getByRole('button', { name: 'New workflow…' }).click()
  const start = page.getByRole('button', { name: 'Start workflow' })
  await expect(start).toBeDisabled()
  for (const n of [1, 2]) {
    await page.getByLabel('Action for step ' + n).selectOption({ index: 1 })
    await page.getByLabel('Instructions for step ' + n).fill('Step ' + n)
  }
  await look('workflow')
  await start.click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'workflow', status: 'start', target: railTopic }])
  expect(JSON.parse(server.sent('work.change')[0]!.answer)).toHaveLength(2)
})

test('the sidebar finds topics and stays open when kept @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  await open()
  await page.getByRole('button', { name: 'Chats' }).click()
  const side = page.locator('.side')
  await expect(side.getByRole('link', { name: 'Pip Needs you' })).toHaveAttribute('aria-current', 'page')
  await expect(side.getByRole('link', { name: 'Old lease' })).toHaveCount(0)
  await look('chats')
  const options = side.getByLabel('Topic options')
  await options.click()
  await expect(side.getByRole('button', { name: 'Archived' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(side.getByRole('button', { name: 'Archived' })).toBeHidden()
  await expect(side).toBeVisible()
  await options.click()
  await side.getByRole('button', { name: 'Archived' }).click()
  await expect(side.getByRole('link', { name: 'Old lease' })).toBeVisible()
  await options.click()
  await side.getByRole('button', { name: 'Search topics' }).click()
  await page.keyboard.type('garden')
  await expect(side.locator('.chats a')).toHaveText(['GGarden studio'])
  if (phone) return
  await options.click()
  await side.getByRole('button', { name: 'Keep this list open' }).click()
  await side.getByRole('link', { name: 'Garden studio' }).click()
  await expect(side).toBeVisible()
  server.calls.length = 0
  await open() // A fresh page on the same device.
  await expect(side).toBeVisible()
})
