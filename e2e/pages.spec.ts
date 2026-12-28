import type { Page } from '@playwright/test'
import { documentPage, history, items, railTopic, workspace } from './fixtures'
import { type Server, expect, test } from './server'

test('For You collects decisions and suggestions @phone', async ({ page, server, open, look }) => {
  await open('#today')
  await expect(page.getByRole('heading', { name: 'Needs you' })).toBeVisible()
  await expect(page.getByText('Book the early train')).toBeVisible()
  await look('today')
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'suggestion_feedback', status: 'dismiss' }])
})

test('a list opens beside the conversation and keeps its draft @phone', async ({ page, server, open }) => {
  const phone = test.info().project.name === 'phone'
  await open()
  const input = page.getByLabel('Message Pip')
  await input.fill('Half a thought')
  await page.getByRole('button', { name: /^For You/ }).click()
  const pane = page.locator('.pane')
  await expect(pane.getByText('Book the early train')).toBeVisible()
  await expect(page).toHaveURL(/#today$/)
  await expect(input).toHaveText('Half a thought')
  await expect(page.getByText('leaves platform 7')).toBeVisible()
  await expect(page.locator('.room-scroll[inert]')).toHaveCount(phone ? 1 : 0) // Covered on a phone.
  await pane.getByRole('button', { name: 'Close list' }).click()
  await expect(pane).toBeHidden()
  await expect(page.getByRole('button', { name: /^For You/ })).toBeFocused()
  if (phone) return
  await page.getByRole('button', { name: 'Tasks', exact: true }).click()
  await pane.getByRole('button', { name: 'Keep this list open' }).click()
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await expect(pane.getByText('Collect the travel receipts')).toBeVisible()
  expect(server.sent('chat.send')).toEqual([])
})

test('the conversation loads when For You cannot', async ({ page, server, open }) => {
  server.replies.set('plan.today', Error('unavailable'))
  await open('#today')
  const pane = page.locator('.pane')
  await expect(pane.getByText('Couldn’t load For You')).toBeVisible()
  await expect(page.getByText('leaves platform 7')).toBeVisible()
  server.replies.delete('plan.today')
  await pane.getByRole('button', { name: 'Try again' }).click()
  await expect(pane.getByText('Book the early train')).toBeVisible()
})

const row = (page: Page, title: string) => page.locator('.pane .work-row button', { hasText: title })
/** The next refresh returns this list. */
const list = (server: Server, work: object[]) => server.replies.set('chat.history', { ...history, workspace: { ...workspace, work } })

test('one list shows whose move it is @phone', async ({ page, open, look }) => {
  await open('#tasks')
  const pane = page.locator('.pane')
  await expect(pane.locator('.work-yours .work-row')).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'For You, 3 waiting' })).toBeVisible() // Two rows and one approval.
  await expect(row(page, 'Studio Nord')).toHaveText(/No reply yet.*Checks Tue 09:00/)
  await expect(row(page, 'Water the plants')).toHaveText(/Every day 18:00/)
  await expect(row(page, 'Collect the travel').getByRole('img', { name: 'Ready to read' })).toBeVisible()
  await expect(row(page, 'Order bird seed')).toBeHidden()
  await look('tasks')
  await pane.locator('summary', { hasText: 'To do' }).click()
  await expect(row(page, 'Compare seat reservations')).toBeVisible()
})

test('a question is answered on its own page @phone', async ({ page, server, open, look }) => {
  await open('#tasks')
  const stage = page.locator('.stage')
  await row(page, 'Which rooms work?').click()
  await expect(stage.getByRole('heading', { name: 'Which rooms work?' })).toBeVisible()
  await expect(stage.getByText('Which rooms work?')).toHaveCount(1)
  await stage.getByRole('button', { name: 'Loft' }).click()
  await stage.getByLabel('Add a note (optional)').fill('With a view')
  // The chat has the same question, and both show one draft.
  await expect(page.locator('.room').getByLabel('Add a note (optional)')).toHaveValue('With a view')
  await look('task-question')
  // A refresh keeps the choice, the words and the cursor.
  await server.changed()
  await expect(stage.getByLabel('Add a note (optional)')).toBeFocused()
  await expect(stage.getByRole('button', { name: 'Loft' })).toHaveAttribute('aria-pressed', 'true')
  await stage.getByRole('button', { name: 'Send answer' }).click()
  await expect.poll(() => server.sent('POST /v1/chat/prompts')).toMatchObject([{ decisions: [{ id: items.question.promptId, action: 'answer', selections: ['3'], text: 'With a view' }] }])
  await expect(stage.getByRole('button', { name: 'Send answer' })).toHaveCount(0)
})

test('a question can wait, and comes back @phone', async ({ page, server, open }) => {
  const until = '2031-05-03T10:00:00Z'
  await open('#tasks')
  const stage = page.locator('.stage'), menu = stage.getByLabel('Task options')
  await row(page, 'Which rooms work?').click()
  await menu.click()
  await stage.getByRole('button', { name: 'Ask me in an hour' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'snooze', status: 'decision', target: items.question.promptId }])
  server.replies.set('chat.history', { ...history, workspace: { ...workspace, snoozes: [{ kind: 'decision', target: items.question.promptId, until }] } })
  await server.changed()
  await expect(page.getByRole('button', { name: 'For You, 2 waiting' })).toBeAttached()
  await page.evaluate(() => { location.hash = 'today' })
  await expect(page.locator('.pane .workspace-row', { hasText: 'Which rooms work?' }).getByRole('button', { name: 'Restore' })).toBeVisible()
})

test('stopping is undone with one click, and asks only when it cannot be', async ({ page, server, open, look }) => {
  await open('#tasks')
  const stage = page.locator('.stage'), menu = stage.getByLabel('Task options')
  await row(page, 'Studio Nord').click()
  await expect(stage.getByText('Next check Tuesday')).toBeVisible()
  await look('task-waiting')
  await menu.click()
  await page.keyboard.press('Escape') // Closes the menu and keeps the task.
  await expect(stage.getByRole('button', { name: 'Stop task' })).toBeHidden()
  await expect(menu).toBeFocused()
  await menu.click()
  await stage.getByRole('button', { name: 'Stop task' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'cancel_commitment', target: items.reply.id, rev: 1 }])
  const reopen = { action: 'reopen_commitment', target: items.reply.id, rev: 2 }
  list(server, [{ ...items.reply, group: 'closed', phase: 'stopped', line: 'Stopped', nextAt: undefined, actions: { reopen } }])
  await server.changed()
  await expect(stage.getByLabel('Tell Pip about this task')).toBeHidden()
  await stage.getByRole('button', { name: 'Reopen' }).click()
  await expect.poll(() => server.sent('work.change').at(-1)).toMatchObject(reopen)

  list(server, [{ ...items.plants, actions: { ...items.plants.actions, final: true } }])
  await stage.getByRole('button', { name: 'Back to Tasks' }).click()
  await server.changed()
  await row(page, 'Water the plants').click()
  let asked = ''
  page.once('dialog', (dialog) => { asked = dialog.message(); void dialog.dismiss() })
  await menu.click()
  await stage.getByRole('button', { name: 'Stop task' }).click()
  expect(asked).toContain('can’t reopen')
  expect(server.sent('work.change')).toHaveLength(2)
})

test('a message about a task goes to its own conversation and survives a failure @phone', async ({ page, server, open }) => {
  await open('#tasks')
  const stage = page.locator('.stage'), field = stage.getByLabel('Tell Pip about this task')
  await page.locator('.pane summary', { hasText: 'To do' }).click()
  await row(page, 'Compare seat').click()
  if (test.info().project.name === 'phone') await expect(page.getByLabel('Message Pip')).toBeHidden() // It would send somewhere else.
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

test('a finished task shows its result and leaves the list when it is accepted', async ({ page, server, open }) => {
  await open('#tasks')
  const stage = page.locator('.stage')
  await row(page, 'Collect the travel').click()
  await expect(stage.getByText('It isn’t confirmed that this is complete.')).toBeVisible()
  await expect(stage.getByText('The March train ticket is missing.')).toBeVisible()
  await stage.getByRole('button', { name: 'Mark as done' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'accept_task', target: items.ready.id, rev: 2 }])
  // An item the server no longer lists says so instead of offering old actions.
  list(server, [])
  await server.changed()
  await expect(stage.getByRole('heading', { name: 'Finished' })).toBeVisible()
  await expect(stage.getByRole('button', { name: 'Mark as done' })).toHaveCount(0)
})

test('an unknown state stays readable', async ({ page, server, open }) => {
  list(server, [{ ...items.running, phase: 'on_hold', line: undefined }])
  await open('#tasks')
  await expect(row(page, 'Summarize the lease')).toHaveText(/On hold/)
  await row(page, 'Summarize the lease').click()
  await expect(page.locator('.stage').getByRole('heading', { name: 'On hold' })).toBeVisible()
})

test('a document is edited where it is read and keeps its draft @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  const stage = page.locator('.stage')
  await open()
  await page.getByRole('button', { name: /Packing list/ }).click()
  await expect(stage.getByRole('heading', { name: 'Packing list' })).toBeVisible()
  await look('document')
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
  if (!phone) {
    await page.getByRole('button', { name: 'Chats' }).click()
    await page.getByRole('link', { name: 'Rail trip' }).click()
    await expect(page.getByRole('heading', { name: 'Chat with Pip' })).toBeVisible()
  }
  await stage.getByRole('button', { name: 'Resume draft' }).click()
  await expect(text).toHaveValue('Socks and shirts')
  server.replies.delete('work.change')
  await stage.getByRole('button', { name: 'Save version' }).click()
  await expect(stage.locator('.reading')).toBeVisible()
  expect(server.sent('work.change').at(-1)).toMatchObject({ action: 'edit_document', rev: 2, answer: 'Socks and shirts' })
})

test('a new version is offered, not swapped in', async ({ page, server, open }) => {
  await open()
  await page.getByRole('button', { name: /Packing list/ }).click()
  const stage = page.locator('.stage'), next = { ...documentPage.document, rev: 3, current: 3, body: 'Three shirts are enough.', tables: undefined }
  await expect(stage.getByRole('row', { name: 'Socks 4' })).toBeVisible()
  server.replies.set('chat.history', { ...history, workspace: { ...workspace, documents: [{ ...workspace.documents[0]!, rev: 3, current: 3 }] } })
  server.replies.set('document.get', { ...documentPage, document: next })
  await server.changed()
  await expect(stage.getByText('Version 3 is ready.')).toBeVisible()
  await expect(stage.getByRole('row', { name: 'Socks 4' })).toBeVisible()
  await stage.getByRole('button', { name: 'Show it' }).click()
  await expect(stage.locator('.reading')).toHaveText('Three shirts are enough.')
  await expect(stage.getByText('is ready.')).toHaveCount(0)
})

test('artifacts filter and open as an editable table', async ({ page, server, open, look }) => {
  await open('#artifacts')
  await look('artifacts')
  await page.getByLabel('Search by name or topic').fill('pack')
  await expect(page.getByText('lease.pdf')).toHaveCount(0)
  await page.locator('.pane').getByText('Packing list').click()
  await page.getByRole('button', { name: /Explore table/ }).click()
  await page.getByLabel('Count · Row 1').fill('6')
  await expect(page.locator('tfoot')).toHaveText('Σ 9')
  await look('table')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.locator('.stage').getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.locator('tfoot')).toHaveText('Σ 9') // Unsaved cells are not lost by closing.
  await page.getByRole('button', { name: 'Save version' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'edit_document', rev: 2 }])
  expect(server.sent('work.change')[0]!.answer).toContain('| Socks | 6 |')
})
