import { history, railTopic } from './fixtures'
import { expect, test } from './server'

test('a side question stays out of the conversation until it is kept @phone', async ({ page, server, open, look }) => {
  await open()
  const input = page.getByLabel('Message Pip')
  await input.fill('/btw which platform was it?')
  await input.press('Enter')
  const panel = page.getByRole('complementary', { name: 'Side question' })
  await expect(panel.getByText('Platform 7, as before.')).toBeVisible()
  await expect(input).toHaveValue('')
  await look('side-question')
  const url = server.calls.find((c) => /^POST .*\/side\//.test(c.via))!.via
  expect(server.sent(url)).toEqual([{ id: expect.any(String), body: 'which platform was it?' }])
  expect(server.sent('chat.send')).toEqual([])

  await panel.getByLabel('Ask on the side').fill('And coming back?')
  await panel.getByLabel('Send message').click()
  await expect(panel.getByRole('button', { name: 'Keep in chat' })).toHaveCount(2)
  await panel.getByRole('button', { name: 'Keep in chat' }).last().click()
  await expect(panel.getByRole('button', { name: 'Added to chat' })).toBeDisabled()
  expect(server.sent(url + '/keep')).toEqual([{ id: server.sent(url)[1]!.id }])

  await panel.getByLabel('Ask on the side').press('Escape')
  await expect(panel).toHaveCount(0)
  await expect.poll(() => server.asides.size).toBe(0)
})

test('a side question leaves the buttons of an open item free', async ({ page, open }) => {
  await open()
  await page.getByRole('button', { name: /Send email/ }).click()
  await page.getByRole('button', { name: 'Ask on the side' }).click()
  const side = (await page.getByRole('complementary', { name: 'Side question' }).boundingBox())!
  const stage = (await page.locator('.stage').boundingBox())!
  expect(side.x + side.width).toBeLessThan(stage.x)
  await page.getByLabel('Message Pip').fill('Both at once')
  await page.locator('.stage').getByLabel('Close without deciding').click()
  await expect(page.getByLabel('Message Pip')).toHaveValue('Both at once')
})

test('a side question belongs to its topic and can be retried', async ({ page, server, open }) => {
  server.sideAnswer = { state: 'failed' }
  await open('#chat/' + railTopic)
  await page.getByRole('button', { name: 'Ask on the side' }).click()
  const panel = page.getByRole('complementary', { name: 'Side question' })
  await expect(panel).toContainText('Rail trip')
  await panel.getByLabel('Ask on the side').fill('Is it direct?')
  await panel.getByLabel('Ask on the side').press('Enter')
  await expect(panel.getByText('Couldn’t answer this one.')).toBeVisible()
  server.sideAnswer = { state: 'done', answer: 'Yes, it is direct.' }
  await panel.getByRole('button', { name: 'Try again' }).click()
  await expect(panel.getByText('Yes, it is direct.')).toBeVisible()
  const url = server.calls.find((c) => /^POST .*\/side\//.test(c.via))!.via
  expect(server.sent(url).map((b) => b.topicId)).toEqual([railTopic, railTopic])
})

test('/btw is never sent as a message to a server without side questions', async ({ page, server, open }) => {
  server.replies.set('chat.history', { ...history, capabilities: { ...history.capabilities, features: [] } })
  await open()
  await page.getByLabel('Message Pip').fill('/btw which platform was it?')
  await page.getByLabel('Message Pip').press('Enter')
  await expect(page.locator('#notice')).toHaveText('Side questions need a newer server.')
  await expect(page.getByLabel('Message Pip')).toHaveValue('/btw which platform was it?')
  expect(server.sent('chat.send')).toEqual([])
})
