import { agendaReply, approval, browserReply, browserRun, browserWork, chatId, codeReply, codingPrompt, dealsReply, dealsTable, history, homeReply, id, newerReply, picturesReply, placesReply, question, questionReply, railTopic, routeReply, threadReply, tripsReply, viewsReply, weatherReply } from './fixtures'
import { expect, test } from './server'

const composer = 'Message Pip'
const decide = 'POST /v1/chat/prompts'

test('signing in opens Main Chat @phone', async ({ page, open, look }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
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

test('a dropped socket falls back to HTTP and keeps the message', async ({ page, server, open }) => {
  await open()
  await page.getByLabel(composer).fill('Still there?')
  server.drop()
  await expect(page.locator('.sync')).toHaveText('Reconnecting…')
  await page.getByLabel('Send message').click()
  await expect.poll(() => server.sent('POST /v1/chat')).toEqual([{ body: 'Still there?', commandId: expect.any(String) }])
  await expect(page.getByLabel(composer)).toHaveText('')
})

test('drafts stay with their conversation', async ({ page, open }) => {
  await open()
  await page.getByLabel(composer).fill('Main draft')
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await expect(page.locator('.side')).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Chat with Pip' })).toBeVisible()
  await expect(page.getByLabel(composer)).toHaveText('')
  await page.getByLabel(composer).fill('Rail draft')
  await page.getByRole('button', { name: 'Back to Pip' }).click()
  await expect(page.getByLabel(composer)).toHaveText('Main draft')
})

test('an update keeps the answer being written', async ({ page, server, open }) => {
  await open()
  await page.locator('.poll-choice', { hasText: 'Garden' }).click()
  const note = page.getByPlaceholder('Add a note (optional)')
  await note.fill('With a balcony')
  await server.changed()
  await expect(note).toHaveValue('With a balcony')
  await page.getByRole('button', { name: 'Send answer' }).click()
  await expect.poll(() => server.sent(decide)).toEqual([{ commandId: expect.any(String), decisions: [{ id: question.id, action: 'answer', selections: ['1'], text: 'With a balcony' }] }])
  await expect(page.getByText('Garden With a balcony')).toBeVisible()
  await expect(note).toHaveCount(0)
  // An answer can be corrected, which is a new message about the old one.
  await page.getByRole('button', { name: 'Correct answer' }).click()
  await page.getByLabel(composer).fill('The loft after all')
  await page.getByLabel(composer).press('Enter')
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ correctionFor: question.id, quoteId: question.messageId }])
})

test('an approval is opened before it is approved', async ({ page, server, open }) => {
  await open()
  const row = page.locator('.room .prompt-row'), stage = page.locator('.stage')
  await row.getByRole('button', { name: 'Review Send email' }).click()
  for (const text of ['lea@studio.example', 'lake.hotel@example.org', 'Garden room on Friday', 'Sends one message. Pip does this once, exactly as shown.', 'Expires at 12:00']) await expect(stage.getByText(text, { exact: true })).toBeVisible()
  await expect(stage.getByText('send_message')).toBeHidden()
  await stage.getByText('Exact request').click()
  await expect(stage.getByText('send_message')).toBeVisible()
  await stage.getByLabel('Close without deciding').click()
  expect(server.sent(decide)).toEqual([])
  await row.getByRole('button', { name: 'Review Send email' }).click()
  await stage.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.locator('#notice')).toHaveText('Sent at 11:00')
  await expect(stage).toBeHidden()
  expect(server.sent(decide)).toEqual([{ commandId: expect.any(String), decisions: [{ id: approval.id, action: 'approve' }] }])
  // The row stays and says what happened.
  await expect(row).toContainText('Sent at 11:00')
  await expect(row.getByRole('button')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'For You, 2 waiting' })).toBeVisible()
})

test('an approval stays beside the chat and closing it decides nothing @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  await open('#today')
  const stage = page.locator('.stage'), pane = page.locator('.pane')
  await pane.getByRole('button', { name: 'Review Send email' }).click()
  await expect(stage.getByText('lake.hotel@example.org', { exact: true })).toBeVisible()
  await expect(stage.getByText('Gmail · Studio')).toBeVisible()
  await expect(pane).toBeHidden()
  await look('review')
  const message = stage.getByLabel('Message')
  await message.fill('Is the garden room free on Friday and Saturday?')
  // The conversation keeps working, and a refresh keeps the changed text.
  await page.getByLabel(composer).fill('Thanks')
  await server.changed()
  await expect(message).toHaveValue('Is the garden room free on Friday and Saturday?')
  await stage.getByLabel('Close without deciding').click()
  await expect(stage).toBeHidden()
  await expect(pane.getByText('Book the early train')).toBeVisible()
  expect(server.sent(decide)).toEqual([])
  await pane.getByRole('button', { name: 'Review Send email' }).click()
  await expect(message).toHaveValue('Is the garden room free on Friday and Saturday?')
  await expect(page.getByLabel(composer)).toHaveText('Thanks')
  if (!phone) await expect(page.getByText('leaves platform 7')).toBeVisible()
  await stage.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.locator('#notice')).toHaveText('Sent at 11:00')
  await expect(stage).toBeHidden()
  await expect(pane.getByRole('button', { name: 'Review Send email' })).toHaveCount(0)
  expect(server.sent(decide)).toMatchObject([{ decisions: [{ id: approval.id, action: 'approve', text: 'Is the garden room free on Friday and Saturday?' }] }])
})

test('an approval opens while the socket is away', async ({ page, server, open }) => {
  await open()
  server.drop()
  await expect(page.locator('.sync')).toHaveText('Reconnecting…')
  await page.getByRole('button', { name: 'Review Send email' }).click()
  await page.locator('.stage').getByRole('button', { name: 'Don’t send' }).click()
  await expect(page.locator('#notice')).toHaveText('Not sent')
  expect(server.sent('GET /v1/chat/prompts/' + approval.id)).toHaveLength(1)
})

test('an approval settled on another device closes for review', async ({ page, server, open }) => {
  await open()
  const stage = page.locator('.stage')
  await page.getByRole('button', { name: 'Review Send email' }).click()
  await expect(stage.getByRole('button', { name: 'Send', exact: true })).toBeVisible()
  // The click and the news cross on the way.
  server.settled.set(approval.id, { state: 'declined', result: 'Not sent' })
  await stage.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.locator('#notice')).toContainText('settled or changed in the meantime')
  await expect(stage.getByText('Not sent')).toBeVisible()
  await expect(stage.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0)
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
  expect(JSON.parse(server.sent('work.change')[0]!.answer)).toHaveLength(2)
})

test('a forecast is shown as a card', async ({ page, server, open }) => {
  server.replies.set('chat.history', weatherReply)
  await open()
  const card = page.getByRole('region', { name: 'Weather in Lucerne' })
  await expect(card.getByText('8°', { exact: true }).first()).toBeVisible()
  await expect(card.getByText('High 12°, low 4°')).toBeVisible()
  await expect(card.getByRole('link', { name: /Strong wind until/ })).toHaveAttribute('href', 'https://weatherkit.apple.com/alertDetails/example')
  await expect(card.getByText('Copied alert')).toBeVisible()
  await expect(card.getByRole('link', { name: 'Copied alert' })).toHaveCount(0)
  await expect(card.getByRole('link', { name: 'Apple Weather' })).toHaveAttribute('href', 'https://weatherkit.apple.com/legal-attribution.html')
})

test('a coding thread keeps its card current and opens in the desktop app @phone', async ({ page, server, open }, info) => {
  server.replies.set('chat.history', threadReply)
  await open()
  const card = page.getByRole('region', { name: 'Speed up booking search' })
  await expect(card.getByText('Needs your answer')).toBeVisible()
  await expect(card.getByRole('link', { name: 'PR #214 · Open' })).toHaveAttribute('href', 'https://github.com/north/north-app/pull/214')
  const link = card.getByRole('link', { name: 'Answer in T3 Code' })
  if (info.project.name === 'phone') return expect(link).toHaveAttribute('href', 'https://app.t3.codes/threads/studio/mcp%3A1')
  await expect(link).toHaveAttribute('href', 't3code://threads/studio/mcp%3A1')
  // Nothing takes the focus here, as on a computer without the app.
  await link.click()
  await expect(card.getByText('Didn’t open?')).toBeVisible()
  const web = card.getByRole('link', { name: 'Use the web app' })
  await expect(web).toHaveAttribute('href', 'https://app.t3.codes/studio/mcp%3A1')
  await page.context().route('https://app.t3.codes/**', (route) => route.fulfill({ body: 'T3 Code' }))
  await web.click()
  await expect(card.getByRole('link', { name: 'Answer in browser' })).toHaveAttribute('href', 'https://app.t3.codes/studio/mcp%3A1')
  await card.getByRole('button', { name: 'Use the desktop app' }).click()
  await expect(link).toBeVisible()
})

test('an agent’s question stays in the chat and is answered in T3 Code', async ({ page, server, open }) => {
  server.replies.set('chat.history', questionReply)
  await open()
  const card = page.locator('.message .thread-request')
  await expect(card.getByText('Which build should the two test runs use?')).toBeVisible()
  await expect(card.getByText('The current release branch. Both runs can start now.')).toBeVisible()
  await expect(card.getByRole('button', { name: 'Atlas' })).toHaveCount(0)
  await expect(card.getByRole('link', { name: 'Answer in T3 Code' })).toBeVisible()
  await expect(page.locator('.thread-waiting')).toBeHidden()
  // The list of ongoing work has the same question. It must not add a second card here.
  await expect(page.locator('.message .work-card')).toHaveCount(0)
  await card.getByRole('button', { name: 'Dismiss' }).click()
  await expect(card.getByText('Dismissed here')).toBeVisible()
  expect(server.sent(decide)).toMatchObject([{ decisions: [{ id: codingPrompt.id, action: 'dismiss' }] }])
})

test('an open question stays one click away', async ({ page, server, open }) => {
  const last = questionReply.messages.at(-1)!
  const later = Array.from({ length: 14 }, (_, i) => ({ ...last, id: id(800 + i), seq: last.seq + 1 + i, body: 'Something else we talked about, message ' + (i + 1), prompts: undefined }))
  server.replies.set('chat.history', { ...questionReply, messages: [...questionReply.messages, ...later] })
  await open()
  const bar = page.locator('.thread-waiting')
  await expect(bar).toContainText('Which build should the two test runs use?')
  await bar.getByRole('button', { name: 'Show' }).click()
  await expect(page.locator('.message .thread-request')).toBeInViewport()
  await expect(bar).toBeHidden()
})

test('a login code can be copied until it disappears', async ({ page, server, open }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  server.replies.set('chat.history', codeReply)
  await open()
  const card = page.getByRole('region', { name: 'Login code' })
  await expect(card.getByText('482913')).toBeVisible()
  await card.getByRole('button', { name: 'Copy' }).click()
  await expect(page.locator('#notice')).toHaveText('Code copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('482913')
  await page.clock.fastForward('15:00')
  await expect(card).toHaveCount(0)
  await expect(page.getByText('Login code from no-reply@example.org')).toBeVisible()
})

test('a route is shown as a card and opens in Apple Maps', async ({ page, server, open }) => {
  server.replies.set('chat.history', routeReply)
  server.replies.set('GET /v1/settings/map', Error('unavailable'))
  await open()
  const card = page.getByRole('region', { name: 'Home to Lake Hotel' })
  await expect(card.getByText('21 min', { exact: true })).toBeVisible()
  await expect(card.getByText('1.6 km on foot')).toBeVisible()
  await expect(card.getByRole('link', { name: 'Open in Maps' })).toHaveAttribute('href', 'https://maps.apple.com/directions?source=47.05%2C8.3&destination=47.056%2C8.318&mode=walking')
  await expect(card.locator('iframe')).toHaveCount(0)
})

test('the next train that runs is the large one, and another can take its place', async ({ page, server, open }) => {
  server.replies.set('chat.history', tripsReply)
  await open()
  const card = page.getByRole('region', { name: 'Lucerne to Bern' }), lead = card.locator('.trip')
  // It is 11:00. The 10:30 has left.
  await expect(lead.locator('time').first()).toHaveText('11:10')
  await expect(lead.getByText('4 min late, planned 11:06 to 12:12')).toBeVisible()
  const cancelled = card.getByRole('button', { name: /11:30/ })
  await cancelled.click()
  await expect(cancelled).toHaveAttribute('aria-pressed', 'true')
  await expect(lead.getByText('Cancelled')).toBeVisible()
  await expect(lead.getByText('Platform 5')).toBeVisible()
})

test('places keep their links without a map', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings/map', Error('unavailable'))
  server.replies.set('chat.history', placesReply)
  await open()
  const places = page.getByRole('region', { name: 'Swimming spots' })
  await expect(places.getByRole('link', { name: 'Directions to Lido' })).toHaveAttribute('href', 'https://maps.apple.com/directions?destination=47.0525%2C8.3372')
  await expect(places.locator('.map')).toBeHidden()
})

test('a day marks what is past and what is on, and a long list opens in place', async ({ page, server, open }) => {
  server.replies.set('chat.history', agendaReply)
  await open()
  const day = page.getByRole('region', { name: 'Today' })
  await expect(day.locator('.current')).toContainText('Call with Lake Hotel')
  await expect(day.locator('.past')).toHaveCount(1)
  await expect(day.getByRole('link', { name: /Planning/ })).toHaveAttribute('href', 'https://calendar.google.com/a')
  await expect(day.getByText('calendar.google.com')).toHaveCount(0)
  const tasks = page.getByRole('region', { name: 'Tasks' })
  await expect(tasks.getByText('Tue 6 May')).toBeVisible()
  await expect(tasks.getByText('2 more in Google Tasks')).toBeVisible()
  await expect(tasks.getByText('Return the drill')).toHaveCount(0)
  await tasks.getByRole('button', { name: 'Show 2 more' }).click()
  await expect(tasks.getByText('Return the drill')).toBeVisible()
})

test('readings and states are drawn and said in words', async ({ page, server, open, look }) => {
  server.replies.set('chat.history', homeReply)
  await open()
  const climate = page.getByRole('region', { name: 'Studio temperature' })
  await expect(climate.getByRole('img', { name: 'Last 21.4 °C at 11:00, lowest 17.6 °C, highest 23.1 °C' })).toBeVisible()
  // The gap stays a gap.
  await expect(climate.locator('.stroke')).toHaveCount(2)
  const door = page.getByRole('region', { name: 'Terrace door' })
  await expect(door.getByText('for 25 min')).toBeVisible()
  await expect(door.getByRole('img', { name: 'Open from 07:10 to 07:35, Open from 10:35 to 11:00' })).toBeVisible()
  await look('home-widgets')
})

test('browser work keeps up, says when it needs the owner and can be replayed', async ({ page, server, open }) => {
  server.replies.set('chat.history', browserReply)
  await open()
  const card = page.getByRole('region', { name: 'Reserve a table at Trattoria Lago' })
  await expect(card.getByText('Needs you')).toBeVisible()
  await expect(card.getByRole('img', { name: 'The page as Pip sees it' })).toHaveAttribute('src', /^data:/)
  await expect(card.getByRole('button', { name: 'Open the page' })).toBeVisible()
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
  await expect(result).toHaveClass('message')
  await result.getByRole('button', { name: 'Reserve a table at Trattoria Lago, lago.example · 4 min' }).click()
  await expect(page.locator('.replay .reading')).toContainText('Cancelling is free until noon.')
  const steps = page.locator('.replay')
  await expect(steps.locator('.replay-bar p')).toHaveText('Shared 2 people with lago.example')
  await steps.getByRole('button', { name: 'Previous step' }).click()
  await expect(steps.locator('.replay-bar p')).toHaveText('Clicked 19:00')
  await expect(steps.locator('.browse-target')).toBeVisible()
  await steps.getByRole('button', { name: 'Enlarge the picture' }).click()
  await expect(page.locator('.lightbox img')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.lightbox')).toHaveCount(0)
  await expect(steps).toBeVisible()
  // What was said stands where it happened, and only here.
  await expect(steps.locator('.is-pip')).toContainText('Inside or on the terrace?')
  await expect(steps.locator('.is-you')).toContainText('On the terrace')
  await steps.getByRole('button', { name: 'Opened lago.example' }).click()
  await expect(steps.locator('.browse-target')).toBeHidden()
  await expect(steps.getByRole('button', { name: 'Previous step' })).toBeDisabled()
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
  await expect(head).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.stage')).toContainText('The later boats stop in Weggis first.')
  await page.locator('.stage').getByText('Sites visited · 2').click()
  await expect(page.locator('.stage')).toContainText('lake.example')
})

test('a follow-up moves the browser card down, and Stop belongs to the job', async ({ page, server, open }) => {
  const busy = structuredClone(browserReply) as any, { messages, workspace } = busy
  const work = browserWork('working', 'Clicked 19:00')
  messages[1].jobs = [work]
  messages.push({ ...messages[1], id: id(111), seq: messages[1].seq + 1, body: 'I’ll check Sunday too.', replyTo: undefined })
  workspace.browserWork = [work]
  workspace.work = [{ id: id(110), kind: 'browser', topicId: chatId, title: work.title, group: 'progress', phase: 'working', line: 'Clicked 19:00', messageId: messages[1].id, actions: { stop: { action: 'stop_browser', target: id(110), rev: 4 }, final: true } }]
  server.replies.set('chat.history', busy)
  await open()
  const card = page.getByRole('region', { name: work.title })
  await expect(card).toHaveCount(1)
  await expect(page.locator(`#message-${id(111)}`).getByText('Working', { exact: true })).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await card.getByRole('button', { name: 'Stop' }).click()
  await expect.poll(() => server.sent('work.change').map((c) => [c.action, c.target, c.rev])).toEqual([['stop_browser', id(110), 4]])
})

test('a sum, and the host of a page that is not the source’s own', async ({ page, server, open }) => {
  server.replies.set('chat.history', viewsReply)
  await open()
  await expect(page.getByRole('region', { name: 'Lucerne day trip' }).getByText('CHF 612.50')).toBeVisible()
  const news = page.getByRole('region', { name: 'From your feeds' }).getByRole('link')
  await expect(news).toContainText('stadtnotizen.example')
  await expect(news).toContainText('Yesterday')
  await expect(news).toHaveAttribute('rel', /noreferrer/)
})

test('a widget of a newer server still says what it is about', async ({ page, server, open }) => {
  server.replies.set('chat.history', newerReply)
  await open()
  const card = page.getByRole('region', { name: 'Air quality' })
  await expect(card.getByText('The index is 31, which is good for being outside.')).toBeVisible()
  await expect(card.getByText('Good', { exact: true })).toBeVisible()
  await expect(card.getByRole('link')).toHaveText(['Open the stationair.example'])
})

test('trains that have left say so', async ({ page, server, open }) => {
  await page.clock.setFixedTime(new Date('2031-05-03T14:00:00Z'))
  server.replies.set('chat.history', tripsReply)
  await open()
  const trains = page.getByRole('region', { name: 'Lucerne to Bern' })
  await expect(trains.getByText('These trains have left.')).toBeVisible()
  await expect(trains.getByText('Left', { exact: true })).toHaveCount(3)
})

test('images the owner sent before show large, and a failed one can be tried again', async ({ page, server, open }) => {
  server.replies.set('chat.history', picturesReply)
  server.replies.set('file.get', () => Error('404 not_found'))
  await open()
  const card = page.getByRole('region', { name: 'Images from Rail trip' })
  await expect(card.getByText('Picture unavailable')).toBeVisible()
  server.replies.delete('file.get')
  await card.getByRole('button', { name: 'Try again' }).click()
  await expect(card.locator('.lead img')).toHaveAttribute('src', /^blob:/)
  await card.getByRole('button', { name: 'Picture 2 of 2, Sent 2 May 2031, 18:30' }).click()
  await expect(card.getByRole('button', { name: 'Enlarge Sent 2 May 2031, 18:30' })).toBeVisible()
  // Its height is final once the picture has loaded.
  await expect.poll(() => card.locator('.lead img').evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth)).toBeTruthy()
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await card.locator('.lead').click()
  await expect(page.locator('.large-picture')).toBeVisible()
})
