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
  await page.getByText('Packing list').click()
  await page.getByRole('button', { name: /Explore table/ }).click()
  await page.getByLabel('Count · Row 1').fill('6')
  await expect(page.locator('tfoot')).toHaveText('Σ 9')
  await look('table')
  await page.getByRole('button', { name: 'Save version' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'edit_document', rev: 2 }])
  expect(server.sent('work.change')[0]!.answer).toContain('| Socks | 6 |')
})
