import type { Page } from '@playwright/test'
import { chatId, documentPage, history, railTopic, settings, topicHistory, workspace, devices } from './fixtures'
import { type Server, expect, test } from './server'

// A call without a microphone, a network or OpenAI. `hear` plays an event from the voice service.
async function fakeCall(page: Page, server: Server) {
  server.replies.set('GET /v1/chat/voice', { enabled: true })
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', greeting: 'Say hello.' })
  server.replies.set('POST /v1/chat/calls', {})
  await page.addInitScript(() => {
    const w = window as any
    const track = { stop() { w.stopped = true }, enabled: true }
    navigator.mediaDevices.getUserMedia = async () => { w.asked = true; return { getTracks: () => [track], getAudioTracks: () => [track] } as any }
    w.track = track
    w.RTCPeerConnection = class {
      connectionState = 'new'
      localDescription = { sdp: 'offer' }
      createDataChannel() { return (w.channel = { readyState: 'open', sent: [], send(v: string) { this.sent.push(JSON.parse(v)) } }) }
      addTrack() {}
      close() {}
      async createOffer() { return {} }
      async setLocalDescription() {}
      async setRemoteDescription() { this.connectionState = 'connected'; (this as any).onconnectionstatechange() }
    }
  })
  return (...events: object[]) => page.evaluate((all) => { for (const e of all) (window as any).channel.onmessage({ data: JSON.stringify(e) }) }, events)
}
const said = (who: 'input' | 'output', start: number, delta: string) => ({ type: `session.${who}_transcript.delta`, start_ms: start, end_ms: start + 800, delta })
const toPip = (page: Page) => page.evaluate(() => (window as any).channel.sent.map((e: any) => e.content))

test('a voice call delegates work and saves its transcript @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  const hear = await fakeCall(page, server)
  await open()
  const dial = page.getByRole('button', { name: 'Start voice call' })
  await dial.click()
  await expect(page.getByText('Microphone audio goes to OpenAI.')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  expect(await page.evaluate(() => (window as any).asked)).toBeUndefined()
  await dial.click()
  await page.getByRole('button', { name: 'Start call' }).click()
  const call = page.locator(phone ? '.call-line' : '.call-card')
  await expect(call).toContainText(phone ? 'Listening' : 'Pip is listening')
  await expect(dial).toBeDisabled()
  await hear({ type: 'session.started' }, said('input', 100, 'Check the trains'),
    { type: 'session.delegation.created', offset_ms: 950, delegation: { id: 'd1', target: 'client' } })
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ chatId, body: 'Check the trains', voiceRequest: true }])
  await expect(call).toContainText(phone ? 'Working' : 'Pip is working')
  await hear(said('output', 1000, 'On it.'))
  // Captions are off until asked for.
  await expect(call).not.toContainText('On it.')
  if (phone) {
    expect((await call.getByLabel('More call controls').boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await call.getByLabel('More call controls').click()
  }
  await call.getByRole('button', { name: 'Show captions' }).click()
  await expect(call).toContainText('Pip On it.')
  // The card grew. Its buttons are still in view, so nothing repeats them.
  await expect(call.getByRole('button', { name: 'End', exact: true })).toBeInViewport({ ratio: 1 })
  if (!phone) await expect(page.locator('.call-line')).toBeHidden()
  await look('call')
  await call.getByRole('button', { name: 'Mute', exact: true }).click()
  expect(await page.evaluate(() => (window as any).track.enabled)).toBe(false)
  // An update draws the messages again and leaves the focus on the button.
  await server.changed()
  await expect(call.getByRole('button', { name: 'Unmute' })).toBeFocused()
  if (phone) await page.getByRole('button', { name: 'Ask on the side' }).click()
  await call.getByRole('button', { name: 'End', exact: true }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{
    chatId, turns: [{ owner: true, startMs: 100, text: 'Check the trains' }, { owner: false, startMs: 1000, text: 'On it.' }],
  }])
  expect(await page.evaluate(() => (window as any).stopped)).toBe(true)
  await expect(page.locator('.call-card, .call-line')).toHaveCount(0)
  await expect(dial).toBeEnabled()
})

test('a call goes on in another chat and still gets its answer', async ({ page, server, open, look }) => {
  const hear = await fakeCall(page, server)
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await hear({ type: 'session.started' }, said('input', 100, 'Check the trains'),
    { type: 'session.delegation.created', offset_ms: 950, delegation: { id: 'd1', target: 'client' } })
  await expect.poll(() => server.sent('chat.send')).toHaveLength(1)
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  const line = page.locator('.call-line')
  await expect(line).toContainText('Pip')
  await expect(line).toContainText('Working')
  await expect(page.locator('.call-card')).toBeHidden()
  await look('call-elsewhere')
  const id = server.sent('chat.send')[0]!.commandId
  server.replies.set('chat.history', (body: any) => body.scope === chatId ? { ...history, messages: [...history.messages,
    { ...history.messages[0]!, id, seq: 50 }, { ...history.messages[1]!, id: workspace.documents[0]!.id, seq: 51, replyTo: id, body: 'Two trains fit.' }] } : topicHistory)
  await server.changed()
  await expect.poll(() => toPip(page)).toContainEqual(expect.stringContaining('Two trains fit.'))
  await expect(line).toContainText('Listening')
  await line.getByRole('button', { name: 'Go to the call' }).click()
  await expect(page.locator('.call-card')).toBeVisible()
  await expect(line).toBeHidden()
  // Out of sight, the line takes over. The same holds under an item that covers the chat.
  await page.locator('.room-scroll').evaluate((e) => { e.scrollTop = 0 })
  await expect(line).toBeVisible()
  await page.getByRole('button', { name: /Packing list/ }).first().click()
  await page.getByLabel('Use the whole window').click()
  await line.getByRole('button', { name: 'End' }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toHaveLength(1)
  expect(server.sent('POST /v1/chat/calls')[0]!.topicId).toBeUndefined()
})

test('settings leave the controls of a call in reach @phone', async ({ page, server, open }) => {
  await fakeCall(page, server)
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  for (const width of test.info().project.name === 'phone' ? [390] : [900, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.evaluate(() => { location.hash = 'settings/activity' })
    await expect(page.locator('#settings')).toBeVisible()
    // Covered by the settings, the card hands over to the line.
    await page.locator(width < 1100 ? '.call-line' : '.call-card').getByRole('button', { name: /^(Mute|Unmute)$/ }).click()
    await page.keyboard.press('Escape')
    await expect(page.locator('#settings')).toBeHidden()
  }
})

test('a lost connection ends the call and says so', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  await open('#chat/' + railTopic)
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await hear({ type: 'session.started' }, said('input', 100, 'Hello'))
  await page.evaluate(() => (window as any).channel.onclose())
  await expect(page.locator('#notice')).toHaveText('The connection closed, so the call ended.')
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{ topicId: railTopic, turns: [{ text: 'Hello' }] }])
})

test('a finished call opens its transcript @phone', async ({ page, server, open, look }) => {
  const record = { id: chatId.replaceAll('0', '9'), chatId, seconds: 252, turns: [{ owner: true, startMs: 4000, text: 'Can you summarize the lease?' }, { owner: false, startMs: 12000, text: 'Yes. I’ll flag anything to check.' }] }
  server.replies.set('chat.history', { ...history, messages: [{ ...history.messages[0]!, id: record.id, body: '', call: { seconds: 252, summary: 'You asked for a lease summary.' } }, ...history.messages] })
  server.replies.set('GET /v1/chat/calls/' + record.id, Error('500'))
  await open()
  const entry = page.getByRole('button', { name: /4:12 · Call ended/ })
  await entry.click()
  const stage = page.locator('.stage')
  await expect(stage.getByText('Couldn’t load the transcript.')).toBeVisible()
  server.replies.set('GET /v1/chat/calls/' + record.id, record)
  await stage.getByRole('button', { name: 'Try again' }).click()
  await expect(stage.getByText('Yes. I’ll flag anything to check.')).toBeVisible()
  await look('transcript')
  await page.keyboard.press('Escape')
  await expect(stage).toBeHidden()
  await expect(entry).toHaveAttribute('aria-expanded', 'false')
})

test('an app keeps typed inputs in its frame and runs an action', async ({ page, server, open }) => {
  const program = { status: 'ready', access: [], digest: 'e'.repeat(64), id: chatId, language: 'javascript', html: '<input name="city"><button data-action="go">Go</button>' }
  const app = { ...documentPage.document, title: 'Trip planner', interactive: true, pinnedApp: true, body: 'app', tables: undefined }
  server.replies.set('chat.history', { ...history, workspace: { ...workspace, documents: [app] } })
  server.replies.set('GET /v1/chat', { ...history, workspace: { ...workspace, documents: [app] } })
  server.replies.set('document.get', { ...documentPage, document: { ...app, program } })
  await open()
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.locator('.side').getByRole('button', { name: 'Trip planner' }).click()
  const frame = page.frameLocator('.program-frame')
  await frame.locator('input').fill('Bern')
  await frame.getByRole('button', { name: 'Go' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'run_program', status: 'interact', title: 'go', answer: '{"city":"Bern"}' }])
  expect(await page.locator('.program-frame').getAttribute('sandbox')).toBe('allow-same-origin')
  await page.locator('.stage').getByRole('button', { name: 'Ask Pip to revise' }).click()
  await expect(page.getByLabel('Message Pip')).toHaveValue(/^Update the app "Trip planner" \(version 2\)/)
  await expect(frame.locator('input')).toBeVisible()
  await page.getByRole('button', { name: 'Edit & preview' }).click()
  await page.getByLabel('App source').fill('changed')
  await expect(page.getByText('Unsaved changes from version 2')).toBeVisible()
})

test('a file is uploaded in parts before the message', async ({ page, server, open }) => {
  server.replies.set('file.put', {})
  await open()
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.alloc(70000, 'a') })
  await page.getByLabel('Message Pip').press('Enter')
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ body: 'What’s in this file?', file: { kind: 'text', name: 'notes.txt', size: 70000 } }])
  expect(server.sent('file.put').map((p) => [p.part, p.preview])).toEqual([[0, false], [1, false]])
})

test('a PDF is read in the browser', async ({ page, server, open }) => {
  server.replies.set('file.put', {})
  await open()
  const text = 'BT /F1 24 Tf 40 100 Td (Platform 7) Tj ET'
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${text.length}>>stream\n${text}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
  const pdf = '%PDF-1.4\n' + objects.map((o, i) => `${i + 1} 0 obj${o}endobj\n`).join('') + 'trailer<</Root 1 0 R/Size 6>>'
  await page.locator('input[type=file]').setInputFiles({ name: 'ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf) })
  await page.getByLabel('Message Pip').press('Enter')
  await expect.poll(() => server.sent('chat.send').length).toBe(1)
  const preview = server.sent('file.put').find((p) => p.preview)
  expect(Buffer.from(preview!.data, 'base64').toString()).toContain('Platform 7')
})

test('a new server starts with setup', async ({ page, server, look }) => {
  server.replies.set('GET /v1/settings', { ...settings, identity: { rev: 0, name: '', color: 'Lake' } })
  server.replies.set('GET /v1/settings/login', { create: false, hatched: false, passkey: '' })
  server.replies.set('GET /v1/settings/plan', { status: 'connected' })
  await page.goto('/')
  await page.getByLabel('Password', { exact: true }).fill('fixture password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'What will you call me?' })).toBeVisible()
  await look('setup-name')
  await page.getByLabel('Assistant name').fill('Robin')
  await page.getByRole('button', { name: 'Name my assistant' }).click()
  await expect(page.getByRole('heading', { name: 'Hi, I’m Robin! What should I call you?' })).toBeVisible()
  await look('setup-chat')
})

test('a paired device can be renamed', async ({ page, server, open }) => {
  await open('#settings/devices')
  await page.getByRole('button', { name: 'Rename macOS' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Studio Mac')
  server.replies.set('GET /v1/settings/devices', [{ ...devices[0]!, name: 'Studio Mac' }])
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  expect(server.sent('POST /v1/settings/devices')).toMatchObject([{ action: 'rename', id: devices[0]!.id, name: 'Studio Mac' }])
  await expect(page.getByText('Studio Mac')).toBeVisible()
  await expect(page.getByText(/^macOS · Paired/)).toBeVisible()
})

test('pairing shows a single-use code', async ({ page, server, open }) => {
  server.replies.set('POST /v1/settings/devices', { code: 'ABCD-EFGH', expires: '2031-05-03T09:05:00Z', qr: '' })
  await open('#settings/devices')
  await page.getByRole('button', { name: 'Pair device' }).click()
  await page.getByRole('button', { name: 'Create setup code' }).click()
  await expect(page.getByLabel('One-time setup code')).toHaveValue(/^WB1\|http:\/\/127\.0\.0\.1:\d+\|ABCD-EFGH$/)
  expect(server.sent('POST /v1/settings/devices')).toMatchObject([{ action: 'issue' }])
})
