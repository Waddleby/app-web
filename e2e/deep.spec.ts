import type { Page } from '@playwright/test'
import { chatId, documentPage, history, id, railTopic, savedPanel, settings, topicHistory, weatherReply, workspace } from './fixtures'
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
/** A slow machine must not change the timer of a call in its screenshot. */
async function still(page: Page, look: () => Promise<void>) {
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1100))
  await page.evaluate(() => {
    for (const e of document.querySelectorAll('.call-go small > :first-child')) e.textContent = e.textContent!.replace(/^\d+:\d\d/, '0:00')
    for (const e of document.querySelectorAll('.call-screen time')) e.textContent = '0:01'
  })
  await look()
  await page.clock.resume()
}
const said = (who: 'input' | 'output', start: number, delta: string) => ({ type: `session.${who}_transcript.delta`, start_ms: start, end_ms: start + 800, delta })
const toPip = (page: Page) => page.evaluate(() => (window as any).channel.sent.map((e: any) => e.content))

test('a voice call delegates work and saves its transcript @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  const hear = await fakeCall(page, server)
  await open()
  const dial = page.getByRole('button', { name: 'Start voice call' })
  await dial.click()
  await expect(page.getByText('OpenAI receives your microphone audio, your name and the latest messages of this chat.')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  expect(await page.evaluate(() => (window as any).asked)).toBeUndefined()
  await dial.click()
  await page.getByRole('button', { name: 'Start call' }).click()
  // On a phone the call fills the screen. Nothing behind it can be reached.
  const call = page.locator(phone ? '.call-screen' : '.call-bar')
  await expect(call).toContainText('Listening')
  await expect(dial).toBeHidden()
  // The call has the place of the picture.
  await expect(page.locator('.who')).toBeHidden()
  await hear({ type: 'session.started' }, said('input', 100, 'Check the trains'),
    { type: 'session.delegation.created', offset_ms: 950, delegation: { id: 'd1', target: 'client' } })
  await expect.poll(() => server.sent('chat.send')).toMatchObject([{ chatId, body: 'Check the trains', voiceRequest: true }])
  await expect(call).toContainText('Working')
  await hear(said('output', 1000, 'On it.'))
  // What was said shows only when asked for.
  await expect(call).not.toContainText('On it.')
  const end = call.getByRole('button', { name: 'End', exact: true }), place = await end.boundingBox()
  await call.getByRole('button', { name: phone ? 'Captions' : 'Show transcript' }).click()
  await expect(call).toContainText(phone ? 'Pip On it.' : 'You: Check the trainsPip: On it.')
  expect(await end.boundingBox()).toEqual(place)
  await still(page, () => look('call'))
  await call.getByRole('button', { name: 'Mute', exact: true }).click()
  expect(await page.evaluate(() => (window as any).track.enabled)).toBe(false)
  // An update draws the messages again and leaves the focus on the button.
  await server.changed()
  await expect(call.getByRole('button', { name: 'Unmute' })).toBeFocused()
  if (phone) {
    await expect(page.locator('.room')).toHaveAttribute('inert', '')
    await call.getByRole('button', { name: 'Show the chat' }).click()
    const line = page.locator('.call-bar')
    for (const name of ['Unmute', 'End', 'Open the call']) expect((await line.getByRole('button', { name }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await expect(page.locator('.who')).toBeHidden()
    await look('call-bar')
    await line.getByRole('button', { name: 'Open the call' }).click()
    await expect(line).toBeHidden()
    await call.getByRole('button', { name: 'Show the chat' }).click()
    await page.getByRole('button', { name: 'Ask on the side' }).click()
    await line.getByRole('button', { name: 'End', exact: true }).click()
  } else {
    await page.keyboard.press('Escape')
    await expect(call.getByText('On it.')).toBeHidden()
    await expect(call.getByRole('button', { name: 'Show transcript' })).toBeFocused()
    await end.click()
  }
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{
    chatId, turns: [{ owner: true, startMs: 100, text: 'Check the trains' }, { owner: false, startMs: 1000, text: 'On it.' }],
  }])
  expect(await page.evaluate(() => (window as any).stopped)).toBe(true)
  await expect(page.locator('.call-bar, .call-screen')).toHaveCount(0)
  await expect(page.locator('[inert]')).toHaveCount(0)
  await expect(dial).toBeVisible()
  await expect(page.locator('.who')).toBeVisible()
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
  const line = page.locator('.call-bar')
  await expect(line).toContainText('Pip')
  await expect(line).toContainText('Working')
  // The open topic keeps its name.
  await expect(page.locator('.who')).toContainText('Rail trip')
  await still(page, () => look('call-elsewhere'))
  const id = server.sent('chat.send')[0]!.commandId
  server.replies.set('chat.history', (body: any) => body.scope === chatId ? { ...history, messages: [...history.messages,
    { ...history.messages[0]!, id, seq: 50 }, { ...history.messages[1]!, id: workspace.documents[0]!.id, seq: 51, replyTo: id, body: 'Two trains fit.' }] } : topicHistory)
  await server.changed()
  await expect.poll(() => toPip(page)).toContainEqual(expect.stringContaining('Two trains fit.'))
  await expect(line).toContainText('Listening')
  await page.getByRole('button', { name: 'Back to Pip' }).click()
  await expect(page.locator('.who')).toBeHidden()
  // It stays in reach over an item that covers the chat.
  await page.getByRole('button', { name: /Packing list/ }).first().click()
  await page.getByLabel('Use the whole window').click()
  await line.getByRole('button', { name: 'End' }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toHaveLength(1)
  expect(server.sent('POST /v1/chat/calls')[0]!.topicId).toBeUndefined()
})

test('the server sends the requests of a managed call and returns every result @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  const hear = await fakeCall(page, server)
  const capabilities = { ...history.capabilities, features: [...history.capabilities.features, 'managedCalls'] }
  server.replies.set('chat.history', { ...history, capabilities })
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', greeting: 'Say hello.', managed: true })
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await expect.poll(() => server.sent('POST /v1/chat/voice')).toHaveLength(1)
  const { callId } = server.sent('POST /v1/chat/voice')[0]!
  const call = page.locator(phone ? '.call-screen' : '.call-bar'), chat = page.locator('.room-content')
  // Nothing is heard before the server's answer connects the call.
  await expect(call).toContainText('Listening')
  await hear({ type: 'session.started' }, said('input', 100, 'Research quiet hotels in Bern'),
    { type: 'session.delegation.created', offset_ms: 950, delegation: { id: 'd1', target: 'client' } })
  // The request arrives from the server, in the conversation of the call.
  const link = { id: id(710), kind: 'research', cadence: 'once', delivery: false, detail: 'Quiet hotels in Bern', outcome: 'scheduled', topicId: chatId, when: '2031-05-03T08:30:00Z' }
  const search = { ...workspace.schedules[0]!, id: link.id, kind: 'research', cadence: 'once', detail: link.detail, topicId: chatId, running: true, dueAt: undefined }
  const asked = { ...history.messages[0]!, id: id(720), callId, body: 'Research quiet hotels in Bern', seq: 50, state: 'running' }
  const reply = { ...history.messages[1]!, documents: undefined, requests: undefined, id: id(721), seq: 51, replyTo: asked.id, body: 'I started looking.', scheduleLinks: [link] }
  const show = async (messages: object[], schedules: object[] = []) => {
    server.replies.set('chat.history', { ...history, capabilities, messages: [...history.messages, ...messages], workspace: { ...workspace, schedules: [...workspace.schedules, ...schedules] } })
    await server.changed()
  }
  await show([asked])
  await expect(call).toContainText('Working')
  await expect(chat.getByText('Research quiet hotels in Bern')).toHaveCount(0)
  // The talk goes on while the search runs.
  await show([{ ...asked, state: 'completed' }, reply], [search])
  await expect(call).toContainText('Listening and researching')
  await still(page, () => look('call-researching'))
  await call.getByRole('button', { name: 'Mute', exact: true }).click()
  await expect(call).toContainText('Microphone muted')
  await call.getByRole('button', { name: 'Unmute' }).click()
  await show([{ ...asked, state: 'completed' }, reply])
  await expect(call).toContainText('Listening')
  await expect(call).not.toContainText('researching')
  if (!phone) await call.getByRole('button', { name: 'Show transcript' }).click()
  await call.getByRole('button', { name: 'Stop speaking' }).click()
  await call.getByRole('button', { name: 'Turn voice on' }).click()
  await expect.poll(() => toPip(page)).toContainEqual(expect.stringContaining('turned your voice back on'))
  // This page sent no request and repeated no reply.
  expect(server.sent('chat.send')).toEqual([])
  expect((await toPip(page)).filter((v: string | undefined) => v?.includes('I started looking.'))).toEqual([])
  await call.getByRole('button', { name: 'End', exact: true }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{ id: callId, chatId }])
})

test('a managed call follows its own chat while another one is open', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  const capabilities = { ...history.capabilities, features: [...history.capabilities.features, 'managedCalls'] }
  server.replies.set('chat.history', { ...history, capabilities })
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', managed: true })
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await expect.poll(() => server.sent('POST /v1/chat/voice')).toHaveLength(1)
  const { callId } = server.sent('POST /v1/chat/voice')[0]!
  await hear({ type: 'session.started' })
  await page.getByRole('button', { name: 'Chats' }).click()
  await page.getByRole('link', { name: 'Rail trip' }).click()
  const line = page.locator('.call-bar')
  await expect(line).toContainText('Listening')
  const asked = (state: string) => (body: any) => body.scope === chatId
    ? { ...history, capabilities, messages: [...history.messages, { ...history.messages[0]!, id: id(720), callId, seq: 50, state }] } : topicHistory
  server.replies.set('chat.history', asked('running'))
  await server.changed()
  await expect(line).toContainText('Working')
  server.replies.set('chat.history', asked('completed'))
  await server.changed()
  await expect(line).toContainText('Listening')
})

test('a call shows the images and cards of its answers @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  const hear = await fakeCall(page, server)
  const capabilities = { ...history.capabilities, features: [...history.capabilities.features, 'managedCalls'] }
  server.replies.set('chat.history', { ...history, capabilities })
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', managed: true })
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  const call = page.locator(phone ? '.call-screen' : '.call-bar'), chat = page.locator('.room-content')
  await expect(call).toContainText('Listening')
  await hear({ type: 'session.started' })
  const { callId } = server.sent('POST /v1/chat/voice')[0]!
  const turn = (n: number, body: string, answer: string, panel: object, extra = {}) => [
    { ...history.messages[0]!, id: id(730 + n), callId, body, seq: 50 + n * 2 },
    { ...history.messages[1]!, documents: undefined, requests: undefined, id: id(740 + n), seq: 51 + n * 2, replyTo: id(730 + n), body: answer, panel, ...extra }]
  const show = async (messages: object[], requests: object[] = []) => {
    server.replies.set('chat.history', { ...history, capabilities, messages: [...history.messages, ...messages], workspace: { ...workspace, requests: [...workspace.requests, ...requests] } })
    await server.changed()
  }
  const images = turn(1, 'Show me the pictures from the trip', 'They are on your screen.', savedPanel)
  await show(images)
  const card = call.getByRole('region', { name: 'Images from Rail trip' })
  await expect(card.locator('.lead img')).toHaveAttribute('src', /^blob:/)
  // An own image leads nowhere. The chat behind the call doesn't repeat it.
  await expect(card.getByRole('link')).toHaveCount(0)
  await expect(chat.getByRole('region', { name: 'Images from Rail trip' })).toHaveCount(0)
  await expect(call.getByText('1 of 1')).toBeHidden()
  await still(page, () => look('call-images'))
  // The voice knows once what is on the screen.
  const about = async (text: string) => (await toPip(page)).filter((v: string | undefined) => v?.includes(text))
  await server.changed()
  expect(await about('Now on the caller’s screen')).toEqual([expect.stringContaining('"rows":["Image 1: 3 May 2031, 10:00"')])
  // The next card takes its place, and the first one stays in reach.
  const weather = (weatherReply.messages[1] as { panel: object }).panel
  await show([...images, ...turn(2, 'And the weather?', 'Rain until two.', weather)])
  await expect(call.getByRole('region', { name: 'Weather in Lucerne' })).toBeVisible()
  await expect(call.getByText('2 of 2')).toBeVisible()
  await still(page, () => look('call-card'))
  await call.getByRole('button', { name: 'Earlier card' }).click()
  await expect(card).toBeVisible()
  await call.getByRole('button', { name: 'Hide' }).click()
  await expect(card).toBeHidden()
  await server.changed()
  await expect(card).toBeHidden()
  await call.getByRole('button', { name: 'Weather in Lucerne Show' }).click()
  await expect(call.getByRole('region', { name: 'Weather in Lucerne' })).toBeVisible()
  // A question goes first.
  const question = { id: id(800), topicId: chatId, messageId: id(743), state: 'pending', targetRev: 0,
    presentation: { kind: 'ask_feedback', version: 1, mode: 'single', prompt: 'What time suits you?', options: [{ id: '1', label: 'Seven' }, { id: '2', label: 'Eight' }] },
    proposal: { tool: 'ask_feedback', detail: 'What time suits you?' } }
  await show(images, [question])
  await expect(call.getByText('What time suits you?').filter({ visible: true })).toBeVisible()
  await expect(card).toBeHidden()
  await show(images)
  await expect(card).toBeVisible()
  // On a phone the large picture is not left behind the call.
  await card.getByRole('button', { name: 'Enlarge Sent 3 May 2031, 10:00' }).click()
  await expect(page.locator('.stage .large-picture, .large-picture')).toBeVisible()
  if (phone) await expect(call).toBeHidden()
})

test('spoken questions stay with their call @phone', async ({ page, server, open, look }) => {
  const hear = await fakeCall(page, server)
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  const ask = async (n: number, words: string) => {
    await hear(said('input', n * 10000, words), { type: 'session.delegation.created', offset_ms: n * 10000 + 850, delegation: { id: 'd' + n, target: 'client' } })
    await expect.poll(() => server.sent('chat.send')).toHaveLength(n)
    const { commandId, callId, body } = server.sent('chat.send')[n - 1]!
    return { ...history.messages[0]!, id: commandId, callId, body, seq: 50 + n * 2 }
  }
  const answer = (to: { id: string; seq: number }, n: number, extra: object) =>
    ({ ...history.messages[1]!, documents: undefined, requests: undefined, id: id(900 + n), seq: to.seq + 1, replyTo: to.id, ...extra })
  const show = async (...messages: object[]) => {
    server.replies.set('chat.history', { ...history, messages: [...history.messages, ...messages], workspace: { ...workspace, work: [...workspace.work, prices] } })
    await server.changed()
  }
  // The task came out of the second request.
  const prices = { id: id(700), kind: 'task', topicId: chatId, title: 'Compare TV prices', group: 'progress', phase: 'working', line: 'Reading reviews', messageId: id(902) }
  await hear({ type: 'session.started' })
  const weather = await ask(1, 'How is the weather?')
  const forecast = answer(weather, 1, { body: 'Take an umbrella until two.', panel: (weatherReply.messages[1] as { panel: object }).panel })
  await show(weather, forecast)
  await expect.poll(() => toPip(page)).toContainEqual(expect.stringContaining('Take an umbrella'))
  const chat = page.locator('.room-content')
  await expect(chat.getByText('How is the weather?')).toHaveCount(0)
  await expect(chat.getByText('Take an umbrella until two.')).toHaveCount(0)
  const tv = await ask(2, 'Set up a topic for a new TV')
  const created = answer(tv, 2, { body: 'I created the topic.', topicLinks: [railTopic] })
  await show(weather, forecast, tv, created)
  await expect(chat.getByText('Set up a topic for a new TV')).toHaveCount(0)
  const late = await ask(3, 'Find a dinner table')
  await page.getByRole('button', { name: 'End', exact: true }).filter({ visible: true }).click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toHaveLength(1)
  const record = server.sent('POST /v1/chat/calls')[0]!
  expect(record.id).toBe(weather.callId)
  const call = { ...history.messages[0]!, id: record.id, seq: 60, body: 'Call ended', state: 'stored', call: { seconds: 40, summary: 'You asked about the weather.', summarized: true } }
  server.replies.set('GET /v1/chat/calls/' + record.id, record)
  await show(weather, forecast, tv, created, { ...late, state: 'running' }, call)
  const entry = page.locator('#message-' + record.id)
  await expect(entry.getByRole('button', { name: /Rail trip/ })).toBeVisible()
  await expect(entry.getByRole('button', { name: /Compare TV prices/ })).toBeVisible()
  await expect(chat.getByText('Compare TV prices')).toHaveCount(1)
  await expect(entry.getByText('Working on “Find a dinner table”')).toBeVisible()
  await look('call-results')
  // This answer came after hanging up, so nobody heard it.
  await show(weather, forecast, tv, created, late, call, answer({ id: late.id, seq: 60 }, 3, { body: 'Lake Hotel has a table at seven.' }))
  await expect(chat.getByText('Lake Hotel has a table at seven.')).toBeVisible()
  for (const words of ['How is the weather?', 'Set up a topic', 'Find a dinner table']) await expect(chat.getByText(words)).toHaveCount(0)
  await chat.getByRole('button', { name: /Call ended/ }).click()
  const sheet = page.getByLabel('Call transcript')
  // What was said comes first. A forecast opens on request.
  await expect(sheet.getByText('Take an umbrella until two.')).toBeHidden()
  await sheet.getByText('2 answers in full').click()
  await expect(sheet.getByText('Take an umbrella until two.')).toBeVisible()
  await expect(sheet.getByRole('region', { name: 'Weather in Lucerne' })).toBeVisible()
  await expect(sheet.getByText('How is the weather?')).toBeVisible()
  await look('call-transcript')
})

test('a question from a call is answered in the call @phone', async ({ page, server, open, look }) => {
  const phone = test.info().project.name === 'phone'
  const hear = await fakeCall(page, server)
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await hear({ type: 'session.started' }, said('input', 100, 'Book a table'),
    { type: 'session.delegation.created', offset_ms: 950, delegation: { id: 'd1', target: 'client' } })
  await expect.poll(() => server.sent('chat.send')).toHaveLength(1)
  const { commandId, callId, body } = server.sent('chat.send')[0]!
  const question = { id: id(800), topicId: chatId, messageId: id(801), state: 'pending', targetRev: 0,
    presentation: { kind: 'ask_feedback', version: 1, mode: 'single', prompt: 'What time suits you?', options: [{ id: '1', label: 'Seven' }, { id: '2', label: 'Eight' }] },
    proposal: { tool: 'ask_feedback', detail: 'What time suits you?' } }
  const messages = [...history.messages, { ...history.messages[0]!, id: commandId, callId, body, seq: 50 },
    { ...history.messages[1]!, documents: undefined, id: id(801), seq: 51, replyTo: commandId, body: 'What time suits you?', requests: [question] }]
  server.replies.set('chat.history', { ...history, messages, workspace: { ...workspace, requests: [...workspace.requests, question] } })
  await server.changed()
  const call = page.locator(phone ? '.call-screen' : '.call-bar'), chat = page.locator('.room-content')
  if (!phone) {
    // The question shows by itself. Its choices open over the chat.
    await expect(call.getByRole('button', { name: 'Seven' })).toBeHidden()
    await still(page, () => look('call-asks'))
    await call.getByRole('button', { name: 'What time suits you? Answer' }).click()
    await expect(call.getByRole('button', { name: 'Seven' })).toBeFocused()
  }
  await expect(call.getByText('What time suits you?').filter({ visible: true })).toBeVisible()
  await expect(chat.getByText('What time suits you?')).toHaveCount(0)
  // An older question stays where it was asked.
  await expect(chat.getByText('Which rooms work?')).toHaveCount(1)
  await expect(call.getByText('Which rooms work?')).toHaveCount(0)
  await call.getByLabel('Write an answer').fill('Half past seven')
  await server.changed()
  await expect(call.getByLabel('Write an answer')).toBeFocused()
  await still(page, () => look('call-question'))
  await call.getByRole('button', { name: 'Send answer' }).click()
  await expect.poll(() => server.sent('work.change')).toMatchObject([{ action: 'answer', target: question.id, answer: 'Half past seven' }])
  // Without an answer, the question waits in the chat after hanging up.
  await call.getByRole('button', { name: 'End', exact: true }).click()
  await server.changed()
  await expect(chat.getByText('What time suits you?')).toBeVisible()
})

test('an email from a call is reviewed next to its text @phone', async ({ page, server, open }) => {
  const phone = test.info().project.name === 'phone'
  const hear = await fakeCall(page, server)
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await hear({ type: 'session.started' }, said('input', 100, 'Email the studio'),
    { type: 'session.delegation.created', offset_ms: 950, delegation: { id: 'd1', target: 'client' } })
  await expect.poll(() => server.sent('chat.send')).toHaveLength(1)
  const { commandId, callId, body } = server.sent('chat.send')[0]!
  const letter = { ...workspace.requests.find((r) => r.proposal.tool === 'connector_write')!, id: id(810), messageId: id(811) }
  const item = { id: letter.id, kind: 'request', topicId: chatId, title: 'The studio knows', group: 'needs', phase: 'decide', line: 'Email ready to review', requestId: letter.id, messageId: id(811) }
  server.replies.set('chat.history', { ...history, messages: [...history.messages, { ...history.messages[0]!, id: commandId, callId, body, seq: 50 },
    { ...history.messages[1]!, documents: undefined, id: id(811), seq: 51, replyTo: commandId, body: 'I drafted the email.', requests: [letter] }],
  workspace: { ...workspace, requests: [...workspace.requests, letter], work: [...workspace.work, item] } })
  await server.changed()
  if (!phone) await page.getByRole('button', { name: 'Show transcript' }).click()
  await page.getByRole('button', { name: 'Review “Garden room on Friday” in the chat' }).click()
  await expect(page.locator('#message-' + id(811)).getByRole('button', { name: /The studio knows/ })).toBeInViewport()
  expect(server.sent('work.change')).toEqual([])
})

test('a question from a call is answered by voice', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  const ask = async (n: number, words: string) => {
    await hear(said('input', n * 10000, words), { type: 'session.delegation.created', offset_ms: n * 10000 + 850, delegation: { id: 'd' + n, target: 'client' } })
    await expect.poll(() => server.sent('chat.send')).toHaveLength(n)
    return server.sent('chat.send')[n - 1]!
  }
  await hear({ type: 'session.started' })
  const first = await ask(1, 'Book a table')
  const question = { id: id(800), topicId: chatId, messageId: id(801), state: 'pending', targetRev: 0, answer: undefined as string | undefined,
    presentation: { kind: 'ask_feedback', version: 1, mode: 'single', prompt: 'What time suits you?', options: [{ id: '1', label: 'Seven' }, { id: '2', label: 'Eight' }] },
    proposal: { tool: 'ask_feedback', detail: 'What time suits you?' } }
  const reply = (to: string, n: number, extra: object) => ({ ...history.messages[1]!, documents: undefined, requests: undefined, id: id(800 + n), seq: 50 + n, replyTo: to, ...extra })
  const messages: object[] = [...history.messages, { ...history.messages[0]!, id: first.commandId, callId: first.callId, body: first.body, seq: 50 }, reply(first.commandId, 1, { body: 'What time suits you?', requests: [question] })]
  const show = async () => {
    server.replies.set('chat.history', { ...history, messages, workspace: { ...workspace, requests: [...workspace.requests, question] } })
    await server.changed()
  }
  await show()
  const call = page.locator('.call-bar')
  await call.getByRole('button', { name: /Answer$/ }).click()
  await expect(call).toContainText('Say your answer or choose one')
  // The voice learns the choices once. The older question in the chat is not part of the call.
  const about = async (text: string) => (await toPip(page)).filter((v: string | undefined) => v?.includes(text))
  await expect.poll(() => about('Open question')).toEqual([expect.stringContaining('"choices":["Seven","Eight"]')])
  await call.getByRole('button', { name: 'Mute', exact: true }).click()
  await expect(call).toContainText('Choose one')
  await expect(call).not.toContainText('Say your answer')
  await call.getByRole('button', { name: 'Unmute' }).click()
  const second = await ask(2, 'Seven')
  expect(second).toMatchObject({ body: 'Seven', voiceRequest: true, callId: first.callId })
  question.state = 'answered'
  question.answer = 'Seven'
  messages.push({ ...history.messages[0]!, id: second.commandId, callId: second.callId, body: 'Seven', seq: 60 }, reply(second.commandId, 11, { body: 'Seven it is.' }))
  await show()
  await expect(call.locator('.call-question')).toBeHidden()
  await expect(call.getByRole('button', { name: /Answer$/ })).toBeHidden()
  await expect.poll(() => about('question is closed')).toEqual([expect.stringContaining('"answer":"Seven"')])
  expect(await about('Open question')).toHaveLength(1)
  expect(server.sent('work.change')).toEqual([])
})

test('a blocked microphone says what to do', async ({ page, server, open }) => {
  await fakeCall(page, server)
  await open()
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError') } })
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await expect(page.getByRole('dialog')).toContainText('Your microphone is blocked')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('what was said stays with the call while its transcript is not saved', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  await open()
  await page.route('**/v1/chat/calls', (route) => route.fulfill({ status: 503, json: { error: 'chat_unavailable' } }))
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await hear({ type: 'session.started' }, said('input', 100, 'Set up a topic for a new TV'),
    { type: 'session.delegation.created', offset_ms: 950, delegation: { id: 'd1', target: 'client' } })
  await expect.poll(() => server.sent('chat.send')).toHaveLength(1)
  const { commandId, callId, body } = server.sent('chat.send')[0]!
  const asked = { ...history.messages[0]!, id: commandId, callId, body, seq: 50 }
  const made = { ...history.messages[1]!, documents: undefined, requests: undefined, id: id(901), seq: 51, replyTo: commandId, body: 'I created the topic.', topicLinks: [railTopic] }
  server.replies.set('chat.history', { ...history, messages: [...history.messages, asked, made] })
  await server.changed()
  await page.getByRole('button', { name: 'End', exact: true }).filter({ visible: true }).click()
  await page.clock.runFor(1100)
  await page.clock.runFor(6000)
  await expect(page.getByRole('button', { name: 'Retry saving transcript' })).toBeVisible()
  await server.changed()
  const chat = page.locator('.room-content')
  await expect(chat.getByText('Set up a topic for a new TV')).toHaveCount(0)
  await expect(chat.getByRole('button', { name: /Rail trip/ })).toBeVisible()
  // An answer that arrives now was not heard.
  server.replies.set('chat.history', { ...history, messages: [...history.messages, asked, made, { ...made, id: id(902), seq: 60, body: 'It is 20% cheaper today.', topicLinks: undefined }] })
  await server.changed()
  await expect(chat.getByText('It is 20% cheaper today.')).toBeVisible()
})

test('a call transcript is saved again before the owner has to', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  server.replies.set('chat.history', { ...history, messages: history.messages.slice(0, 1), approvals: [] })
  await open()
  let tries = 0
  await page.route('**/v1/chat/calls', (route) => ++tries < 5 ? route.fulfill({ status: 503, json: { error: 'chat_unavailable' } }) : route.fallback())
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  await hear({ type: 'session.started' }, said('input', 100, 'Hello'))
  // A short chat stays in view above the call.
  await expect(page.getByText('Can you check the trains')).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'End', exact: true }).filter({ visible: true }).click()
  await expect.poll(() => tries).toBe(1)
  await server.changed()
  await expect(page.getByText('Saving transcript…')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retry saving transcript' })).toHaveCount(0)
  await page.clock.runFor(6000)
  await expect(page.locator('#notice')).toContainText('transcript isn’t saved yet')
  await page.getByRole('button', { name: 'Retry saving transcript' }).click()
  await expect.poll(() => tries).toBe(4)
  await page.clock.runFor(1500)
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toHaveLength(1)
})

test('settings leave the controls of a call in reach @phone', async ({ page, server, open }) => {
  await fakeCall(page, server)
  await open()
  await page.getByRole('button', { name: 'Start voice call' }).click()
  await page.getByRole('button', { name: 'Start call' }).click()
  if (test.info().project.name === 'phone') await page.getByRole('button', { name: 'Show the chat' }).click()
  for (const width of test.info().project.name === 'phone' ? [390] : [900, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.evaluate(() => { location.hash = 'settings/activity' })
    await expect(page.locator('#settings')).toBeVisible()
    await page.locator('.call-bar').getByRole('button', { name: /^(Mute|Unmute)$/ }).click()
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
  await expect(page.getByRole('dialog')).toContainText('The connection closed, so the call ended.')
  await expect(page.getByRole('button', { name: 'Call again' })).toBeVisible()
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
  await expect(page.getByLabel('Message Pip')).toHaveText(/^Update the app "Trip planner" \(version 2\)/)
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

// Real pixels, because the browser decodes each image to make its preview.
// Tells whether the composer handled the paste. Otherwise the browser pastes the text.
async function paste(page: Page, names: string[], from = 0, text = '', html = '') {
  return page.getByLabel('Message Pip').evaluate(async (input, { names, from, text, html }) => {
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
    return !input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }))
  }, { names, from, text, html })
}
const manyImages = { ...history, capabilities: { ...history.capabilities, features: [...history.capabilities.features, 'multipleImages'] } }

test('several pasted images go out as one message @phone', async ({ page, server, open, look }) => {
  server.replies.set('file.put', {})
  server.replies.set('chat.history', manyImages)
  await open()
  await paste(page, ['image.png', 'image.png', 'image.png'])
  await paste(page, ['plan.png'], 3)
  const tray = page.locator('.attached-image')
  await expect(tray).toHaveCount(4)
  await look('images-chosen')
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

test('an image has its place in the text @phone', async ({ page, server, open, look }) => {
  server.replies.set('file.put', {})
  server.replies.set('chat.history', manyImages)
  await open()
  const input = page.getByLabel('Message Pip'), chips = input.locator('.image-chip')
  await input.pressSequentially('Make')
  await paste(page, ['kitchen.png'])
  await input.pressSequentially('look like')
  await paste(page, ['hotel.png'], 1)
  await input.pressSequentially('or')
  await paste(page, ['garden.png'], 2)
  await expect(input).toHaveText('Make Image 1 look like Image 2 or Image 3')
  await look('image-chips')
  // The chip goes as one piece and comes back. Its image stays attached.
  await input.press('Backspace')
  await input.press('Backspace')
  await expect(chips).toHaveCount(2)
  await expect(page.locator('.attached-image')).toHaveCount(3)
  await input.press('ControlOrMeta+z')
  await expect(chips).toHaveCount(3)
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
  await page.evaluate(() => { location.hash = 'chat/' + document.querySelector<HTMLElement>('[data-topic]')?.dataset.topic })
  await page.evaluate(() => { location.hash = 'chat' })
  await expect(input.locator('.image-chip img')).toHaveCount(1)
  await expect(input).toHaveText('See Image 1')
})

test('images have a limit and never travel with a document', async ({ page, server, open }) => {
  server.replies.set('chat.history', manyImages)
  await open()
  await paste(page, ['1.png', '2.png', '3.png', '4.png', '5.png', '6.png', '7.png'])
  await expect(page.locator('#notice')).toHaveText('You can send up to 6 images at once.')
  await expect(page.locator('.attached-image')).toHaveCount(6)
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a') })
  await expect(page.locator('#notice')).toHaveText('Only images can be sent together.')
  await expect(page.locator('.attached-image')).toHaveCount(6)
})

test('an older server gets one file per message', async ({ page, open }) => {
  await open()
  await paste(page, ['1.png', '2.png'])
  await expect(page.locator('#notice')).toHaveText('This server accepts one file per message.')
  await expect(page.locator('.attached-image')).toHaveCount(0)
  await paste(page, ['1.png'])
  await paste(page, ['2.png'])
  await expect(page.locator('.attached-image img')).toHaveAttribute('alt', '2.png')
  await expect(page.locator('.attached-image')).toHaveCount(1)
})

test('a message shows all of its images @phone', async ({ page, server, open, look }) => {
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
  await look('images-sent')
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
