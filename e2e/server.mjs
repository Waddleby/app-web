// Opens the app against a real server and walks the main path: sign in, chat,
// send, and every settings page. CI runs it here on the last two server
// releases. The backend fetches it from the tag of each web app it tests.
// WADDLEBY_TEST_PASSWORD=… node e2e/server.mjs http://127.0.0.1:8080
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const base = process.argv[2], password = process.env.WADDLEBY_TEST_PASSWORD
assert(base && password, 'Give an address and WADDLEBY_TEST_PASSWORD')
const browser = await chromium.launch(process.env.CI ? { channel: 'chrome' } : {})
try {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const problems = []
  page.on('pageerror', (error) => problems.push('error ' + error.message))
  page.on('console', (message) => { if (/Content Security Policy/.test(message.text())) problems.push(message.text()) })
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (response.status() >= 400) problems.push(`${response.status()} ${response.request().method()} ${url.pathname}`)
  })
  await page.goto(base)
  const { version } = await (await page.request.get(base + '/version.json')).json()
  await page.locator('#login input[name=password]').fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const composer = page.locator('#workspace [contenteditable], #workspace textarea').last()
  await composer.click()
  const text = 'Hello from ' + version + ' ' + Date.now()
  await page.keyboard.type(text)
  await page.keyboard.press('Enter')
  await page.locator('#workspace').getByText(text).first().waitFor()
  const pages = ['account', 'assistant', 'connectors', 'skills', 'day', 'links', 'journeys', 'activity', 'security', 'devices']
  for (const name of pages) {
    await page.evaluate((hash) => { location.hash = hash }, '#settings/' + name)
    await page.waitForFunction(() => document.querySelector('#page-title')?.textContent)
    await page.waitForLoadState('networkidle')
    const shown = await page.locator('#settings .settings-pane').textContent()
    if (/didn’t work|Unable to|Couldn’t load/.test(shown)) problems.push(name + ': ' + shown.slice(0, 120))
  }
  assert.deepEqual(problems, [])

  // A server that is too new has to say so instead of showing a broken page.
  const other = await context.newPage()
  await other.route('**/v1/settings/login', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...await response.json(), oldestClient: '1.999.0' } })
  })
  await other.goto(base)
  await other.getByText('Versions don’t match').waitFor()
  assert.equal(await other.locator('#login').isVisible(), false)
  console.log('PASS web', version, 'signs in, chats, opens', pages.length, 'settings pages and names a server that is too new')
} finally {
  await browser.close()
}
