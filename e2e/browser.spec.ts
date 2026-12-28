import type { WebSocketRoute } from '@playwright/test'
import { id } from './fixtures'
import { expect, type Server, test } from './server'
import type { BrowserCommand, BrowserEvent, BrowserWindow } from '../src/api/contract'
import { browserReply, browserWork, reservation, session, signInForm } from './fixtures'
import type { Page } from '@playwright/test'

const own: BrowserWindow = { id: id(80), title: 'Lago', url: 'https://lago.example/caf%C3%A9', owner: 'you', driver: 'you', loading: false }
const his: BrowserWindow = { id: id(81), title: 'Reserve', url: 'https://lago.example/reserve', owner: 'pip', driver: 'pip', loading: false }
const step = (n: number, state: 'doing' | 'done') => ({ window: his.id, n, kind: 'click', state, label: '19:00', box: { x: 400, y: 200, width: 100, height: 40 }, at: '2031-05-03T09:00:00Z' })

/** Stands in for Chrome. Each watched window sends one plain picture of 800 by 500. */
async function chrome(page: Page, server: Server, windows: BrowserWindow[]) {
  server.replies.set('GET /v1/chat/browser', { enabled: true })
  const got: BrowserCommand[] = [], jpeg = Buffer.from(await page.evaluate(() => {
    const c = document.createElement('canvas')
    Object.assign(c, { width: 800, height: 500 })
    const g = c.getContext('2d')!
    g.fillStyle = '#dfe9e4'
    g.fillRect(0, 0, 800, 500)
    return c.toDataURL('image/jpeg').split(',')[1]!
  }), 'base64')
  const head = Buffer.alloc(4)
  head.writeUInt16BE(800, 0)
  head.writeUInt16BE(500, 2)
  let socket: WebSocketRoute | undefined
  const tell = (e: BrowserEvent) => socket!.send(JSON.stringify(e))
  await page.routeWebSocket('**/v1/chat/browser/socket', (s) => {
    socket = s
    s.onMessage((raw) => {
      if (raw === session.session) return tell({ type: 'state', windows })
      const m = JSON.parse(String(raw)) as BrowserCommand
      got.push(m)
      if (m.type === 'watch') {
        tell({ type: 'steps', window: m.window, steps: [] })
        s.send(Buffer.concat([head, jpeg]))
      }
      if (m.type === 'take') tell({ type: 'state', windows: windows.map((w) => ({ ...w, driver: 'you' as const })) })
    })
  })
  return { got, tell, of: <T extends BrowserCommand['type']>(type: T) => got.filter((m) => m.type === type) }
}

test('without a browser on the server there is no button', async ({ page, open }) => {
  await open()
  await expect(page.getByRole('button', { name: 'Tasks' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Browser', exact: true })).toBeHidden()
})

test('the owner clicks, types and pastes on the page', async ({ page, server, open }) => {
  const remote = await chrome(page, server, [own])
  await open()
  await page.getByRole('button', { name: 'Browser', exact: true }).click()
  await expect(page.getByLabel('Address', { exact: true })).toHaveValue('https://lago.example/café')
  const box = (await page.locator('.browse canvas').boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect.poll(() => remote.of('pointer').filter((m) => 'event' in m && m.event !== 'move')).toEqual([
    { type: 'pointer', event: 'down', x: 400, y: 250, clicks: 1 }, { type: 'pointer', event: 'up', x: 400, y: 250, clicks: 1 }])
  await page.keyboard.type('Hi')
  await page.keyboard.press('Escape')
  await expect.poll(() => remote.of('key').filter((m) => 'event' in m && m.event === 'down').map((m) => 'key' in m && m.key)).toEqual(expect.arrayContaining(['H', 'i', 'Escape']))
  await expect(page.locator('.browse')).toBeVisible()
  remote.tell({ type: 'dialog', window: own.id, kind: 'prompt', message: 'Your name?', value: '' })
  await page.getByRole('alertdialog').getByLabel('Answer').fill('Nora')
  await page.keyboard.press('Enter')
  await expect.poll(() => remote.of('answer')).toEqual([{ type: 'answer', accept: true, value: 'Nora' }])
  remote.tell({ type: 'choices', window: own.id, box: { x: 10, y: 10, width: 90, height: 30 }, options: [{ label: '2 people', disabled: false, selected: true }, { label: '3 people', disabled: false, selected: false }] })
  await page.getByRole('group', { name: 'Choose' }).getByRole('button', { name: '3 people' }).click()
  await expect.poll(() => remote.of('choose')).toEqual([{ type: 'choose', index: 1 }])
  await page.getByLabel('Address', { exact: true }).fill('lago.example/menu')
  await page.keyboard.press('Enter')
  await expect.poll(() => remote.of('go')).toEqual([{ type: 'go', address: 'lago.example/menu' }])
})

test('Pip’s step is outlined on its target, and only the owner’s takeover allows input', async ({ page, server, open }) => {
  const remote = await chrome(page, server, [his])
  await open()
  await page.getByRole('button', { name: 'Browser', exact: true }).click()
  await expect(page.locator('.browse canvas')).toBeVisible()
  remote.tell({ type: 'step', step: step(1, 'doing') })
  await expect(page.locator('.browse-who')).toContainText('Clicking 19:00')
  const [picture, outline] = [(await page.locator('.browse canvas').boundingBox())!, (await page.locator('.browse-target').boundingBox())!]
  const scale = picture.width / 800
  expect(outline.x + outline.width / 2 - picture.x).toBeCloseTo(450 * scale, 0)
  expect(outline.y + outline.height / 2 - picture.y).toBeCloseTo(220 * scale, 0)
  await page.mouse.click(picture.x + 50, picture.y + 50)
  remote.tell({ type: 'step', step: step(1, 'done') })
  await expect(page.locator('.browse-target')).toBeHidden()
  expect(remote.of('pointer')).toEqual([])
  await page.getByRole('button', { name: 'Take over' }).click()
  await expect(page.locator('.browse-who')).toContainText('Pip can’t see or use this window')
  await page.mouse.click(picture.x + 50, picture.y + 50)
  await expect.poll(() => remote.of('pointer').length).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Hand back to Pip' }).click()
  await expect.poll(() => remote.of('give').length).toBe(1)
})

test('a card opens the window of its own job', async ({ page, server, open }) => {
  const mine = { ...his, id: id(82), run: id(110), title: 'Table' }
  const remote = await chrome(page, server, [his, own, mine])
  server.replies.set('chat.history', browserReply)
  await open()
  await page.getByRole('region', { name: 'Reserve a table at Trattoria Lago' }).getByRole('button', { name: 'Open the page' }).click()
  await expect(page.getByRole('tab', { name: 'Table' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.browse-who')).toContainText('Pip works here')
  await expect(page.getByRole('button', { name: 'Close window' })).toHaveCount(0)
  // The job ends while its window stays open.
  const done = structuredClone(browserReply) as any
  done.workspace.browserWork = [browserWork('done', 'Done')]
  server.replies.set('chat.history', done)
  await server.changed()
  await expect(page.locator('.browse-who')).toContainText('This window closes soon')
  await page.getByRole('button', { name: 'Close window' }).click()
  await expect.poll(() => remote.of('close').length).toBe(1)
})

const card = 'Reserve a table at Trattoria Lago'
function waiting(form: object) {
  const v = structuredClone(browserReply) as any
  v.workspace.browserWork = [{ ...browserWork('waiting', 'Needs your details for lago.example'), title: card, form }]
  return v
}

test('the owner fills in a form that Pip never sees @phone', async ({ page, server, open, look }) => {
  const path = `POST /v1/chat/browser/runs/${id(110)}/form`
  server.replies.set('chat.history', waiting(reservation))
  await open()
  await page.getByRole('region', { name: card }).getByRole('button', { name: 'Fill in and confirm' }).click()
  const form = page.locator('dialog:has(.secure-form)')
  await expect(form.getByRole('heading')).toHaveText('Your details for lago.example')
  await expect(form).toContainText('Pip can’t see this, and it isn’t saved here')
  await expect(form).toContainText('Table for 2 on Friday 9 May at 19:00')
  await expect(form).toContainText('Friday, 9 May 2031')
  await expect(form).toContainText('Presses “Reserve now” once.')
  await expect(form.getByText('Occasion (optional)')).toBeVisible()
  await form.getByText('Show the page').click()
  await form.getByRole('button', { name: 'Enlarge the picture of the page' }).click()
  await expect(page.locator('.lightbox img')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.lightbox')).toHaveCount(0)
  await expect(form.getByRole('heading')).toBeVisible()
  await form.getByText('Show the page').click()
  await look('secure-form')
  await form.getByRole('button', { name: 'Confirm' }).click()
  expect(server.sent(path)).toEqual([])
  await form.getByLabel('First and last name').fill('Nora Keller')
  await form.getByLabel('Phone').fill('+41 79 555 01 23')
  await form.getByLabel('I accept the house rules').check()
  // Return goes on to the next field. Only the button sends.
  await form.getByLabel('Phone').press('Enter')
  await expect(form.getByLabel('Occasion')).toBeFocused()
  expect(server.sent(path)).toEqual([])
  await form.getByLabel('I accept the house rules').uncheck()
  await form.getByLabel('Occasion').selectOption('Birthday')
  await form.getByLabel('I accept the house rules').check()
  // A refresh of the chat behind it leaves the form alone.
  await server.changed()
  await expect(form.getByLabel('Phone')).toHaveValue('+41 79 555 01 23')
  server.replies.set(path, { state: 'problem', message: 'The page doesn’t accept “Phone”.' })
  await form.getByRole('button', { name: 'Confirm' }).click()
  await expect(form.getByRole('alert')).toContainText('doesn’t accept “Phone”')
  server.replies.delete(path)
  await form.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByText('Sent to lago.example. Pip checks the result.')).toBeVisible()
  await expect(form).toBeHidden()
  const answer = { form: reservation.id, values: { f1: 'Nora Keller', f2: '+41 79 555 01 23', f3: 'Birthday', f4: 'yes' } }
  expect(server.sent(path)).toEqual([answer, answer])
  // Nothing of it stays anywhere else.
  expect(JSON.stringify(server.calls.filter((c) => c.via !== path))).not.toContain('Keller')
  expect(await page.evaluate(() => document.documentElement.outerHTML + JSON.stringify({ ...localStorage, ...sessionStorage }) + [...document.querySelectorAll('input,textarea')].map((e) => (e as HTMLInputElement).value))).not.toContain('Keller')
})

test('a sign-in warns about a page without encryption, and a changed page sends nothing', async ({ page, server, open }) => {
  server.replies.set('chat.history', waiting(signInForm))
  server.replies.set(`POST /v1/chat/browser/runs/${id(110)}/form`, { state: 'changed' })
  await open()
  await page.getByRole('region', { name: card }).getByRole('button', { name: 'Sign in' }).click()
  const form = page.getByRole('dialog')
  await expect(form).toContainText('isn’t encrypted')
  await expect(form.getByLabel('Password')).toHaveAttribute('type', 'password')
  for (const field of ['Email', 'Password']) await expect(form.getByLabel(field)).toHaveAttribute('data-1p-ignore', 'true')
  await form.getByLabel('Email').fill('nora@lago.example')
  await form.getByLabel('Password').fill('hunter2')
  await form.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('The page changed, so nothing was sent. Pip checks it again.')).toBeVisible()
})

test('a required choice starts empty, and a page in the owner’s hands says so', async ({ page, server, open }) => {
  const path = `POST /v1/chat/browser/runs/${id(110)}/form`
  const v = waiting({ ...reservation, fields: [{ id: 'f1', label: 'Seating', kind: 'choice', required: true, options: ['Inside', 'Terrace'] }] })
  server.replies.set('chat.history', v)
  await open()
  const region = page.getByRole('region', { name: card })
  await region.getByRole('button', { name: 'Fill in and confirm' }).click()
  const form = page.locator('dialog:has(.secure-form)')
  await expect(form.getByLabel('Seating')).toHaveValue('')
  await form.getByRole('button', { name: 'Confirm' }).click()
  expect(server.sent(path)).toEqual([])
  await form.getByRole('button', { name: 'Cancel' }).click()
  v.workspace.browserWork = [{ ...browserWork('waiting', 'You’re using this window'), title: card, yours: true }]
  v.workspace.work = [{ id: id(110), kind: 'browser', topicId: v.chatId, title: card, group: 'needs', phase: 'decide', line: 'You’re using this window', messageId: v.messages[1].id, actions: { stop: { action: 'stop_browser', target: id(110), rev: 3 }, final: true } }]
  server.replies.set('chat.history', v)
  await server.changed()
  await expect(region).toContainText('You’re in control')
  await expect(region).not.toContainText('Needs you')
  // A stop closes the page for good, so it asks first.
  const stops = () => server.calls.filter((c) => JSON.stringify(c).includes('stop_browser')).length
  page.once('dialog', (d) => d.dismiss())
  await region.getByRole('button', { name: 'Stop' }).click()
  expect(stops()).toBe(0)
  page.once('dialog', (d) => d.accept())
  await region.getByRole('button', { name: 'Stop' }).click()
  await expect.poll(stops).toBe(1)
})

test('a phone can enlarge the page and still hits the right spot @phone', async ({ page, server, open }) => {
  const remote = await chrome(page, server, [{ ...his, run: id(110), driver: 'you' }])
  server.replies.set('chat.history', browserReply)
  await open()
  await page.getByRole('region', { name: card }).getByRole('button', { name: 'Open the page' }).click()
  const canvas = page.locator('.browse canvas')
  await expect(canvas).toBeVisible()
  const zoom = page.getByRole('button', { name: 'Enlarge the page' })
  if (!(await zoom.isVisible())) return
  const before = (await canvas.boundingBox())!
  await zoom.click()
  const after = (await canvas.boundingBox())!
  expect(after.width).toBeCloseTo(before.width * 2, 0)
  await page.touchscreen.tap(before.x + 60, before.y + 40)
  await expect.poll(() => remote.of('pointer')).toHaveLength(2)
  const [down] = remote.of('pointer') as { x: number; y: number }[]
  expect(down!.x).toBeCloseTo((60 / after.width) * 800, -1)
  await page.getByRole('button', { name: 'Show the whole page' }).click()
  expect((await canvas.boundingBox())!.width).toBeCloseTo(before.width, 0)
})

const question = { id: id(114), text: 'Inside or on the terrace?', choices: ['Inside', 'On the terrace'] }
test('each job has a tab that says what it needs and takes the answer @phone', async ({ page, server, open, look }) => {
  const asks = { ...browserWork('waiting', question.text), title: 'Table at Lago', question, said: 'Lago has two tables at 19:00.\n\nInside or on the terrace?' }
  const works = { ...browserWork('working', 'Clicked 19:00'), id: id(115), title: 'Table at Orto' }, starts = { ...works, id: id(116), title: 'Table at Riva', step: 'Starting', shot: undefined, link: undefined }
  await chrome(page, server, [{ ...his, id: id(82), run: asks.id }, { ...his, id: id(83), run: works.id }])
  const view = structuredClone(browserReply) as any
  view.messages[1].jobs = [asks, works, starts]
  view.workspace.browserWork = [asks, works, starts]
  view.workspace.work = [asks, works, starts].map((w) => ({ id: w.id, kind: 'browser', topicId: view.chatId, title: w.title, group: w === asks ? 'needs' : 'progress', phase: w === asks ? 'decide' : 'working', line: w.step, messageId: view.messages[1].id, actions: { stop: { action: 'stop_browser', target: w.id, rev: 3 }, final: true } }))
  server.replies.set('chat.history', view)
  await open()
  // One message, three cards, and the question only on its own.
  for (const w of [asks, works, starts]) await expect(page.getByRole('region', { name: w.title })).toHaveCount(1)
  await expect(page.getByRole('region', { name: asks.title }).getByRole('button', { name: 'Inside' })).toBeVisible()
  await page.getByRole('region', { name: asks.title }).getByRole('button', { name: 'Open', exact: true }).click()
  const tab = (name: string) => page.getByRole('tab', { name })
  await expect(tab(asks.title)).toHaveAttribute('aria-selected', 'true')
  await expect(tab(asks.title).getByRole('img', { name: 'Needs you' })).toBeVisible()
  await expect(tab(works.title).getByRole('img', { name: 'Needs you' })).toHaveCount(0)
  // The question replaces the line about who works here, and the way into the page is next to it.
  await expect(page.locator('.browse-who')).toBeHidden()
  const need = page.locator('.job-need')
  await expect(need.getByRole('button', { name: 'Take over' })).toBeVisible()
  await expect(need).toContainText('Lago has two tables at 19:00.')
  await look('browser-job')
  await need.getByRole('button', { name: 'On the terrace' }).click()
  const path = (w: { id: string }) => `POST /v1/chat/browser/runs/${w.id}/message`
  await expect.poll(() => server.sent(path(asks))).toEqual([{ text: 'On the terrace', question: question.id }])
  // Another job, in the owner's own words. A refresh doesn't take them away.
  await tab(works.title).click()
  await expect(need).toBeHidden()
  const say = page.getByLabel('Tell Pip what to change')
  await say.fill('Make it four people')
  await server.changed()
  await expect(say).toHaveValue('Make it four people')
  // Neither does a look at another job.
  await tab(asks.title).click()
  await expect(page.getByLabel('Another answer')).toHaveValue('')
  await tab(asks.title).press('ArrowRight')
  await expect(tab(works.title)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(say).toHaveValue('Make it four people')
  await say.press('Enter')
  await expect.poll(() => server.sent(path(works))).toEqual([{ text: 'Make it four people' }])
  await expect(say).toHaveValue('')
  // A job that hasn't opened a page yet has a tab too.
  await tab(starts.title).click()
  await expect(tab(starts.title)).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.browse-note')).toHaveText('Starting…')
  expect(server.sent('chat.send')).toEqual([])
})

test('the thread of a job shows steps and messages in order', async ({ page, server, open }) => {
  const w = { ...browserWork('working', 'Clicked 19:00'), title: 'Table at Lago' }
  await chrome(page, server, [{ ...his, run: w.id }])
  const view = structuredClone(browserReply) as any
  view.workspace.browserWork = [w]
  server.replies.set('chat.history', view)
  await open()
  await page.getByRole('region', { name: card }).getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByText('Steps · 6').click()
  await expect(page.locator('.job-log li')).toContainText(['Trattoria Lago has a table', 'Shared 2 people with lago.example', 'Clicked 19:00', 'Opened lago.example', 'On the terrace', 'Inside or on the terrace?'])
})
