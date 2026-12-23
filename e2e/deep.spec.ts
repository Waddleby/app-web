import { chatId, documentPage, history, settings, workspace } from './fixtures'
import { expect, test } from './server'

test('a voice call delegates work and saves its transcript', async ({ page, server, open }) => {
  server.replies.set('GET /v1/chat/voice', { enabled: true })
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', greeting: 'Say hello.' })
  server.replies.set('POST /v1/chat/calls', {})
  await page.addInitScript(() => {
    const w = window as any
    const track = { stop() { w.stopped = true }, enabled: true }
    navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) as any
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
  page.on('dialog', (dialog) => dialog.accept())
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await expect(page.locator('.call-strip')).toContainText('Live · Pip')
  await page.evaluate(() => {
    const event = (value: object) => (window as any).channel.onmessage({ data: JSON.stringify(value) })
    event({ type: 'session.started' })
    event({ type: 'session.input_transcript.delta', start_ms: 100, end_ms: 900, delta: 'Check the trains' })
    event({ type: 'session.delegation.created', offset_ms: 950, delegation: { id: 'd1', target: 'client' } })
    event({ type: 'session.output_transcript.delta', start_ms: 1000, end_ms: 1500, delta: 'On it.' })
  })
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ chatId, body: 'Check the trains', voiceRequest: true }])
  await page.getByRole('button', { name: 'Tasks', exact: true }).click()
  await expect(page.locator('.pane').getByText('Compare seat reservations')).toBeVisible()
  await expect(page.locator('.call-strip')).toBeVisible()
  // The controls stay in reach when an item takes the whole window.
  await page.evaluate(() => { location.hash = 'artifacts' })
  await page.locator('.pane').getByText('Packing list').click()
  await page.getByLabel('Use the whole window').click()
  await page.getByRole('button', { name: 'Mute' }).click()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{
    chatId, turns: [{ owner: true, startMs: 100, text: 'Check the trains' }, { owner: false, startMs: 1000, text: 'On it.' }],
  }])
  expect(await page.evaluate(() => (window as any).stopped)).toBe(true)
  await expect(page.locator('.call-strip')).toHaveCount(0)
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

test('pairing shows a single-use code', async ({ page, server, open }) => {
  server.replies.set('POST /v1/settings/devices', { code: 'ABCD-EFGH', expires: '2031-05-03T09:05:00Z', qr: '' })
  await open('#settings/devices')
  await page.getByRole('button', { name: 'Pair device' }).click()
  await page.getByRole('button', { name: 'Create setup code' }).click()
  await expect(page.getByLabel('One-time setup code')).toHaveValue(/^WB1\|http:\/\/127\.0\.0\.1:\d+\|ABCD-EFGH$/)
  expect(server.sent('POST /v1/settings/devices')).toMatchObject([{ action: 'issue' }])
})
