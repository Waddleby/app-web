import { activity, chatId, codeAccounts, codeSettings, codingAccount, codingProjects, gatewaySettings, history, homeAccount, homeDevices, id, linkedAccounts, linkedHistory, linkedSettings, loginSettings, passkeys, settings, ticketAccounts, ticketSettings, workspace } from './fixtures'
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

test('settings stand beside the chat and lead back to the list @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  await open('#tasks')
  await page.getByLabel('Message Pip').fill('Half a thought')
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Settings' }).click()
  const settings = page.locator('#settings'), field = page.getByLabel('Message Pip')
  await expect(settings).toBeVisible()
  await expect(page.locator('.pane')).toBeHidden()
  if (phone) await look('settings-index')
  else {
    await field.fill('Still writing')
    await expect(settings).toBeVisible()
  }
  await settings.getByLabel('Back to chats').click()
  await expect(settings).toBeHidden()
  await expect(page.locator('.side')).toBeVisible()
  await expect(field).toHaveText(phone ? 'Half a thought' : 'Still writing')
  expect(server.sent('chat.send')).toEqual([])
})

test('settings hold permissions, and what waits is in the chat', async ({ page, open }) => {
  await open('#settings/connectors')
  const settings = page.locator('#settings')
  await expect(settings.getByText('Weather').first()).toBeVisible()
  await expect(settings.getByText('Send email')).toHaveCount(0)
  await page.locator('.room').getByRole('button', { name: 'Review Send email' }).click()
  await expect(page.locator('.stage').getByText('lake.hotel@example.org', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.stage')).toBeHidden()
  await expect(settings).toBeVisible()
})

test('activity names what was asked before there were prompts', async ({ page, server, open }) => {
  const items = ['connector_write', 'ask_permission', 'booking_draft', 'approval'].map((kind, i) => ({ ...activity.activity.items[0]!, id: id(91 + i), kind }))
  server.replies.set('activity.list', { ...activity, activity: { ...activity.activity, items } })
  await open('#settings/activity')
  await page.getByText('Recent activity · 4').click()
  const rows = page.locator('.activity-section', { hasText: 'Recent activity' }).locator('.workspace-row strong')
  await expect(rows).toHaveText(['Approval · Completed', 'Permission · Completed', 'Booking draft · Completed', 'Approval · Completed'])
})

test('unsaved settings are not lost by opening something else', async ({ page, open }) => {
  await open('#settings/account')
  const name = page.getByLabel('Full name')
  await name.fill('Robin Example')
  for (const button of [/^For You/, /conversation details/]) {
    const asked = page.waitForEvent('dialog')
    const clicked = page.getByRole('button', { name: button }).click()
    await (await asked).dismiss()
    await clicked
    await expect(name).toHaveValue('Robin Example')
  }
  await expect(page).toHaveURL(/#settings\/account$/)
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: /^For You/ }).click()
  await expect(page.locator('#settings')).toBeHidden()
  await expect(page.locator('.pane').getByText('Book the early train')).toBeVisible()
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

test('a sign-in form keeps hints clear of controls and asks for consent last @phone', async ({ page, server, open, look }) => {
  server.replies.set('GET /v1/settings', loginSettings)
  await open('#settings/connectors')
  await page.locator('#settings').getByRole('button', { name: /Discord/ }).click()
  const form = page.locator('#editor')
  await expect(form.getByRole('heading', { name: 'Add Discord' })).toBeVisible()
  await look('login-form')
  await form.getByText('Advanced settings').click()
  // A hint once slid under the field above it when the section opened.
  const boxes = await form.locator('label, .field-hint').evaluateAll((all) => all.map((n) => n.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom })))
  expect(boxes).toHaveLength(12)
  for (const [i, box] of boxes.slice(1).entries()) expect(box.top).toBeGreaterThanOrEqual(boxes[i]!.bottom)
  await form.getByLabel('Let Pip see which conversations you listed').scrollIntoViewIfNeeded()
  await look('login-form-advanced')
  await form.getByLabel('Account label').fill('Garden club')
  await form.getByLabel('Where Pip can propose messages').fill('42, 43')
  const save = form.getByRole('button', { name: 'Save and sign in' })
  await save.click()
  expect(server.sent('POST /v1/settings')).toEqual([])
  await form.getByLabel('I understand the risk to my Discord account').check()
  await save.click()
  await expect.poll(() => server.sent('POST /v1/settings')).toMatchObject([
    { service: 'discord', entry: { id: '', name: 'Garden club', acknowledge: true, events: true, propose: true, publish: false, sendTo: ['42', '43'] } },
  ])
})

test('a saved sign-in profile shows one status and asks for consent again @phone', async ({ page, server, open, look }) => {
  const discord = { ...loginSettings.groups.discord, entries: [{ id: 'garden', name: 'Garden club', events: true, sendTo: ['42'] }] }
  server.replies.set('GET /v1/settings', { ...loginSettings, groups: { ...loginSettings.groups, discord } })
  server.replies.set('GET /v1/settings/discord/login', { state: 'connected', username: 'robin' })
  await open('#settings/connectors/discord/garden')
  const form = page.locator('#editor')
  await expect(form.getByText(/^Connected/)).toHaveText(['Connected as robin. Saving restarts the session.'])
  await expect(form.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await expect(form.getByLabel('I understand the risk to my Discord account')).not.toBeChecked()
  await look('login-profile')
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
  await expect(page.getByRole('alert')).toHaveText('Choose a day, and an end after the start.')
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

test('links show who decided them and can be changed @phone', async ({ page, server, open, look }) => {
  server.replies.set('GET /v1/settings', linkedSettings)
  server.replies.set('GET /v1/settings/gateway', linkedAccounts)
  server.replies.set('chat.history', linkedHistory)
  const sent = () => server.sent('POST /v1/settings').map((c) => c.command.attention ?? c.command)
  await open('#settings/links')
  const box = page.locator('.settings-pane'), editor = page.locator('#editor')
  await expect(box.getByText(', from your calendar')).toBeVisible()
  await expect(box.getByRole('button', { name: /Studio.*Learned by Pip/ })).toBeVisible()
  await expect(box.getByText('kim@example.org').first()).toBeVisible()
  await look('settings-links')

  await box.getByRole('button', { name: /Garden.*Automatic/ }).click()
  await editor.getByLabel('Area').selectOption('Open source')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('#notice')).toHaveText('Settings saved')
  await box.getByRole('button', { name: /Studio.*Work · Set by you/ }).click()
  await expect(editor.getByText('A vacation in this calendar always counts')).toBeVisible()
  await editor.getByLabel('Area').selectOption('No area')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(editor).toBeHidden()
  await box.getByRole('button', { name: /^Vacation/ }).click()
  await editor.getByLabel('Kind of day').selectOption('Workday')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(editor).toBeHidden()
  await box.getByRole('button', { name: /Save for Sunday/ }).click()
  await editor.getByLabel('When updates reach you').selectOption('Remove this rule')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect.poll(sent).toMatchObject([
    { mode: 'account', account: 'garden.gmail', area: 'open_source' }, { mode: 'account', account: 'studio.calendar', area: '' },
    { mode: 'today', area: 'work' }, { action: 'edit_delivery', rev: 3, status: 'default' },
  ])

  page.once('dialog', (d) => d.dismiss())
  await box.getByRole('button', { name: /Kim.*Rail trip/ }).click()
  expect(server.sent('work.change')).toEqual([])
  page.once('dialog', (d) => d.accept())
  await box.getByRole('button', { name: /Kim.*Rail trip/ }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'forget_link', rev: 2 }])
})

test('the owner sets how much Pip does by itself @phone', async ({ page, server, open, look }) => {
  await open('#settings/day')
  await expect(page.getByLabel('Balanced')).toBeChecked()
  await look('settings-pace')
  await page.getByLabel('Quiet', { exact: false }).first().check()
  await expect(page.locator('#notice')).toHaveText('Settings saved')
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'initiative', title: 'Quiet' }])
  server.replies.set('work.change', Error('unavailable'))
  await page.getByLabel('Proactive').click()
  await expect(page.getByLabel('Balanced')).toBeChecked()
})

test('a paused server hides a level it cannot report', async ({ page, server, open }) => {
  server.replies.set('chat.history', { ...history, workspace: { ...workspace, paused: true, initiative: 'Quiet' } })
  await open('#settings/day')
  await expect(page.getByText('Paused. Resume background work')).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
})

test('quiet hours are changed and turned off', async ({ page, server, open }) => {
  await open('#settings/day')
  const row = page.getByRole('button', { name: /Quiet hours/ }), editor = page.locator('#editor')
  await expect(row).toContainText('22:00–07:00')
  await row.click()
  await editor.getByLabel('To').fill('22:00')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(editor.getByText('Choose two different times.')).toBeVisible()
  await editor.getByLabel('To').fill('08:30')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('#notice')).toHaveText('Settings saved')
  await row.click()
  await editor.getByRole('button', { name: 'Turn off' }).click()
  await expect.poll(() => server.sent('POST /v1/settings').map((c) => c.command.attention)).toEqual([
    { mode: 'quiet', start: '22:00', end: '08:30' }, { mode: 'quiet', start: '00:00', end: '00:00' },
  ])
})

test('the owner chooses what happens to login codes @phone', async ({ page, server, open, look }) => {
  await open('#settings/day')
  const row = page.getByRole('button', { name: /Login codes/ }), editor = page.locator('#editor')
  await expect(row).toContainText('Hide')
  await row.click()
  await expect(editor.getByRole('radio', { name: /^Hide Open/ })).toBeChecked()
  await look('settings-codes')
  await editor.getByLabel('Hide and notify me').check()
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('#notice')).toHaveText('Settings saved')
  expect(server.sent('POST /v1/settings')).toMatchObject([{ command: { action: 'login_codes', rev: 1, status: 'notify' } }])
})

test('the owner can go back to one researcher @phone', async ({ page, server, open, look }) => {
  await open('#settings/day')
  const row = page.getByRole('button', { name: /Web research/ }), editor = page.locator('#editor')
  await expect(row).toContainText('Team')
  await row.click()
  await expect(editor.getByRole('radio', { name: /^Team/ })).toBeChecked()
  await look('settings-research')
  await editor.getByLabel('One researcher').check()
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('#notice')).toHaveText('Settings saved')
  expect(server.sent('POST /v1/settings')).toMatchObject([{ command: { action: 'research_team', rev: 1, status: 'off' } }])
})

test('an account shows its area beside its permissions', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings', { ...linkedSettings, linked: { ...linkedSettings.linked, accounts: [{ id: 'home.weather', area: 'work', origin: 'owner' }] } })
  await open('#settings/connectors/weather/home')
  await page.getByRole('button', { name: /Weather permissions/ }).click()
  await page.getByRole('button', { name: 'Used for: Work' }).click()
  await page.getByLabel('Area').selectOption('Automatic')
  await page.locator('#editor').getByRole('button', { name: 'Save' }).click()
  await expect.poll(() => server.sent('POST /v1/settings')).toMatchObject([{ command: { attention: { mode: 'auto_account', account: 'home.weather' } } }])
})

test('a new area is named where it is chosen', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings', linkedSettings)
  server.replies.set('GET /v1/settings/gateway', linkedAccounts)
  await open('#settings/links')
  const editor = page.locator('#editor')
  await page.getByRole('button', { name: /Garden.*Automatic/ }).click()
  await expect(editor.getByText('Repositories')).toBeHidden()
  await editor.getByRole('combobox').selectOption('New area…')
  const name = editor.getByLabel('Name of the new area')
  await expect(name).toBeFocused()
  await name.fill('Garden & Club')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(editor.getByRole('alert')).toHaveText(/Use letters, numbers/)
  await name.fill(' Garden  Club ')
  await name.press('Enter')
  await expect(editor).toBeHidden()
  // A known name in other words picks the same area. Leaving the choice drops the field.
  await page.getByRole('button', { name: /Garden.*Automatic/ }).click()
  await editor.getByRole('combobox').selectOption('New area…')
  await name.fill('Open Source')
  await name.press('Enter')
  await expect(editor).toBeHidden()
  await page.getByRole('button', { name: /Garden.*Automatic/ }).click()
  await editor.getByRole('combobox').selectOption('New area…')
  await editor.getByRole('combobox').selectOption('No area')
  await expect(name).toHaveCount(0)
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(editor).toBeHidden()
  expect(server.sent('POST /v1/settings').map((c) => c.command.attention)).toEqual(
    ['garden club', 'open_source', ''].map((area) => ({ mode: 'account', account: 'garden.gmail', area })))
})

test('repositories get their own area @phone', async ({ page, server, open, look }) => {
  server.replies.set('GET /v1/settings', codeSettings)
  server.replies.set('GET /v1/settings/gateway', codeAccounts)
  await open('#settings/links')
  await page.getByRole('button', { name: /Kim.*Work · Set by you · 2 repositories/ }).click()
  const editor = page.locator('#editor'), names = editor.getByLabel('Repository', { exact: true }), areas = editor.getByLabel('Area of the repository')
  await expect(names).toHaveCount(2)
  await expect(areas.first()).toHaveValue('open_source')
  await look('repository-areas')

  const save = editor.getByRole('button', { name: 'Save' })
  await editor.getByRole('button', { name: 'Remove repository' }).last().click()
  await editor.getByRole('button', { name: 'Add repository' }).click()
  await expect(names.last()).toBeFocused()
  await names.last().fill('ferry')
  await save.click()
  await expect(editor.getByRole('alert')).toHaveText(/owner\/repository/)
  await names.last().fill('kim/Ferry-Times')
  await save.click()
  await expect(editor.getByRole('alert')).toHaveText(/listed twice/)
  await names.last().fill('https://github.com/Lake-Club/Site.git')
  await areas.last().selectOption('New area…')
  await editor.getByLabel('Name of the new area').fill('Club')
  // An empty line is no repository.
  await editor.getByRole('button', { name: 'Add repository' }).click()
  await save.click()
  await expect(editor).toBeHidden()
  expect(server.sent('POST /v1/settings').map((c) => c.command.attention)).toEqual([{
    mode: 'account', account: 'github_0123456789abcdef', area: 'work',
    repositories: [{ name: 'kim/ferry-times', area: 'open_source' }, { name: 'lake-club/site', area: 'club' }],
  }])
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

test('the ticket mailbox is chosen beside the tickets', async ({ page, server, open, look }) => {
  server.replies.set('GET /v1/settings', ticketSettings)
  server.replies.set('GET /v1/settings/gateway', ticketAccounts)
  await open('#settings/journeys')
  const mailbox = page.getByLabel('Find tickets in my email')
  await expect(mailbox).toHaveValue('garden.gmail')
  await expect(page.getByRole('button', { name: 'Gmail permissions' })).toBeVisible()
  await page.getByText('Only the text goes to your server').scrollIntoViewIfNeeded()
  await look('ticket-mailbox')
  // A new mailbox pauses automatic checks, so declining keeps the saved one.
  page.once('dialog', (d) => d.dismiss())
  await mailbox.selectOption('Studio')
  await expect(mailbox).toHaveValue('garden.gmail')
  expect(server.sent('POST /v1/settings')).toEqual([])
  const sbb = ticketSettings.groups.sbb
  server.replies.set('GET /v1/settings', () => server.sent('POST /v1/settings').length
    ? { ...ticketSettings, groups: { ...ticketSettings.groups, sbb: { ...sbb, entries: [{ ...sbb.entries[0]!, gmail: 'studio.gmail' }] } } }
    : { ...ticketSettings, groups: { ...ticketSettings.groups, sbb: { ...sbb, rev: 'r2' } } })
  page.once('dialog', (d) => d.accept())
  await mailbox.selectOption('Studio')
  await expect(page.locator('#notice')).toHaveText('Mailbox saved. Automatic checks are paused')
  expect(server.sent('POST /v1/settings')).toEqual([
    { service: 'sbb', rev: 'r2', formRev: sbb.formRev, entry: { id: 'commute.sbb', name: 'Commute', origin: 'Bern', gmail: 'studio.gmail' } },
  ])
  await expect(mailbox).toHaveValue('studio.gmail')
  await expect(page.getByRole('button', { name: 'Gmail permissions' })).toHaveCount(0)
})

for (const [name, accounts, kept] of [['keeps', ticketAccounts, { gmail: 'garden.gmail' }], ['drops a disconnected', { accounts: [] }, {}]] as const)
  test(`the SBB form ${name} ticket mailbox without asking for it`, async ({ page, server, open }) => {
    server.replies.set('GET /v1/settings', ticketSettings)
    server.replies.set('GET /v1/settings/gateway', accounts)
    await open('#settings/connectors')
    await page.getByRole('button', { name: /^SBB.*Commute/ }).click()
    const form = page.locator('#editor')
    await form.getByLabel('Preferred departure stop').fill('Thun')
    await expect(form.getByText('Gmail')).toHaveCount(0)
    await form.getByRole('button', { name: 'Save' }).click()
    await expect.poll(() => server.sent('POST /v1/settings')).toMatchObject([{ service: 'sbb' }])
    expect(server.sent('POST /v1/settings')[0]!.entry).toEqual({ id: 'commute.sbb', name: 'Commute', origin: 'Thun', ...kept })
  })

for (const [service, tool, offered] of [['linear', 'ListIssues', true], ['github', 'list_notifications', true], ['github', 'issue_read', false]] as const)
  test(`${service} with ${tool} ${offered ? 'offers' : 'explains missing'} automatic checks`, async ({ page, server, open }) => {
    const account = gatewaySettings.accounts[0]!
    server.replies.set('GET /v1/settings/gateway', {
      accounts: [{ ...account, service, poll: false, pollStatus: undefined, tools: [{ ...account.tools[0]!, name: tool }] }],
    })
    await open('#settings/connectors/weather/home')
    await page.getByRole('button', { name: /permissions/ }).click()
    const check = page.getByLabel('Check for changes automatically')
    if (offered) return expect(check).toBeEnabled()
    await expect(page.getByText('Automatic checks need a classic GitHub token')).toBeVisible()
    await expect(check).toHaveCount(0)
  })

test('home devices are shared only after the owner picks them', async ({ page, server, open, look }) => {
  server.replies.set('GET /v1/settings', { ...settings, groups: { homeassistant: { ...settings.groups.weather, form: { ...settings.groups.weather.form, name: 'Home Assistant' }, entries: [{ id: homeAccount.id, name: 'Flat' }] } } })
  server.replies.set('GET /v1/settings/gateway', { accounts: [homeAccount] })
  server.replies.set('POST /v1/settings/home', homeDevices)
  await open('#settings/connectors')
  await page.getByRole('button', { name: /^Home Assistant.*Choose devices/ }).click()
  await page.getByRole('button', { name: /^Study/ }).click()
  await expect(page.getByText('2 shared · 1 with control')).toBeVisible()
  await look('home-devices')
  await page.getByLabel('Window', { exact: true }).selectOption('read')
  await page.getByLabel('All in Hallway').selectOption('control')
  await page.getByLabel('All in No longer in Home Assistant').selectOption('')
  await page.getByRole('button', { name: 'Save access' }).click()
  await expect(page.locator('#notice')).toHaveText('Access saved for Flat')
  expect(server.sent('POST /v1/settings/home')[1]).toEqual({
    action: 'save', id: homeAccount.id, rev: 'h1', devices: { 'light.desk': 'control', 'binary_sensor.window': 'read', 'lock.front_door': 'control' }, access: {}, unattended: [],
  })
})

test('home features start off and say what they reveal and need', async ({ page, server, open, look }) => {
  server.replies.set('GET /v1/settings', { ...settings, groups: { homeassistant: { ...settings.groups.weather, form: { ...settings.groups.weather.form, name: 'Home Assistant' }, entries: [{ id: homeAccount.id, name: 'Flat' }] } } })
  server.replies.set('GET /v1/settings/gateway', { accounts: [homeAccount] })
  server.replies.set('POST /v1/settings/home', homeDevices)
  await open('#settings/connectors')
  await page.getByRole('button', { name: /^Home Assistant.*Choose devices/ }).click()
  await page.getByText('More from Home Assistant · Off').click()
  for (const name of ['Long-term statistics', 'Automation runs', 'Logs', 'Repairs', 'Areas and devices', 'Updates']) await expect(page.getByLabel(name, { exact: true })).toHaveValue('')
  await page.getByLabel('Long-term statistics').selectOption('read')
  await page.getByLabel('Logs').selectOption('read')
  await page.getByLabel('Areas and devices').selectOption('read')
  await page.getByLabel('Updates').selectOption('manage')
  await expect(page.getByText('More from Home Assistant · 4 on')).toBeVisible()
  await expect(page.getByText('Home Assistant refuses this for your current token.')).toHaveCount(2)
  await look('home-features')
  // Scheduled tasks need a choice of their own, and a later feature is not part of it.
  const scheduled = page.getByRole('checkbox', { name: 'Let scheduled tasks read these too' })
  await expect(scheduled).not.toBeChecked()
  await scheduled.check()
  await page.getByLabel('Repairs').selectOption('read')
  await expect(scheduled).not.toBeChecked()
  await scheduled.scrollIntoViewIfNeeded()
  await look('home-scheduled')
  await page.getByRole('button', { name: 'Save access' }).click()
  await expect(page.locator('#notice')).toHaveText('Access saved for Flat')
  expect(server.sent('POST /v1/settings/home')[1]).toMatchObject({ access: { statistics: 'read', logs: 'read', areas: 'read', updates: 'manage', repairs: 'read' }, unattended: ['areas', 'logs', 'statistics', 'updates'] })
})

test('coding projects are shared only after the owner picks them', async ({ page, server, open, look }) => {
  server.replies.set('GET /v1/settings', { ...settings, groups: { t3code: { ...settings.groups.weather, form: { ...settings.groups.weather.form, name: 'T3 Code', authorization: 'oauth' }, entries: [{ id: codingAccount.id, name: 'Studio Mac', url: 'https://studio.example' }] } } })
  server.replies.set('GET /v1/settings/gateway', { accounts: [codingAccount] })
  server.replies.set('POST /v1/settings/coding', codingProjects)
  await open('#settings/connectors')
  await page.getByRole('button', { name: /^T3 Code.*Choose projects/ }).click()
  await expect(page.getByText('1 shared')).toBeVisible()
  await expect(page.getByText(/Signed in until 2 June/)).toBeVisible()
  await look('coding-projects')
  await page.getByLabel('north-app').uncheck()
  await page.getByLabel('club-site').check()
  await page.getByRole('button', { name: 'Save projects' }).click()
  await expect(page.locator('#notice')).toHaveText('Projects saved for Studio Mac')
  expect(server.sent('POST /v1/settings/coding')[1]).toEqual({ action: 'save', id: codingAccount.id, rev: 'c1', projects: ['mcp:p2'] })
})
