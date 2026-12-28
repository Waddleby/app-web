import { chatId, codeAccounts, codeSettings, codingAccount, codingProjects, homeAccount, homeDevices, linkedAccounts, linkedHistory, linkedSettings, loginSettings, passkeys, settings, ticketAccounts, ticketSettings } from './fixtures'
import { expect, test } from './server'

test('unsaved settings are not lost by opening something else', async ({ page, open }) => {
  await open('#settings/account')
  const name = page.getByLabel('Full name'), message = page.getByLabel('Message Pip')
  await message.fill('Half a thought')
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
  await expect(message).toHaveText('Half a thought')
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

test('a sign-in form keeps hints clear of controls and asks for consent last', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings', loginSettings)
  await open('#settings/connectors')
  await page.locator('#settings').getByRole('button', { name: /Discord/ }).click()
  const form = page.locator('#editor')
  await expect(form.getByRole('heading', { name: 'Add Discord' })).toBeVisible()
  await form.getByText('Advanced settings').click()
  // A hint once slid under the field above it when the section opened.
  const boxes = await form.locator('label, .field-hint').evaluateAll((all) => all.map((n) => n.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom })))
  expect(boxes).toHaveLength(12)
  for (const [i, box] of boxes.slice(1).entries()) expect(box.top).toBeGreaterThanOrEqual(boxes[i]!.bottom)
  await form.getByLabel('Let Pip see which conversations you listed').scrollIntoViewIfNeeded()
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

test('a saved sign-in profile shows one status and asks for consent again', async ({ page, server, open }) => {
  const discord = { ...loginSettings.groups.discord, entries: [{ id: 'garden', name: 'Garden club', events: true, sendTo: ['42'] }] }
  server.replies.set('GET /v1/settings', { ...loginSettings, groups: { ...loginSettings.groups, discord } })
  server.replies.set('GET /v1/settings/discord/login', { state: 'connected', username: 'robin' })
  await open('#settings/connectors/discord/garden')
  const form = page.locator('#editor')
  await expect(form.getByText(/^Connected/)).toHaveText(['Connected as robin. Saving restarts the session.'])
  await expect(form.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await expect(form.getByLabel('I understand the risk to my Discord account')).not.toBeChecked()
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

test('the hours, codes and pace of the day are checked, saved and rolled back', async ({ page, server, open }) => {
  await open('#settings/day')
  const editor = page.locator('#editor'), saved = page.locator('#notice')
  await page.getByRole('button', { name: /Work hours/ }).click()
  await page.getByLabel('End', { exact: true }).fill('08:00')
  await page.getByRole('button', { name: 'Save hours' }).click()
  await expect(page.getByRole('alert')).toHaveText('Choose a day, and an end after the start.')
  await page.getByLabel('End', { exact: true }).fill('16:00')
  await page.getByRole('button', { name: 'Save hours' }).click()
  await expect(editor).toBeHidden()
  // Equal times would turn quiet hours off without saying so.
  const quiet = page.getByRole('button', { name: /Quiet hours/ })
  await quiet.click()
  await editor.getByLabel('To').fill('22:00')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(editor.getByText('Choose two different times.')).toBeVisible()
  await editor.getByLabel('To').fill('08:30')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(editor).toBeHidden()
  await quiet.click()
  await editor.getByRole('button', { name: 'Turn off' }).click()
  await expect(editor).toBeHidden()
  await page.getByRole('button', { name: /Login codes/ }).click()
  await expect(editor.getByRole('radio', { name: /^Hide Open/ })).toBeChecked()
  await editor.getByLabel('Hide and notify me').check()
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(editor).toBeHidden()
  expect(server.sent('POST /v1/settings').map((c) => c.command)).toMatchObject([
    { action: 'set_attention', chatId, rev: 1, attention: { mode: 'hours', start: '09:00', end: '16:00' } },
    { attention: { mode: 'quiet', start: '22:00', end: '08:30' } }, { attention: { mode: 'quiet', start: '00:00', end: '00:00' } },
    { action: 'login_codes', rev: 1, status: 'notify' },
  ])
  // A pace that was not saved is not shown as chosen.
  server.replies.set('work.change', Error('unavailable'))
  await page.getByLabel('Proactive').click()
  await expect(page.getByLabel('Balanced')).toBeChecked()
  await expect(saved).toBeVisible()
  expect(server.sent('work.change')).toMatchObject([{ action: 'initiative', title: 'Proactive' }])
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

test('links can be changed, and are forgotten only after a question', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings', linkedSettings)
  server.replies.set('GET /v1/settings/gateway', linkedAccounts)
  server.replies.set('chat.history', linkedHistory)
  const sent = () => server.sent('POST /v1/settings').map((c) => c.command.attention ?? c.command)
  await open('#settings/links')
  const box = page.locator('.settings-pane'), editor = page.locator('#editor')
  await box.getByRole('button', { name: /Garden.*Automatic/ }).click()
  await editor.getByLabel('Area').selectOption('Open source')
  await editor.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('#notice')).toHaveText('Settings saved')
  await box.getByRole('button', { name: /Studio.*Work · Set by you/ }).click()
  await editor.getByLabel('Area').selectOption('Automatic')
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
    { mode: 'account', account: 'garden.gmail', area: 'open_source' }, { mode: 'auto_account', account: 'studio.calendar' },
    { mode: 'today', area: 'work' }, { action: 'edit_delivery', rev: 3, status: 'default' },
  ])

  page.once('dialog', (d) => d.dismiss())
  await box.getByRole('button', { name: /Kim.*Rail trip/ }).click()
  expect(server.sent('work.change')).toEqual([])
  page.once('dialog', (d) => d.accept())
  await box.getByRole('button', { name: /Kim.*Rail trip/ }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'forget_link', rev: 2 }])
})

test('repositories get their own area', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings', codeSettings)
  server.replies.set('GET /v1/settings/gateway', codeAccounts)
  await open('#settings/links')
  await page.getByRole('button', { name: /Kim.*Work · Set by you · 2 repositories/ }).click()
  const editor = page.locator('#editor'), names = editor.getByLabel('Repository', { exact: true }), areas = editor.getByLabel('Area of the repository')
  await expect(names).toHaveCount(2)
  await expect(areas.first()).toHaveValue('open_source')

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

test('a journey is watched only after it is chosen', async ({ page, server, open }) => {
  await open('#settings/journeys')
  await page.getByRole('button', { name: 'Find connections' }).click()
  await expect(page.getByText('Bern → Zürich HB')).toBeVisible()
  expect(server.sent('POST /v1/settings/journeys').map((c) => c.action)).toEqual(['profiles', 'find_journeys'])
  await page.getByRole('button', { name: 'Watch this journey' }).click()
  await expect(page.locator('#notice')).toHaveText('Journey watch saved')
  expect(server.sent('POST /v1/settings/journeys')[2]).toMatchObject({ action: 'watch', account: 'commute.sbb', revision: 'j1', trip: { train: 'IC 61' } })
})

test('the ticket mailbox is chosen beside the tickets', async ({ page, server, open }) => {
  server.replies.set('GET /v1/settings', ticketSettings)
  server.replies.set('GET /v1/settings/gateway', ticketAccounts)
  await open('#settings/journeys')
  const mailbox = page.getByLabel('Find tickets in my email')
  await expect(mailbox).toHaveValue('garden.gmail')
  await expect(page.getByRole('button', { name: 'Gmail permissions' })).toBeVisible()
  await page.getByText('Only the text goes to your server').scrollIntoViewIfNeeded()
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
