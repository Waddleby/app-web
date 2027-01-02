import { codingAccount, codingProjects, labPage, loginSettings, settings } from './fixtures'
import { expect, test } from './stub'

test('a connector form sends typed values and keeps saved secrets', async ({ page, server, open }) => {
  await open('#settings/connectors/weather/home')
  await expect(page.getByRole('heading', { name: 'Edit Weather' })).toBeVisible()
  await page.getByLabel('Label').fill('Bern old town')
  await page.getByText('Advanced settings').click()
  await page.getByLabel('Areas').fill('Bern, Thun')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('#notice')).toHaveText('Settings saved')
  expect(server.sent('POST /v1/settings')).toEqual([{
    service: 'weather', rev: 'r1', formRev: 'b'.repeat(32), reauthorize: false,
    entry: { id: 'home', name: 'Bern old town', point: '46.94,7.44', areas: ['Bern', 'Thun'], alerts: true },
  }])
})

test('an account with a risk is saved only after the owner accepts it', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings', loginSettings)
  await open('#settings/connectors')
  await page.locator('#settings').getByRole('button', { name: /Discord/ }).click()
  const form = page.locator('#editor')
  await expect(form.getByRole('heading', { name: 'Add Discord' })).toBeVisible()
  await form.getByLabel('Account label').fill('Garden club')
  const save = form.getByRole('button', { name: 'Save and sign in' })
  await save.click()
  expect(server.sent('POST /v1/settings')).toEqual([])
  await form.getByLabel('I understand the risk to my Discord account').check()
  await save.click()
  await expect.poll(() => server.sent('POST /v1/settings')).toMatchObject([
    { service: 'discord', entry: { id: '', name: 'Garden club', acknowledge: true, publish: false } },
  ])
})

test('permissions save one change and keep the others', async ({ page, server, open }) => {
  await open('#settings/connectors/weather/home')
  await page.getByRole('button', { name: /Weather permissions/ }).click()
  await page.getByLabel('get_warnings', { exact: true }).selectOption('allow')
  await page.getByRole('button', { name: 'Save permissions' }).click()
  await expect.poll(() => server.sent('POST /v1/settings/gateway')).toMatchObject([
    { id: 'home.weather', rev: 'g1', action: 'save', automation: true, poll: true, modes: { get_forecast: 'allow', get_warnings: 'allow' } },
  ])
})

test('coding projects are shared only after the owner picks them', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings', { ...settings, groups: { t3code: { ...settings.groups.weather, form: { ...settings.groups.weather.form, name: 'T3 Code', authorization: 'oauth' }, entries: [{ id: codingAccount.id, name: 'Studio Mac', url: 'https://studio.example' }] } } })
  server.replies.set('GET /v1/settings/gateway', { accounts: [codingAccount] })
  server.replies.set('POST /v1/settings/coding', codingProjects)
  await open('#settings/connectors')
  await page.getByRole('button', { name: /^T3 Code.*Choose projects/ }).click()
  await expect(page.getByText('1 shared')).toBeVisible()
  await page.getByLabel('north-app').uncheck()
  await page.getByLabel('club-site').check()
  await page.getByRole('button', { name: 'Save projects' }).click()
  await expect(page.locator('#notice')).toHaveText('Projects saved for Studio Mac')
  expect(server.sent('POST /v1/settings/coding')[1]).toEqual({ action: 'save', id: codingAccount.id, rev: 'c1', projects: ['mcp:p2'] })
})

// The owner decides from this page whether screening may drop updates.
test('the Decision Lab shows what screening would have dropped and each potential miss', async ({ page, server, open }) => {
  await open('#settings/activity')
  await page.getByRole('button', { name: /^Decision Lab/ }).click()
  const lab = page.getByRole('region', { name: 'Screening compared with Pip' })
  const number = (label: string) => lab.locator('.lab-numbers > div').filter({ has: page.locator('dt', { hasText: label }) }).locator('.lab-number')
  await expect(number('Updates in this period')).toHaveText('10')
  await expect(number('Screening would drop')).toHaveText('5')
  await expect(number('Potential misses')).toHaveText('2')
  await expect(number('Not verified')).toHaveText('1')
  await expect(number('Fewer groups to check')).toHaveText('1')
  await expect(lab.getByText('Two screening modes ran in this period')).toBeVisible()
  const misses = lab.locator('details')
  await expect(misses).toHaveCount(labPage.lab.misses.length)
  await misses.last().locator('summary').click()
  await expect(misses.last()).toContainText('This needed timely attention.')
  await misses.first().locator('summary').click()
  await misses.first().getByRole('button', { name: 'Undo missed update' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'clear_missed', target: labPage.lab.misses[0]!.id }])
})

test('a saved key stays on the server while the owner tests and changes its provider', async ({ page, server, open }) => {
  server.replies.set('POST /v1/settings/server', ({ action }: { action: string }) => action === 'test' ? { message: 'The key works.' } : {})
  await open('#settings/server')
  await page.locator('.server-group', { hasText: 'Calls' }).getByRole('button', { name: 'Edit' }).click()
  const form = page.locator('#editor')
  await expect(form.getByLabel('API key')).toHaveValue('')
  await form.getByRole('button', { name: 'Test' }).click()
  await expect(form.getByRole('status')).toHaveText('The key works.')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('#notice')).toHaveText('Saved')
  const same = { group: 'calls', rev: 'c1', id: 'setup_1', values: { url: 'https://voice.example.org/v1' } }
  expect(server.sent('POST /v1/settings/server')).toEqual([{ ...same, action: 'test' }, { ...same, action: 'save' }])
})

test('the address of one provider is not sent with another', async ({ page, server, open }) => {
  server.replies.set('POST /v1/settings/server', {})
  await open('#settings/server')
  await page.locator('.server-group', { hasText: 'Quick check of updates' }).getByRole('button', { name: 'Edit' }).click()
  const form = page.locator('#editor')
  await expect(form.getByLabel('API address')).toHaveValue('https://models.example.org/v1')
  await form.getByLabel('Provider').selectOption('openai')
  await expect(form.getByLabel('API address')).toBeHidden()
  await form.getByLabel('API key').fill('fixture')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect.poll(() => server.sent('POST /v1/settings/server')).toEqual([{ group: 'screening', rev: 's1', id: 'setup_2', action: 'save', values: { provider: 'openai', key: 'fixture' } }])
})
