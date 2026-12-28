import type { Page } from '@playwright/test'
import { approval, chatId, history, id, railTopic, savedWidget, settings, topicHistory, workspace } from './fixtures'
import { type Server, appears, expect, test } from './server'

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
const phone = () => test.info().project.name === 'phone'
/** Starts a call and waits until it is connected. On a phone it fills the screen. */
async function startCall(page: Page) {
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  const call = page.locator(phone() ? '.call-screen' : '.call-bar')
  await expect(call).toContainText('Listening')
  return call
}
type Hear = Awaited<ReturnType<typeof fakeCall>>
const said = (who: 'input' | 'output', start: number, delta: string) => ({ type: `session.${who}_transcript.delta`, start_ms: start, end_ms: start + 800, delta })
/** The owner says something and the voice hands it over. It waits a moment for the last words. */
async function speak(page: Page, hear: Hear, n: number, words: string) {
  await hear(said('input', n * 10000, words), { type: 'session.delegation.created', offset_ms: n * 10000 + 850, delegation: { id: 'd' + n, target: 'client' } })
  await page.clock.runFor(700)
}
const toPip = (page: Page) => page.evaluate(() => (window as any).channel.sent.map((e: any) => e.content))
const told = async (page: Page, text: string) => (await toPip(page)).filter((v: string | undefined) => v?.includes(text))
const mine = (extra: object) => ({ ...history.messages[0]!, ...extra })
const reply = (extra: object) => ({ ...history.messages[1]!, documents: undefined, ...extra })
const managed = { ...history, capabilities: { ...history.capabilities, features: [...history.capabilities.features, 'managedCalls'] } }

test('a voice call delegates work and saves its transcript @phone', async ({ page, server, open, look }) => {
  const hear = await fakeCall(page, server)
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await expect(page.getByText('OpenAI receives your microphone audio, your name and the latest messages of this chat.')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  expect(await page.evaluate(() => (window as any).asked)).toBeUndefined()
  const call = await startCall(page)
  await hear({ type: 'session.started' })
  await speak(page, hear, 0, 'Check the trains')
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ chatId, body: 'Check the trains', voiceRequest: true }])
  await expect(call).toContainText('Working')
  await hear(said('output', 1000, 'On it.'))
  await call.getByRole('button', { name: phone() ? 'Captions' : 'Show transcript' }).click()
  await expect(call).toContainText('On it.')
  if (phone()) {
    // A slow machine must not change the timer in the picture. The bird takes its new pose in the next frame.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1100))
    await page.clock.runFor(50)
    await page.evaluate(() => { for (const e of document.querySelectorAll('.call-screen time')) e.textContent = '0:01' })
    await look('call')
    await page.clock.resume()
  }
  await call.getByRole('button', { name: 'Mute', exact: true }).click()
  expect(await page.evaluate(() => (window as any).track.enabled)).toBe(false)
  if (phone()) {
    // Nothing behind the call can be reached.
    await expect(page.locator('.room')).toHaveAttribute('inert', '')
    await call.getByRole('button', { name: 'Show the chat' }).click()
  }
  // The microphone stays in reach while settings cover the chat.
  const line = page.locator('.call-bar')
  await page.evaluate(() => { location.hash = 'settings/activity' })
  await expect(page.locator('#settings')).toBeVisible()
  await line.getByRole('button', { name: 'Unmute' }).click()
  expect(await page.evaluate(() => (window as any).track.enabled)).toBe(true)
  await page.getByLabel('Close settings').click()
  await expect(page.locator('#settings')).toBeHidden()
  await line.getByRole('button', { name: 'End', exact: true }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{
    chatId, turns: [{ owner: true, startMs: 0, text: 'Check the trains' }, { owner: false, startMs: 1000, text: 'On it.' }],
  }])
  expect(await page.evaluate(() => (window as any).stopped)).toBe(true)
  await expect(page.locator('[inert]')).toHaveCount(0)
})

test('a call goes on in another chat and still gets its answer', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  await open()
  const call = await startCall(page)
  await hear({ type: 'session.started' })
  await speak(page, hear, 0, 'Check the trains')
  await expect.poll(() => server.sent('chat.send')).toHaveLength(1)
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await expect(call).toContainText('Working')
  const asked = server.sent('chat.send')[0]!.commandId
  server.replies.set('chat.history', (body: any) => body.scope === chatId
    ? { ...history, messages: [...history.messages, mine({ id: asked, seq: 50 }), reply({ id: id(701), seq: 51, replyTo: asked, body: 'Two trains fit.' })] } : topicHistory)
  await server.changed()
  await expect.poll(() => toPip(page)).toContainEqual(expect.stringContaining('Two trains fit.'))
  await call.getByRole('button', { name: 'End', exact: true }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toHaveLength(1)
  expect(server.sent('POST /v1/chat/calls')[0]!.topicId).toBeUndefined()
})

test('the server sends the requests of a managed call and returns every result', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  server.replies.set('chat.history', managed)
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', greeting: 'Say hello.', managed: true })
  await open()
  const call = await startCall(page), chat = page.locator('.room-content')
  const { callId } = server.sent('POST /v1/chat/voice')[0]!
  await hear({ type: 'session.started' })
  await speak(page, hear, 0, 'Research quiet hotels in Bern')
  // The request arrives from the server, in the conversation of the call.
  const link = { id: id(710), kind: 'research', cadence: 'once', delivery: false, detail: 'Quiet hotels in Bern', outcome: 'scheduled', topicId: chatId, when: '2031-05-03T08:30:00Z' }
  const search = { ...workspace.schedules[0]!, id: link.id, kind: 'research', cadence: 'once', detail: link.detail, topicId: chatId, running: true, dueAt: undefined }
  const asked = (state: string) => mine({ id: id(720), callId, body: 'Research quiet hotels in Bern', seq: 50, state })
  const started = reply({ id: id(721), seq: 51, replyTo: id(720), body: 'I started looking.', scheduleLinks: [link] })
  const show = async (messages: object[], schedules: object[] = []) => {
    server.replies.set('chat.history', (body: any) => body.scope === chatId
      ? { ...managed, messages: [...history.messages, ...messages], workspace: { ...workspace, schedules: [...workspace.schedules, ...schedules] } } : topicHistory)
    await server.changed()
  }
  await show([asked('running')])
  await expect(call).toContainText('Working')
  await expect(chat.getByText('Research quiet hotels in Bern')).toHaveCount(0)
  // The talk goes on while the search runs.
  await show([asked('completed'), started], [search])
  await expect(call).toContainText('Listening and researching')
  await show([asked('completed'), started])
  await expect(call).not.toContainText('researching')
  await call.getByRole('button', { name: 'Show transcript' }).click()
  await call.getByRole('button', { name: 'Stop speaking' }).click()
  await call.getByRole('button', { name: 'Turn voice on' }).click()
  await expect.poll(() => told(page, 'turned your voice back on')).toHaveLength(1)
  // The call follows its own chat while another one is open.
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  await show([asked('running')])
  await expect(call).toContainText('Working')
  await show([asked('completed'), started])
  await expect(call).toContainText('Listening')
  // This page sent no request and repeated no reply.
  expect(server.sent('chat.send')).toEqual([])
  expect(await told(page, 'I started looking.')).toEqual([])
  await call.getByRole('button', { name: 'End', exact: true }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{ id: callId, chatId }])
})

test('a call shows the cards of its answers, and the voice learns each one once', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  server.replies.set('chat.history', managed)
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', managed: true })
  await open()
  const call = await startCall(page), chat = page.locator('.room-content')
  await hear({ type: 'session.started' })
  const { callId } = server.sent('POST /v1/chat/voice')[0]!
  const show = async (messages: object[], prompts: object[] = []) => {
    server.replies.set('chat.history', { ...managed, messages: [...history.messages, ...messages], prompts: { items: [...history.prompts.items, ...prompts] } })
    await server.changed()
  }
  const images = [mine({ id: id(731), callId, body: 'Show me the pictures from the trip', seq: 52 }),
    reply({ id: id(741), seq: 53, replyTo: id(731), body: 'They are on your screen.', widget: savedWidget })]
  await show(images)
  const card = call.getByRole('region', { name: 'Images from Rail trip' })
  await expect(card.locator('.lead img')).toHaveAttribute('src', /^blob:/)
  await expect(chat.getByRole('region', { name: 'Images from Rail trip' })).toHaveCount(0)
  // A question goes first, and the card comes back after it.
  await show(images, [time({ messageId: id(741) })])
  await expect(call.getByText('What time suits you?').filter({ visible: true })).toBeVisible()
  await expect(card).toBeHidden()
  await show(images)
  await expect(card).toBeVisible()
  expect(await told(page, 'Now on the caller’s screen')).toEqual([expect.stringContaining('"text":["Image 1: Sent 3 May 2031, 10:00"')])
})

test('what was said stays with its call, and a late answer reaches the chat', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  await open()
  const line = await startCall(page), chat = page.locator('.room-content')
  await hear({ type: 'session.started' })
  const ask = async (n: number, words: string) => {
    await speak(page, hear, n, words)
    await expect.poll(() => server.sent('chat.send')).toHaveLength(n)
    const { commandId, callId, body } = server.sent('chat.send')[n - 1]!
    return { ...history.messages[0]!, id: commandId, callId, body, seq: 50 + n * 2 }
  }
  const prompts: object[] = [...history.prompts.items]
  const show = async (...messages: object[]) => {
    server.replies.set('chat.history', { ...history, prompts: { items: prompts }, messages: [...history.messages, ...messages] })
    await server.changed()
  }
  const tv = await ask(1, 'Set up a topic for a new TV')
  const created = reply({ id: id(902), seq: tv.seq + 1, replyTo: tv.id, body: 'I created the topic.', topicLinks: [railTopic] })
  await show(tv, created)
  await expect.poll(() => toPip(page)).toContainEqual(expect.stringContaining('I created the topic.'))
  await expect(chat.getByText('I created the topic.')).toHaveCount(0)
  const late = await ask(2, 'Find a dinner table')
  await line.getByRole('button', { name: 'End', exact: true }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toHaveLength(1)
  const record = server.sent('POST /v1/chat/calls')[0]!
  expect(record.id).toBe(tv.callId)
  const call = mine({ id: record.id, seq: 60, body: 'Call ended', state: 'stored', call: { seconds: 40, summary: 'You asked for a topic.', summarized: true } })
  // A question that is still open leaves the call with its answer box.
  const asks = reply({ id: id(904), seq: tv.seq + 1, replyTo: tv.id, body: 'What time suits you?' })
  prompts.push(time({ messageId: asks.id }))
  await show(tv, created, asks, { ...late, state: 'running' }, call)
  const entry = page.locator('#message-' + record.id)
  await expect(entry.getByRole('button', { name: /Rail trip/ })).toBeVisible()
  await expect(entry.getByText('Working on “Find a dinner table”')).toBeVisible()
  await expect(chat.getByRole('region', { name: 'What time suits you?' })).toBeVisible()
  // This answer came after hanging up, so nobody heard it.
  await show(tv, created, asks, late, call, reply({ id: id(903), seq: 61, replyTo: late.id, body: 'Lake Hotel has a table at seven.' }))
  await expect(chat.getByText('Lake Hotel has a table at seven.')).toBeVisible()
  for (const words of ['Set up a topic', 'Find a dinner table']) await expect(chat.getByText(words)).toHaveCount(0)
  // The transcript can be loaded again after a failure.
  server.replies.set('GET /v1/chat/calls/' + record.id, Error('500'))
  await chat.getByRole('button', { name: /Call ended/ }).click()
  await expect(page.locator('.stage').getByText('Couldn’t load the transcript.')).toBeVisible()
  server.replies.set('GET /v1/chat/calls/' + record.id, record)
  await page.locator('.stage').getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('.stage').getByText('Set up a topic for a new TV')).toBeVisible()
})

const time = (after: object = {}) => ({ id: id(800), version: 1, kind: 'question', state: 'pending', topicId: chatId, messageId: id(801), title: 'What time suits you?',
  question: { mode: 'single', options: [{ id: '1', label: 'Seven' }, { id: '2', label: 'Eight' }] }, ...after })
test('a question from a call is answered in the call, and the voice hears of it once', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  await open()
  const call = await startCall(page), chat = page.locator('.room-content')
  await hear({ type: 'session.started' })
  await speak(page, hear, 0, 'Book a table')
  await expect.poll(() => server.sent('chat.send')).toHaveLength(1)
  const { commandId, callId, body } = server.sent('chat.send')[0]!
  const show = async (question: ReturnType<typeof time>) => {
    server.replies.set('chat.history', { ...history, prompts: { items: [...history.prompts.items, question] },
      messages: [...history.messages, mine({ id: commandId, callId, body, seq: 50 }), reply({ id: id(801), seq: 51, replyTo: commandId, body: 'What time suits you?', prompts: [question] })] })
    await server.changed()
  }
  await show(time())
  await call.getByRole('button', { name: 'What time suits you? Answer' }).click()
  await expect(chat.getByText('What time suits you?')).toHaveCount(0)
  // An older question stays where it was asked.
  await expect(chat.getByText('Which rooms work?')).toHaveCount(1)
  await expect(call.getByText('Which rooms work?')).toHaveCount(0)
  await expect.poll(() => told(page, 'Open question')).toEqual([expect.stringContaining('"choices":["Seven","Eight"]')])
  await call.getByLabel('Write an answer').fill('Half past seven')
  await server.changed()
  await expect(call.getByLabel('Write an answer')).toBeFocused()
  await call.getByRole('button', { name: 'Send answer' }).click()
  await expect.poll(() => server.sent('POST /v1/chat/prompts')).toMatchObject([{ decisions: [{ id: id(800), action: 'answer', text: 'Half past seven' }] }])
  await show(time({ state: 'done', result: 'Half past seven' }))
  await expect.poll(() => told(page, 'question is closed')).toEqual([expect.stringContaining('"answer":"Half past seven"')])
  expect(await told(page, 'Open question')).toHaveLength(1)
})

test('an approval from a call only leads to the chat @phone', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  await open()
  const call = await startCall(page)
  await hear({ type: 'session.started' })
  await speak(page, hear, 0, 'Email the studio')
  await expect.poll(() => server.sent('chat.send')).toHaveLength(1)
  const { commandId, callId, body } = server.sent('chat.send')[0]!
  const email = { ...approval, id: id(810), groupId: commandId }
  server.replies.set('chat.history', { ...history, prompts: { items: [...history.prompts.items, email] },
    messages: [...history.messages, mine({ id: commandId, callId, body, seq: 50 }), reply({ id: id(811), seq: 51, replyTo: commandId, body: 'I drafted the email.' })] })
  await server.changed()
  if (!phone()) await call.getByRole('button', { name: 'Show transcript' }).click()
  await call.getByRole('button', { name: 'Review “Send email” in the chat' }).click()
  await expect(page.locator(`[data-prompt="${email.id}"]`).getByRole('button', { name: 'Review Send email' })).toBeInViewport()
  expect(server.sent('POST /v1/chat/prompts')).toEqual([])
})

test('a call that cannot start or breaks off says so and keeps what was said', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  await open('#chat/' + railTopic)
  await page.evaluate(() => {
    const devices = navigator.mediaDevices, allowed = devices.getUserMedia
    devices.getUserMedia = async () => {
      devices.getUserMedia = allowed
      throw new DOMException('Permission denied', 'NotAllowedError')
    }
  })
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await expect(page.getByRole('dialog')).toContainText('microphone is blocked')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('.call-bar')).toContainText('Listening')
  await hear({ type: 'session.started' }, said('input', 100, 'Hello'))
  await page.evaluate(() => (window as any).channel.onclose())
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Call again' })).toBeVisible()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{ topicId: railTopic, turns: [{ text: 'Hello' }] }])
})

test('a call transcript that could not be saved stays and is sent again unchanged', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server), records: unknown[] = []
  await page.route('**/v1/chat/calls', (route) => {
    records.push(route.request().postDataJSON())
    return records.length < 4 ? route.fulfill({ status: 503, json: { error: 'chat_unavailable' } }) : route.fallback()
  })
  await open()
  const line = await startCall(page), chat = page.locator('.room-content')
  await hear({ type: 'session.started' })
  await speak(page, hear, 0, 'Set up a topic for a new TV')
  await expect.poll(() => server.sent('chat.send')).toHaveLength(1)
  const { commandId, callId, body } = server.sent('chat.send')[0]!
  const show = async (...messages: object[]) => {
    server.replies.set('chat.history', { ...history, messages: [...history.messages, mine({ id: commandId, callId, body, seq: 50 }), ...messages] })
    await server.changed()
  }
  await show()
  await line.getByRole('button', { name: 'End', exact: true }).click()
  // The page tries three times by itself, then asks the owner.
  const retry = page.getByRole('button', { name: 'Retry saving transcript' })
  await appears(page, retry)
  expect(records).toHaveLength(3)
  // Nobody heard an answer that arrives now, so it does not wait for the transcript.
  await show(reply({ id: id(902), seq: 60, replyTo: commandId, body: 'It is 20% cheaper today.' }))
  await expect(chat.getByText('It is 20% cheaper today.')).toBeVisible()
  await expect(chat.getByText('Set up a topic for a new TV')).toHaveCount(0)
  await page.clock.runFor(5000) // The notice about it lies over the button for a moment.
  await retry.click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{ id: callId, turns: [{ text: 'Set up a topic for a new TV' }] }])
  expect(records[3]).toEqual(records[0])
})

test('a file is uploaded in parts before the message', async ({ page, server, open }) => {
  server.replies.set('file.put', {})
  await open()
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.alloc(70000, 'a') })
  await page.getByLabel('Message Pip').press('Enter')
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ body: 'What’s in this file?', file: { kind: 'text', name: 'notes.txt', size: 70000 } }])
  expect(server.sent('file.put').map((p) => [p.part, p.preview])).toEqual([[0, false], [1, false]])
  expect(server.calls.findLastIndex((c) => c.via === 'file.put')).toBeLessThan(server.calls.findIndex((c) => c.via === 'chat.send'))
})

// Real pixels, because the browser decodes each image to make its preview.
async function paste(page: Page, names: string[], from = 0, text = '', html = '') {
  await page.getByLabel('Message Pip').evaluate(async (input, { names, from, text, html }) => {
    const clipboard = new DataTransfer()
    for (const [i, name] of names.entries()) {
      const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: i % 2 ? 420 : 220 })
      const g = canvas.getContext('2d')!
      g.fillStyle = ['#3f7d6b', '#c98a4b', '#5b7fb5', '#a35d6a', '#7d6bb0', '#8a9a45', '#444'][from + i]!
      g.fillRect(0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done))
      clipboard.items.add(new File([blob!], name, { type: 'image/png' }))
    }
    if (text) clipboard.setData('text/plain', text)
    if (html) clipboard.setData('text/html', html)
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }))
  }, { names, from, text, html })
}
const manyImages = { ...history, capabilities: { ...history.capabilities, features: [...history.capabilities.features, 'multipleImages'] } }

test('several pasted images go out as one message', async ({ page, server, open }) => {
  server.replies.set('file.put', {})
  server.replies.set('chat.history', manyImages)
  await open()
  await paste(page, ['image.png', 'image.png', 'image.png'])
  await paste(page, ['plan.png'], 3)
  const tray = page.locator('.attached-image')
  await expect(tray).toHaveCount(4)
  await page.getByRole('button', { name: 'Remove image 2, image.png' }).click()
  await expect(tray).toHaveCount(3)
  // A failed send keeps the images, and the retry repeats every ID.
  server.replies.set('chat.send', Error('work_busy'))
  await page.getByLabel('Message Pip').press('Enter')
  await expect(page.locator('#notice')).toHaveText('Still busy. Try again in a moment.')
  await expect(tray).toHaveCount(3)
  server.replies.delete('chat.send')
  await page.getByLabel('Message Pip').press('Enter')
  await expect(tray).toHaveCount(0)
  const [first, second] = server.sent('chat.send')
  expect(second).toEqual(first)
  expect(first).toMatchObject({ body: 'What’s in these images?', file: { kind: 'image', name: 'image.png' }, moreImages: [{ kind: 'image', name: 'image.png' }, { kind: 'image', name: 'plan.png' }] })
  const ids = [first!.commandId, ...first!.moreImages.map((f: { id: string }) => f.id)]
  expect(new Set(ids).size).toBe(3)
  expect([...new Set(server.sent('file.put').map((p) => p.id))]).toEqual(ids)
})

test('text and images from one paste both arrive', async ({ page, server, open }) => {
  server.replies.set('chat.history', manyImages)
  await open()
  const tray = page.locator('.attached-image'), input = page.getByLabel('Message Pip')
  // A spreadsheet or document adds a picture of its own text.
  await paste(page, ['image.png'], 0, 'Double\t410', '<table><tr><td>Double</td><td>410</td></tr></table>')
  await expect(input).toHaveText('Double 410')
  await expect(tray).toHaveCount(0)
  await input.fill('')
  // Copy Image brings an address, a copied file its name.
  await paste(page, ['image.png'], 0, 'https://example.com/a.png', '<meta charset="utf-8"><img src="https://example.com/a.png">')
  await paste(page, ['image.png'], 1, 'https://example.com/a.png')
  await paste(page, ['1.png', '2.png'], 2, '1.png\n2.png')
  await expect(tray).toHaveCount(4)
  await expect(input).toHaveText('Image 1 Image 2 Image 3 Image 4')
  // A copied message keeps each image at its place, and lands at the cursor.
  await input.fill('Hi  there')
  await input.press('Home')
  for (let i = 0; i < 3; i++) await input.press('ArrowRight')
  await paste(page, ['image.png'], 4, 'is this\n\nfree?', '<p>is this</p><img src="https://example.com/a.png"><p>free?</p>')
  await expect(tray).toHaveCount(5)
  await input.pressSequentially('!')
  await expect(input).toHaveText('Hi is this Image 5 free?! there')
  server.replies.set('file.put', {})
  await input.press('Enter')
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ body: 'Hi is this [Image 5]\n\nfree?! there' }])
})

test('an image has its place in the text', async ({ page, server, open }) => {
  server.replies.set('file.put', {})
  server.replies.set('chat.history', manyImages)
  await open()
  const input = page.getByLabel('Message Pip')
  await input.pressSequentially('Make')
  await paste(page, ['kitchen.png'])
  await input.pressSequentially('look like')
  await paste(page, ['hotel.png'], 1)
  await input.pressSequentially('or')
  await paste(page, ['garden.png'], 2)
  await expect(input).toHaveText('Make Image 1 look like Image 2 or Image 3')
  // Without its image a chip leaves, and the others get their new number.
  await page.getByRole('button', { name: 'Remove image 1, kitchen.png' }).click()
  await expect(input).toHaveText('Make look like Image 1 or Image 2')
  const move = (end: boolean) => input.evaluate((e, end) => {
    getSelection()!.selectAllChildren(e)
    if (end) getSelection()!.collapseToEnd()
    else getSelection()!.collapseToStart()
  }, end)
  await move(false)
  await input.pressSequentially('Please')
  await input.press('Shift+Enter')
  await move(true)
  await input.press('Shift+Enter')
  await input.pressSequentially('Thanks')
  await input.press('Enter')
  await expect(input).toHaveText('')
  expect(server.sent('chat.send')).toMatchObject([{ body: expect.stringMatching(/^Please\nMake look like \[Image 1\] or \[Image 2\] ?\nThanks$/), file: { name: 'hotel.png' }, moreImages: [{ name: 'garden.png' }] }])
})

test('chips survive a visit to another conversation and a copy', async ({ page, server, open }) => {
  server.replies.set('chat.history', manyImages)
  await open()
  const input = page.getByLabel('Message Pip')
  await input.pressSequentially('See')
  await paste(page, ['hotel.png'])
  await input.press('ControlOrMeta+a')
  const copied = await input.evaluate((e) => {
    const clipboardData = new DataTransfer()
    e.dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }))
    return clipboardData.getData('text/plain')
  })
  expect(copied.trim()).toBe('See [Image 1]')
  await page.evaluate((topic) => { location.hash = 'chat/' + topic }, railTopic)
  await expect(input).toHaveText('')
  await page.evaluate(() => { location.hash = 'chat' })
  await expect(input.locator('.image-chip img')).toHaveCount(1)
  await expect(input).toHaveText('See Image 1')
})

test('images have a limit and never travel with a document', async ({ page, server, open }) => {
  server.replies.set('chat.history', manyImages)
  await open()
  await paste(page, ['1.png', '2.png', '3.png', '4.png', '5.png', '6.png', '7.png'])
  await expect(page.locator('.attached-image')).toHaveCount(6)
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a') })
  await expect(page.locator('#notice')).toContainText('Only images')
  await expect(page.locator('.attached-image')).toHaveCount(6)
})

test('a message shows all of its images', async ({ page, server, open }) => {
  const jpeg = Buffer.from(await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 60, height: 40 })
    const g = canvas.getContext('2d')!
    g.fillStyle = '#5b7fb5'
    g.fillRect(0, 0, 60, 40)
    return canvas.toDataURL('image/jpeg').split(',')[1]!
  }), 'base64')
  const picture = (n: number) => ({ id: id(n), topicId: chatId, name: `Room ${n - 89}.jpg`, kind: 'image', size: 90000, digest: 'a'.repeat(64), rev: 1, thumbnailSize: jpeg.length })
  server.replies.set('file.get', (q: Record<string, unknown>) => ({ part: { ...q, data: jpeg.toString('base64') } }))
  server.replies.set('chat.history', { ...manyImages, messages: [...history.messages, {
    id: id(90), seq: 44, rev: 1, author: 'owner', state: 'completed', createdAt: '2031-05-03T08:40:00Z', body: 'Is [Image 2] quieter than [Image 4]? Not [Image 5].',
    file: picture(90), moreImages: [picture(91), picture(92), picture(93)],
  }] })
  await open()
  const images = page.locator('.picture-set img')
  await expect(images).toHaveCount(4)
  await expect.poll(() => images.evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth === 60))).toBe(true)
  await expect(page.locator('.bubble').last()).toHaveText('Is Image 2 quieter than Image 4? Not [Image 5].')
  await page.getByRole('button', { name: 'Open image 2, Room 2.jpg' }).click()
  await expect(page.getByRole('img', { name: 'Room 2.jpg' }).last()).toHaveClass('large-picture')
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

test('a new server starts with setup', async ({ page, server }) => {
  server.replies.set('GET /v1/settings', { ...settings, identity: { rev: 0, name: '', color: 'Lake' } })
  server.replies.set('GET /v1/settings/login', { create: false, hatched: false, passkey: '' })
  server.replies.set('GET /v1/settings/plan', { status: 'connected' })
  await page.goto('/')
  await page.getByLabel('Password', { exact: true }).fill('fixture password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'What will you call me?' })).toBeVisible()
  await page.getByLabel('Assistant name').fill('Robin')
  await page.getByRole('button', { name: 'Name my assistant' }).click()
  await expect(page.getByRole('heading', { name: 'Hi, I’m Robin! What should I call you?' })).toBeVisible()
})

test('pairing shows a single-use code', async ({ page, server, open }) => {
  server.replies.set('POST /v1/settings/devices', { code: 'ABCD-EFGH', expires: '2031-05-03T09:05:00Z', qr: '' })
  await open('#settings/devices')
  await page.getByRole('button', { name: 'Pair device' }).click()
  await page.getByRole('button', { name: 'Create setup code' }).click()
  await expect(page.getByLabel('One-time setup code')).toHaveValue(/^WB1\|http:\/\/127\.0\.0\.1:\d+\|ABCD-EFGH$/)
  expect(server.sent('POST /v1/settings/devices')).toMatchObject([{ action: 'issue' }])
})
