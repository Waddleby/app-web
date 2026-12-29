import type { Page } from '@playwright/test'
import { chatId, history, id, settings } from './fixtures'
import { type Server, appears, expect, test } from './server'

// A call without a microphone, a network or OpenAI. `hear` plays an event from the voice service.
async function fakeCall(page: Page, server: Server) {
  server.replies.set('GET /v1/chat/voice', { enabled: true })
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', greeting: 'Say hello.' })
  server.replies.set('POST /v1/chat/calls', {})
  await page.addInitScript(() => {
    const w = window as any
    navigator.mediaDevices.getUserMedia = async () => {
      const track = w.track = { stop() { w.stopped = true }, enabled: true }
      w.asked = true
      return { getTracks: () => [track], getAudioTracks: () => [track] } as any
    }
    w.RTCPeerConnection = class {
      connectionState = 'new'
      constructor() { w.peer = this }
      localDescription = { sdp: 'offer' }
      createDataChannel() { return (w.channel = { readyState: 'open', sent: [], send(v: string) { this.sent.push(JSON.parse(v)) } }) }
      addTrack() { return { async replaceTrack() {} } }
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
const mine = (extra: object) => ({ ...history.messages[0]!, ...extra })

test('a voice call delegates work and saves its transcript @phone', async ({ page, server, open }) => {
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

test('the server sends the requests of a managed call, and this page repeats none', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  const managed = { ...history, capabilities: { ...history.capabilities, features: [...history.capabilities.features, 'managedCalls'] } }
  server.replies.set('chat.history', managed)
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', managed: true })
  await open()
  const call = await startCall(page)
  const { callId } = server.sent('POST /v1/chat/voice')[0]!
  await hear({ type: 'session.started' })
  await speak(page, hear, 0, 'Check the trains')
  // The request and its answer arrive from the server.
  const asked = mine({ id: id(720), callId, body: 'Check the trains', seq: 50 })
  server.replies.set('chat.history', { ...managed, messages: [...history.messages, { ...asked, state: 'running' }] })
  await server.changed()
  await expect(call).toContainText('Working')
  server.replies.set('chat.history', { ...managed, messages: [...history.messages, asked, { ...history.messages[1]!, id: id(721), seq: 51, replyTo: id(720), body: 'Two trains fit.' }] })
  await server.changed()
  await expect(call).toContainText('Listening')
  expect(server.sent('chat.send')).toEqual([])
  expect(await page.evaluate(() => JSON.stringify((window as any).channel.sent))).not.toContain('Two trains fit.')
})

test('a call outlives an error and a short drop with the microphone as it was, and a forgotten one ends', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  const network = (state: string) => page.evaluate((state) => {
    const { peer } = window as any
    peer.connectionState = state
    peer.onconnectionstatechange()
  }, state)
  const microphone = () => page.evaluate(() => [(window as any).track.enabled, !!(window as any).stopped])
  await open()
  const call = await startCall(page)
  await hear({ type: 'session.started' }, said('input', 0, 'Hello.'), { type: 'error', error: { code: null, message: 'private words' } })
  await expect(call).toContainText('Listening')
  await call.getByRole('button', { name: 'Mute', exact: true }).click()
  await call.getByRole('button', { name: 'Unmute' }).click()
  // Someone stopped the microphone outside of the page. Only the owner opens it again.
  await page.evaluate(() => { const w = window as any; w.asked = false; w.track.enabled = false; w.track.onended() })
  await expect(call).toContainText('Microphone muted')
  expect(await page.evaluate(() => (window as any).asked)).toBe(false)
  // The owner changes their mind while the browser asks. A second request would be refused.
  await page.evaluate(() => {
    const devices = navigator.mediaDevices, ask = devices.getUserMedia
    let asked = false
    devices.getUserMedia = async () => {
      if (asked) throw new DOMException('', 'NotAllowedError')
      asked = true
      await new Promise((done) => { (window as any).allow = done })
      return ask({ audio: true })
    }
  })
  for (const name of ['Unmute', 'Mute', 'Unmute']) await call.getByRole('button', { name, exact: true }).click()
  await page.evaluate(() => (window as any).allow())
  await expect.poll(microphone).toEqual([true, false])
  await expect(call).toContainText('Listening')
  await call.getByRole('button', { name: 'Mute', exact: true }).click()
  await network('disconnected')
  await expect(call).toContainText('Reconnecting…')
  await page.clock.runFor(15_000)
  await network('connected')
  await expect(call).toContainText('Microphone muted')
  expect(await microphone()).toEqual([false, false])
  // The time of the drop is over and must not count later.
  await page.clock.runFor(4 * 60_000)
  expect(await microphone()).toEqual([false, false])
  await page.clock.runFor(50_000)
  await expect(page.getByText('Nobody spoke for five minutes')).toBeVisible()
  expect(await microphone()).toEqual([false, true])
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{ turns: [{ owner: true, text: 'Hello.' }] }])
})

/** Something is heard every four minutes, and nobody touches the page. */
async function talkFor(page: Page, hear: Hear, minutes: number, first = 0, sounds = ['And then?']) {
  for (let at = 0; at < minutes; at += 4) {
    await hear(...sounds.map((sound, i) => said('input', first + at * 60_000 + i * 2000, sound)))
    await page.clock.fastForward(4 * 60_000)
  }
}

const music = ['♪', '[music]', '(soft ', 'music)', '—']

test('speech keeps the page open for the call, and the rest asks to sign in again', async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  const capabilities = { ...history.capabilities, features: [...history.capabilities.features, 'managedCalls', 'callSession'] }
  // What the server returns while only the call keeps the page open.
  const { chatId, mode, messages, prompts, workspace: { identity, version } } = history
  const limited = {
    chatId, mode, messages, capabilities, more: false, memory: { book: '', version: 0, notes: [] },
    prompts: { items: prompts.items.map((p: any) => ({ ...p, line: undefined, account: undefined })) },
    workspace: { identity, version, hiddenTips: [], snoozes: [], initiative: '', paused: false, schedules: [], scheduleActivity: [], topics: [], tasks: [] },
  }
  let unattended = false
  server.replies.set('chat.history', () => (unattended ? limited : { ...history, capabilities }))
  server.replies.set('POST /v1/chat/voice', { sdp: 'answer', managed: true })
  await open()
  const call = await startCall(page)
  await hear({ type: 'session.started' })
  await page.evaluate(() => { location.hash = 'settings/assistant' })
  await expect(page.getByText('Keep replies short')).toBeVisible()
  await talkFor(page, hear, 28)
  await expect(page.getByText('Keep replies short')).toBeVisible()
  unattended = true
  await talkFor(page, hear, 12, 30 * 60_000)
  // Only the conversation of the call is left, on the screen and in the page.
  await expect(call).toContainText('Listening')
  await expect(page.locator('#settings')).toBeHidden()
  await expect(page.getByText('Great. Find a room too.')).toBeVisible()
  const left = await page.evaluate(() => document.body.textContent)
  expect(left).not.toContain('Keep replies short')
  expect(left).not.toContain('Rail trip')
  // The server refuses an approval now, and the page must neither lock nor repeat it after signing in.
  const refused = Error('401 sign_in_again')
  server.replies.set('prompt.get', refused)
  server.replies.set('POST /v1/chat/prompts', refused)
  await page.getByRole('button', { name: 'Review' }).first().click()
  const box = page.getByRole('dialog', { name: 'Sign in again' })
  server.replies.set('POST /v1/settings/login', Error('401 wrong'))
  await box.getByLabel('Password').fill('wrong password')
  await box.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(box.getByRole('alert')).toBeVisible()
  server.replies.delete('POST /v1/settings/login')
  server.replies.delete('prompt.get')
  await box.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(box).toBeHidden()
  expect(server.sent('POST /v1/chat/prompts')).toEqual([])
  await expect(call).toContainText('Listening')
  expect(await page.evaluate(() => (window as any).stopped)).toBeUndefined()
  // Everything is back, and locking saves the call before it signs out.
  unattended = false
  await page.evaluate(() => { location.hash = 'settings/assistant' })
  await expect(page.getByText('Keep replies short')).toBeVisible()
  await page.getByLabel('Close settings').click()
  // Music is no speech, so the call ends and is saved.
  await talkFor(page, hear, 8, 50 * 60_000, music)
  await expect(page.getByText('Nobody spoke for five minutes')).toBeVisible()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toHaveLength(1)
  await page.getByRole('dialog').getByText('Close', { exact: true }).click()
  await startCall(page)
  await hear({ type: 'session.started' })
  server.calls = []
  await page.evaluate(() => { location.hash = 'settings/assistant' })
  await page.getByRole('button', { name: 'Lock Waddleby' }).click()
  await expect.poll(() => server.sent('DELETE /v1/settings/devices')).toHaveLength(1)
  const order = server.calls.map((c) => c.via)
  expect(order.indexOf('POST /v1/chat/calls')).toBeGreaterThan(-1)
  expect(order.indexOf('POST /v1/chat/calls')).toBeLessThan(order.indexOf('DELETE /v1/settings/devices'))
})

for (const older of [true, false]) test(`a call ends before the page locks, and its transcript is saved: ${older ? 'an older server' : 'only music while work runs'}`, async ({ page, server, open }) => {
  const hear = await fakeCall(page, server)
  const managed = { ...history, capabilities: { ...history.capabilities, features: [...history.capabilities.features, 'managedCalls', 'callSession'] } }
  if (!older) {
    server.replies.set('chat.history', managed)
    server.replies.set('POST /v1/chat/voice', { sdp: 'answer', managed: true })
  }
  await open()
  await startCall(page)
  await hear({ type: 'session.started' })
  if (!older) {
    // Running work keeps a silent call for ten more minutes.
    const { callId } = server.sent('POST /v1/chat/voice')[0]!
    const working = { ...managed, messages: [...history.messages, mine({ id: id(720), callId, body: 'Check the trains', seq: 50, state: 'running' })] }
    // The page reads over HTTP while its socket reconnects.
    for (const read of ['chat.history', 'GET /v1/chat']) server.replies.set(read, working)
    await server.changed()
    await expect(page.locator('.call-bar')).toContainText('Working')
  }
  await talkFor(page, hear, older ? 28 : 12, 0, older ? undefined : music)
  await page.clock.runFor(older ? 70_000 : 4 * 60_000)
  await expect(page.getByText(older ? 'Nobody used this page for 30 minutes' : 'Nobody spoke for five minutes')).toBeVisible()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toHaveLength(1)
  expect(await page.evaluate(() => (window as any).stopped)).toBe(true)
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
  await show({ ...history.messages[1]!, id: id(902), seq: 60, replyTo: commandId, body: 'It is 20% cheaper today.' })
  await expect(chat.getByText('It is 20% cheaper today.')).toBeVisible()
  await expect(chat.getByText('Set up a topic for a new TV')).toHaveCount(0)
  await page.clock.runFor(5000) // The notice about it lies over the button for a moment.
  await retry.click()
  await expect.poll(() => server.sent('POST /v1/chat/calls')).toMatchObject([{ id: callId, turns: [{ text: 'Set up a topic for a new TV' }] }])
  expect(records[3]).toEqual(records[0])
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
