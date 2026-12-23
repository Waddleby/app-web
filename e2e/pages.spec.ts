import { taskId } from './fixtures'
import { expect, test } from './server'

test('For You collects decisions and suggestions @phone', async ({ page, server, open, look }) => {
  await open('#today')
  await expect(page.getByText('Needs your attention')).toBeVisible()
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
  await expect(input).toHaveValue('Half a thought')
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
  await expect(pane.getByText('Compare seat reservations')).toBeVisible()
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

test('tasks can be completed @phone', async ({ page, server, open, look }) => {
  await open('#tasks')
  await expect(page.getByText('Compare seat reservations')).toBeVisible()
  await look('tasks')
  await page.getByLabel('Complete Compare seat reservations').click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'complete', target: taskId, rev: 3 }])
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
  await page.getByRole('button', { name: 'Save version' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'edit_document', rev: 2 }])
  expect(server.sent('work.change')[0]!.answer).toContain('| Socks | 6 |')
})
