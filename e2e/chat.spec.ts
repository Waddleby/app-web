import { approval, browserReply, browserRun, browserWork, chatId, codeReply, codingPrompt, dealsReply, dealsTable, history, homeReply, id, picturesReply, questionReply, railTopic, threadReply } from './fixtures'
import { expect, test } from './server'

const composer = 'Message Pip'
const decide = 'POST /v1/chat/prompts'

test('signing in opens Main Chat @phone', async ({ page, open, look }) => {
  await open()
  await expect(page.getByText('leaves platform 7')).toBeVisible()
  await expect(page.locator('.bubble strong', { hasText: '08:02' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'https://example.org/trains' })).toHaveAttribute('rel', 'noopener noreferrer')
  await look('chat')
})

test('a table in a reply scrolls by itself @phone', async ({ page, server, open, look }) => {
  server.replies.set('chat.history', dealsReply)
  await open()
  const table = page.locator('.bubble').getByRole('table')
  await expect(table.getByRole('columnheader')).toHaveText(['Product and direct link', 'Deal (CHF)', 'Comparison (CHF)', 'Discount', 'Stock left', 'Time left'])
  await expect(table.getByRole('row')).toHaveCount(7)
  await expect(table.getByRole('link', { name: 'Furber Festa, 4 people' })).toHaveAttribute('href', 'https://deals.example/festa-4')
  await expect(page.locator('.bubble', { has: page.locator('table') })).not.toContainText('|')
  // The page and the conversation keep their width. Only the table moves.
  const wide = (selector: string) => page.locator(selector).first().evaluate((n) => n.scrollWidth - n.clientWidth)
  expect(await wide('html')).toBe(0)
  expect(await wide('.room-scroll')).toBe(0)
  if (page.viewportSize()!.width < 600) expect(await wide('.table-frame')).toBeGreaterThan(0)
  await look('reply-table')
  await page.getByRole('group', { name: 'Table' }).focus()
  await page.keyboard.press('Tab')
  await expect(table.getByRole('link').first()).toBeFocused()
})

test('tables in a report, its thread and a side answer stay in their place @phone', async ({ page, server, open }) => {
  const w = { ...browserWork('done', 'Done'), title: 'Deals of the day', seconds: 250 }, run = { ...browserRun, title: w.title, steps: [], messages: [
    { author: 'pip', body: 'First look:\n\n' + dealsTable, at: '2031-05-03T08:51:00Z' }, { author: 'you', body: 'a | b\n--- | ---', at: '2031-05-03T08:52:00Z' }, { author: 'pip', body: 'All deals:\n\n' + dealsTable, at: '2031-05-03T09:10:00Z' }] }
  server.replies.set('chat.history', { ...history, messages: [{ id: id(118), seq: 90, author: 'assistant', body: 'Seven deals are active.', createdAt: '2031-05-03T09:10:00Z', browsed: w }] })
  server.replies.set(`GET /v1/chat/browser/runs/${w.id}`, run)
  server.sideAnswer = { state: 'done', answer: 'These:\n\n' + dealsTable }
  await open()
  await page.locator(`#message-${id(118)} .session-head`).click()
  const replay = page.locator('.replay')
  await expect(replay.getByRole('table')).toHaveCount(2)
  await expect(replay.locator('.is-you')).toContainText('a | b')
  const inside = (selector: string) => page.locator(selector).evaluateAll((all) => all.every((n) => n.getBoundingClientRect().right <= innerWidth && n.scrollWidth - n.clientWidth <= 0))
  expect(await inside('html, .stage-body, .replay')).toBe(true)
  await page.locator('.stage').getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Ask on the side' }).click()
  const side = page.getByRole('complementary', { name: 'Side question' })
  await side.getByLabel('Ask on the side').fill('Which deals are there?')
  await side.getByLabel('Ask on the side').press('Enter')
  await expect(side.getByRole('table')).toBeVisible()
  expect(await inside('html, .side-chat-log')).toBe(true)
})

test('a reply that fails keeps the draft and retries the same command', async ({ page, server, open }) => {
  await open()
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

test('drafts stay with their conversation', async ({ page, open }) => {
  await open()
  await page.getByLabel(composer).fill('Main draft')
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await expect(page.getByLabel(composer)).toHaveText('')
  await page.getByLabel(composer).fill('Rail draft')
  await page.getByRole('button', { name: 'Back to Pip' }).click()
  await expect(page.getByLabel(composer)).toHaveText('Main draft')
})

test('an approval shows what it sends, keeps a change and runs only when approved @phone', async ({ page, server, open, look }) => {
  await open('#today')
  const stage = page.locator('.stage'), pane = page.locator('.pane')
  await pane.getByRole('button', { name: 'Review Send email' }).click()
  for (const text of ['Gmail · Studio', 'lea@studio.example', 'lake.hotel@example.org', 'Garden room on Friday', 'Sends one message. Pip does this once, exactly as shown.', 'Expires at 12:00'])
    await expect(stage.getByText(text, { exact: true })).toBeVisible()
  await stage.getByText('Exact request').click()
  await expect(stage.getByText('send_message')).toBeVisible()
  await stage.getByText('Exact request').click()
  await look('review')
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

test('a memory from a reply can be corrected in place', async ({ page, server, open }) => {
  const note = { id: id(72), ref: 'n3', category: 'delivery', origin: 'assistant', revision: 6, observed: '2031-05-03T08:01:00Z', expires: '2031-05-05T22:00:00Z', body: 'Hold studio updates until Monday', after: 0, savedBy: id(21) }
  const reply = history.messages.find((m) => m.id === id(21))!
  server.replies.set('chat.history', { ...history, memory: { ...history.memory, notes: [...history.memory.notes, note] }, messages: history.messages.map((m) => (m === reply ? { ...m, memoriesSaved: 1 } : m)) })
  await open()
  await page.getByRole('button', { name: '1 memory saved' }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('textbox', { name: 'Edit memory' }).fill('Hold routine studio updates until Monday')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(() => server.sent('memory.change')).toMatchObject([{ chatId, version: 5, action: 'edit', id: note.id, category: 'delivery', body: 'Hold routine studio updates until Monday' }])
})

test('a workflow needs two complete steps', async ({ page, server, open }) => {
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
  await start.click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'workflow', status: 'start', target: railTopic }])
  expect(JSON.parse(server.sent('work.change')[0]!.answer)).toMatchObject([1, 2].map((n) => ({ tool: 'send_message', detail: 'Step ' + n })))
})

test('a coding thread shows its newest state and opens where the device can @phone', async ({ page, server, open }, info) => {
  server.replies.set('chat.history', threadReply)
  await open()
  const card = page.getByRole('region', { name: 'Speed up booking search' }), link = card.getByRole('link', { name: 'Answer in T3 Code' })
  await expect(card.getByText('Needs your answer')).toBeVisible()
  if (info.project.name === 'phone') return expect(link).toHaveAttribute('href', 'https://app.t3.codes/threads/studio/mcp%3A1')
  await expect(link).toHaveAttribute('href', 't3code://threads/studio/mcp%3A1')
  // Nothing takes the focus here, as on a computer without the app.
  await link.click()
  await page.clock.runFor(2500)
  await expect(card.getByRole('link', { name: 'Use the web app' })).toHaveAttribute('href', 'https://app.t3.codes/studio/mcp%3A1')
})

test('an agent’s question stays in reach and can only be dismissed here', async ({ page, server, open }) => {
  const last = questionReply.messages.at(-1)!
  const later = Array.from({ length: 14 }, (_, i) => ({ ...last, id: id(800 + i), seq: last.seq + 1 + i, body: 'Something else we talked about, message ' + (i + 1), prompts: undefined }))
  server.replies.set('chat.history', { ...questionReply, messages: [...questionReply.messages, ...later] })
  await open()
  const bar = page.locator('.thread-waiting'), card = page.locator('.message .thread-request')
  await expect(bar).toContainText('Which build should the two test runs use?')
  await bar.getByRole('button', { name: 'Show' }).click()
  await expect(card).toBeInViewport()
  await expect(bar).toBeHidden()
  await expect(card.getByRole('button')).toHaveText(['Dismiss'])
  // The list of ongoing work has the same question. It must not add a second card here.
  await expect(page.locator('.message .work-card')).toHaveCount(0)
  await card.getByRole('button', { name: 'Dismiss' }).click()
  await expect(card.getByText('Dismissed here')).toBeVisible()
  expect(server.sent(decide)).toMatchObject([{ decisions: [{ id: codingPrompt.id, action: 'dismiss' }] }])
})

test('a login code can be copied until it disappears', async ({ page, server, open }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  server.replies.set('chat.history', codeReply)
  await open()
  const card = page.getByRole('region', { name: 'Login code' })
  await expect(card.getByText('482913')).toBeVisible()
  await card.getByRole('button', { name: 'Copy' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('482913')
  await page.clock.fastForward('15:00')
  await expect(card).toHaveCount(0)
})

test('readings and states are drawn', async ({ page, server, open, look }) => {
  server.replies.set('chat.history', homeReply)
  await open()
  await expect(page.getByRole('region', { name: 'Terrace door' })).toBeVisible()
  await look('home-widgets')
})

test('browser work keeps up, says when it needs the owner and can be replayed', async ({ page, server, open }) => {
  server.replies.set('chat.history', browserReply)
  await open()
  const card = page.getByRole('region', { name: 'Reserve a table at Trattoria Lago' })
  await expect(card.getByText('Needs you')).toBeVisible()
  // The message stays as it was. Only the job moved on.
  const done = structuredClone(browserReply) as any
  const work = { ...browserWork('done', 'Done'), title: 'Reserve a table at Trattoria Lago' }
  done.workspace.browserWork = [work]
  done.messages.push({ id: id(118), seq: 90, author: 'assistant', body: 'Your table is reserved for Friday at 19:00.', createdAt: '2031-05-03T09:10:00Z', browsed: { ...work, seconds: 250 } })
  server.replies.set('chat.history', done)
  await server.changed()
  // The card made way for one entry with the summary. It opens the report and what happened.
  await expect(card).toHaveCount(0)
  const result = page.locator(`#message-${id(118)}`)
  await expect(result).toContainText('Your table is reserved')
  await result.getByRole('button', { name: 'Reserve a table at Trattoria Lago, lago.example · 4 min' }).click()
  await expect(page.locator('.replay .reading')).toContainText('Cancelling is free until noon.')
  const steps = page.locator('.replay')
  await expect(steps.locator('.replay-bar p')).toHaveText('Shared 2 people with lago.example')
  await steps.getByRole('button', { name: 'Previous step' }).click()
  await expect(steps.locator('.replay-bar p')).toHaveText('Clicked 19:00')
  await expect(steps.locator('.browse-target')).toBeVisible()
  // What was said stands where it happened, and only here.
  await expect(steps.locator('.is-pip')).toContainText('Inside or on the terrace?')
  await expect(steps.locator('.is-you')).toContainText('On the terrace')
})

test('research is one entry with a summary that opens the whole report', async ({ page, server, open }) => {
  const view = structuredClone(browserReply) as any
  view.messages[1] = { ...view.messages[1], jobs: undefined, body: 'Take the 9:12 boat. It is the only one that arrives before ten.\n\nThe later boats stop in Weggis first.\n\nhttps://boats.example/times',
    scheduleLinks: [{ id: id(119), kind: 'research', cadence: 'once', delivery: true, detail: 'First boat to Vitznau on Saturday', outcome: 'delivered', topicId: chatId, when: '2031-05-03T08:30:00Z', searchQueries: ['boat Lucerne Vitznau Saturday'], sourceLinks: ['https://boats.example/times'], visitedSites: ['boats.example', 'lake.example'] }] }
  view.workspace.browserWork = []
  server.replies.set('chat.history', view)
  await open()
  const head = page.getByRole('button', { name: 'First boat to Vitznau on Saturday, 1 source · boats.example' }), entry = page.locator('.session')
  await expect(entry).toContainText('Take the 9:12 boat')
  await expect(entry).not.toContainText('Weggis')
  await head.click()
  await expect(page.locator('.stage')).toContainText('The later boats stop in Weggis first.')
})

test('a picture that failed to load can be tried again', async ({ page, server, open }) => {
  server.replies.set('chat.history', picturesReply)
  server.replies.set('file.get', () => Error('404 not_found'))
  await open()
  const card = page.getByRole('region', { name: 'Images from Rail trip' })
  await expect(card.getByText('Picture unavailable')).toBeVisible()
  server.replies.delete('file.get')
  await card.getByRole('button', { name: 'Try again' }).click()
  await expect(card.locator('.lead img')).toHaveAttribute('src', /^blob:/)
})
