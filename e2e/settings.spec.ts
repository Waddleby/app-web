import { chatId, gatewaySettings, homeAccount, homeDevices, passkeys, settings } from './fixtures'
import { expect, test } from './server'

for (const [key, text] of [
  ['account', 'ChatGPT'], ['assistant', 'Keep replies short'], ['connectors', 'Weather'], ['skills', 'Daily brief'],
  ['day', 'Work hours'], ['journeys', 'Find connections'], ['activity', 'Recent activity'], ['security', 'Change password'], ['devices', 'macOS'],
] as const)
  test(`${key} settings open ${key === 'connectors' ? '@phone' : ''}`, async ({ page, open, look }) => {
    await open('#settings/' + key)
    await expect(page.locator('.settings-pane').getByText(text).first()).toBeVisible()
    await look('settings-' + key)
  })

test('settings search narrows the sections', async ({ page, open }) => {
  await open('#settings')
  await page.getByLabel('Search settings').fill('passkeys')
  await expect(page.locator('.settings-tab')).toHaveText(['Security'])
  await page.getByLabel('Close settings').click()
  await expect(page).toHaveURL(/#chat$/)
})

test('one passkey can be removed', async ({ page, server, open }) => {
  await open('#settings/security')
  await expect(page.locator('.device-line')).toHaveText([/iCloud Keychain.*Added 1 April 2031/, /^PasskeyRemove$/])
  page.once('dialog', (d) => d.dismiss())
  await page.getByRole('button', { name: 'Remove iCloud Keychain' }).click()
  expect(server.sent('POST /v1/settings/passkey/revoke')).toEqual([])
  page.once('dialog', (d) => d.accept())
  server.replies.set('GET /v1/settings/passkeys', passkeys.slice(1))
  await page.getByRole('button', { name: 'Remove iCloud Keychain' }).click()
  await expect(page.locator('.device-line')).toHaveCount(1)
  expect(server.sent('POST /v1/settings/passkey/revoke')).toEqual([{ id: passkeys[0]!.id }])
})

test('a connector form sends typed values and keeps saved secrets', async ({ page, server, open, look }) => {
  await open('#settings/connectors/weather/home')
  await expect(page.getByRole('heading', { name: 'Edit Weather' })).toBeVisible()
  await look('connector-form')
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

test('permissions show a failing connector and save one change', async ({ page, server, open, look }) => {
  await open('#settings/connectors/weather/home')
  await page.getByRole('button', { name: /Weather permissions/ }).click()
  await expect(page.locator('.poll-timing')).toContainText('Last checked 10:30 · Catching up')
  await look('permissions')
  await page.getByLabel('get_warnings', { exact: true }).selectOption('allow')
  await page.getByRole('button', { name: 'Save permissions' }).click()
  await expect.poll(() => server.sent('POST /v1/settings/gateway')).toMatchObject([
    { id: 'home.weather', rev: 'g1', action: 'save', automation: true, poll: true, modes: { get_forecast: 'allow', get_warnings: 'allow' } },
  ])
})

test('work hours are validated before saving', async ({ page, server, open }) => {
  await open('#settings/day')
  await page.getByRole('button', { name: /Work hours/ }).click()
  await page.getByLabel('End', { exact: true }).fill('08:00')
  await page.getByRole('button', { name: 'Save hours' }).click()
  await expect(page.getByRole('alert')).toHaveText('Choose at least one day and an end time later than the start.')
  await page.getByLabel('End', { exact: true }).fill('16:00')
  await page.getByRole('button', { name: 'Save hours' }).click()
  await expect.poll(() => server.sent('POST /v1/settings')).toMatchObject([
    { command: { action: 'set_attention', chatId, rev: 1, attention: { mode: 'hours', start: '09:00', end: '16:00' } } },
  ])
})

test('notification rules can be added and removed', async ({ page, server, open }) => {
  const sent = () => server.sent('POST /v1/settings').map((c) => c.command.attention)
  await open('#settings/day')
  await page.getByRole('button', { name: 'Add rule' }).click()
  const rule = page.locator('#editor')
  await rule.getByLabel('Area').fill('Open source')
  await rule.getByRole('button', { name: 'Add rule' }).click()
  await expect(page.getByRole('alert')).toHaveText(/already has a rule/)
  await rule.getByLabel('Area').fill('Garden  Club')
  await rule.getByLabel('Delivery').selectOption('After work')
  await rule.getByLabel('Area').press('Enter')
  await expect(page.locator('#notice')).toHaveText('Settings saved')
  await page.getByRole('button', { name: /Open source.*Evening/ }).click()
  await rule.getByRole('button', { name: 'Remove rule' }).click()
  await expect(page.locator('#notice')).toHaveText(/^Rule removed/)
  expect(sent()).toEqual([{ mode: 'personal', area: 'garden club' }, { mode: 'anytime', area: 'open_source' }])
})

test('a journey is watched only after it is chosen', async ({ page, server, open, look }) => {
  await open('#settings/journeys')
  await page.getByRole('button', { name: 'Find connections' }).click()
  await expect(page.getByText('Bern → Zürich HB')).toBeVisible()
  await look('journeys')
  expect(server.sent('POST /v1/settings/journeys').map((c) => c.action)).toEqual(['profiles', 'find_journeys'])
  await page.getByRole('button', { name: 'Watch this journey' }).click()
  await expect(page.locator('#notice')).toHaveText('Journey watch saved')
  expect(server.sent('POST /v1/settings/journeys')[2]).toMatchObject({ action: 'watch', account: 'commute.sbb', revision: 'j1', trip: { train: 'IC 61' } })
})

for (const [service, tool, offered] of [['linear', 'ListIssues', true], ['github', 'list_notifications', true], ['github', 'issue_read', false]] as const)
  test(`${service} with ${tool} ${offered ? 'offers' : 'explains missing'} automatic checks`, async ({ page, server, open }) => {
    const account = gatewaySettings.accounts[0]!
    server.replies.set('GET /v1/settings/gateway', {
      accounts: [{ ...account, service, poll: false, pollStatus: undefined, tools: [{ ...account.tools[0]!, name: tool }] }],
      reviews: [],
    })
    await open('#settings/connectors/weather/home')
    await page.getByRole('button', { name: /permissions/ }).click()
    const check = page.getByLabel('Check for changes automatically')
    if (offered) return expect(check).toBeEnabled()
    await expect(page.getByText('They need a classic token')).toBeVisible()
    await expect(check).toHaveCount(0)
  })

test('home devices are shared only after the owner picks them', async ({ page, server, open, look }) => {
  server.replies.set('GET /v1/settings', { ...settings, groups: { homeassistant: { ...settings.groups.weather, form: { ...settings.groups.weather.form, name: 'Home Assistant' }, entries: [{ id: homeAccount.id, name: 'Flat' }] } } })
  server.replies.set('GET /v1/settings/gateway', { accounts: [homeAccount], reviews: [] })
  server.replies.set('POST /v1/settings/home', homeDevices)
  await open('#settings/connectors')
  await page.getByRole('button', { name: /^Home Assistant.*Choose devices/ }).click()
  await page.getByRole('button', { name: /^Study/ }).click()
  await expect(page.getByText('2 shared · 1 with control')).toBeVisible()
  await look('home-devices')
  await page.getByLabel('Window', { exact: true }).selectOption('read')
  await page.getByLabel('All in Hallway').selectOption('control')
  await page.getByLabel('All in No longer in Home Assistant').selectOption('')
  await page.getByRole('button', { name: 'Save devices' }).click()
  await expect(page.locator('#notice')).toHaveText('Devices saved for Flat')
  expect(server.sent('POST /v1/settings/home')[1]).toEqual({
    action: 'save', id: homeAccount.id, rev: 'h1', devices: { 'light.desk': 'control', 'binary_sensor.window': 'read', 'lock.front_door': 'control' },
  })
})
