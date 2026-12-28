// Stands in for the Waddleby server. No credentials, network or real account.
import { type Locator, type Page, type WebSocketRoute, expect, test as base } from '@playwright/test'
import * as data from './fixtures'

type Json = Record<string, any>
/** These polls only read an array, so they can look often. */
const soon = { intervals: [20] }
export type Call = { via: string; body: Json }

export class Server {
  calls: Call[] = []
  // Method or "VERB /path" to a replacement reply, a function of the request, an Error to reject, or null to stay silent.
  replies = new Map<string, unknown>()
  sockets: WebSocketRoute[] = [] // Signed in and ready for frames.
  socketOpen = true

  #answer(name: string, body: Json): unknown {
    this.calls.push({ via: name, body })
    const reply = this.#reply(name, body) as Json | undefined
    return ['chat.history', 'GET /v1/chat'].includes(name) ? this.#listed(reply!) : reply
  }

  /** Decided prompts by their ID, and what each command got back. */
  settled = new Map<string, { state: string; result?: string }>()
  /** The outcome of an approval, unless a test needs another one. */
  outcomes = new Map<string, { state: string; result?: string }>()
  #commands = new Map<string, { sent: string; reply: Json }>()
  #prompts: Json[] = []
  #listed(page: Json) {
    if (!page?.prompts) return page
    this.#prompts = page.prompts.items.map((p: Json) => {
      const after = this.settled.get(p.id)
      return after && p.state === 'pending' ? { ...p, expiresAt: undefined, ...after } : p
    })
    return { ...page, prompts: { ...page.prompts, items: this.#prompts } }
  }
  #open(id: string) {
    const prompt = this.#prompts.find((p) => p.id === id)
    if (!prompt || Date.parse(prompt.expiresAt) <= Date.parse(data.now)) return Error('410 prompt_gone')
    return { ...data.plan, today: undefined, prompt: prompt.state === 'pending' ? { ...prompt, details: data.details[id] } : prompt }
  }
  #decide({ commandId, decisions }: Json) {
    const sent = JSON.stringify(decisions), before = this.#commands.get(commandId)
    if (before) return before.sent === sent ? before.reply : Error('409 command_conflict')
    const all = decisions.map((d: Json) => ({ ...d, prompt: this.#prompts.find((p) => p.id === d.id) }))
    if (all.some((d: Json) => !d.prompt)) return Error('410 prompt_gone')
    if (all.some((d: Json) => d.prompt.state !== 'pending' || this.settled.has(d.id))) return Error('409 prompt_changed')
    const offered: Json = { question: ['answer', 'decline'], approval: ['approve', 'decline'], elsewhere: ['dismiss'] }
    if (all.some((d: Json) => !offered[d.prompt.kind]?.includes(d.action)) || (all.length > 1 && all.some((d: Json) => !d.prompt.groupId || d.prompt.groupId !== all[0].prompt.groupId))) return Error('422 invalid_prompt')
    const outcomes = all.map((d: Json) => {
      const options = d.prompt.question?.options ?? [], labels = (d.selections ?? []).map((v: string) => options.find((o: Json) => o.id === v).label).join(', ')
      const after = d.action === 'answer' ? { state: 'done', result: [labels, d.text].filter(Boolean).join('\n') }
        : d.action === 'approve' ? this.outcomes.get(d.id) ?? { state: 'done', result: 'Sent at 11:00' } : { state: 'declined', result: d.prompt.kind === 'approval' ? 'Not sent' : 'Declined' }
      this.settled.set(d.id, after)
      return { id: d.id, ...after }
    })
    this.#commands.set(commandId, { sent, reply: { outcomes } })
    return { outcomes }
  }
  /** The next decision arrives, but its reply is lost on the way back. */
  loseReply = false

  #reply(name: string, body: Json): unknown {
    const reply = this.replies.get(name)
    if (this.replies.has(name)) return typeof reply === 'function' ? reply(body) : reply
    const one = /^GET \/v1\/chat\/prompts\/([0-9a-f-]{36})$/.exec(name)
    if (one) return this.#open(one[1]!)
    const side = /^(\w+) \/v1\/chat\/side\/([0-9a-f-]{36})(\/keep)?$/.exec(name)
    if (side) return this.#side(side[1]!, side[2]!, !!side[3], body)
    if (/^POST \/v1\/chat\/browser\/runs\/[0-9a-f-]{36}\/form$/.test(name)) return { state: 'sent' }
    if (/^POST \/v1\/chat\/browser\/runs\/[0-9a-f-]{36}\/message$/.test(name)) return { state: 'sent' }
    const job = /^GET \/v1\/chat\/browser\/runs\/[0-9a-f-]{36}(?:\/pictures\/(\d+))?$/.exec(name)
    if (job) return job[1] ? { n: Number(job[1]), data: data.drawings[data.bookingPage.id] } : data.browserRun
    switch (name) {
      case 'chat.history': return body.scope === data.railTopic ? data.topicHistory : data.history
      case 'plan.today': case 'GET /v1/chat/today': return data.plan
      case 'prompt.get': return this.#open(body.id)
      case 'POST /v1/chat/prompts': return this.#decide(body)
      case 'document.get': return data.documentPage
      case 'work.get': return data.workPage(Object.values(data.items).find((w) => w.id === body.id)!)
      case 'file.get': {
        const { id, topicId, part, thumbnail } = body, bytes = Buffer.from(data.drawings[id]!, 'base64').subarray(part * 65536, (part + 1) * 65536)
        return { ...data.history, messages: [], part: { id, topicId, part, thumbnail, chatId: data.chatId, data: bytes.toString('base64') } }
      }
      case 'activity.list': case 'GET /v1/chat/activity': return data.activity
      case 'chat.send': case 'work.change': case 'memory.change': return { ...data.history, messages: [] }
      case 'GET /v1/settings/login': return data.enrollment
      case 'POST /v1/settings/login': return data.session
      case 'GET /v1/settings': return data.settings
      case 'POST /v1/settings': case 'POST /v1/settings/devices': case 'POST /v1/settings/passkey/revoke': return undefined
      case 'GET /v1/settings/gateway': return data.gatewaySettings
      case 'POST /v1/settings/gateway': return { state: 'saved' }
      case 'POST /v1/settings/journeys': return body.action === 'profiles' ? data.travelProfiles : data.travelResult
      case 'GET /v1/settings/skills': return data.skills
      case 'GET /v1/settings/devices': return data.devices
      case 'GET /v1/settings/passkeys': return data.passkeys
      case 'GET /v1/settings/setup': return { stage: 'complete' }
      case 'GET /v1/chat/voice': return data.voice
      case 'GET /v1/chat/browser': return { enabled: false }
      case 'GET /v1/chat/usage': return data.usage
      case 'GET /v1/chat': return data.history
      case 'POST /v1/chat': return { ...data.history, messages: [] }
    }
    throw Error('Unexpected request ' + name)
  }

  // An answer takes one read to arrive. A deleted panel is empty.
  asides = new Map<string, Json[]>()
  sideAnswer: { state: string; answer?: string } = { state: 'done', answer: 'Platform **7**, as before.' }
  #side(verb: string, panel: string, keep: boolean, body: Json): unknown {
    const questions = this.asides.get(panel) ?? []
    if (verb === 'DELETE') return void this.asides.delete(panel)
    if (keep) questions.find((q) => q.id === body.id)!.kept = true
    else if (verb === 'POST') this.asides.set(panel, [...questions, { id: body.id, body: body.body, state: 'queued' }])
    else for (const q of questions) if (q.state === 'queued') Object.assign(q, this.sideAnswer)
    return { panel, questions: structuredClone(this.asides.get(panel) ?? []) }
  }

  sent(name: string) { return this.calls.filter((c) => c.via === name).map((c) => c.body) }
  async changed() {
    await expect.poll(() => this.sockets.length).toBeGreaterThan(0)
    const before = this.sent('chat.history').length
    for (const s of this.sockets) s.send('changed')
    await expect.poll(() => this.sent('chat.history').length, soon).toBeGreaterThan(before)
  }
  drop() { this.socketOpen = false; for (const s of this.sockets.splice(0)) s.close({ code: 1011 }) }

  async attach(page: Page) {
    await page.route('**/v1/**', async (route) => {
      const request = route.request(), url = new URL(request.url())
      const reply = this.#answer(`${request.method()} ${url.pathname}`, request.postDataJSON() ?? {})
      if (reply === null) return
      if (this.loseReply && url.pathname === '/v1/chat/prompts') {
        this.loseReply = false
        return route.abort('connectionreset')
      }
      if (reply instanceof Error) {
        const [status, code] = reply.message.split(' ')
        return route.fulfill({ status: Number(status) || 500, json: { error: code ?? 'fixture' } })
      }
      return reply === undefined ? route.fulfill({ status: 204 }) : route.fulfill({ json: reply })
    })
    await page.route('**/avatar/*', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }))
    await page.routeWebSocket('**/v1/chat/socket', (socket) => {
      if (!this.socketOpen) return void socket.close({ code: 1011 })
      socket.onMessage((raw) => {
        if (raw === data.session.session) {
          this.sockets.push(socket)
          return socket.send('ready')
        }
        const { id, method, params } = JSON.parse(String(raw))
        const reply = this.#answer(method, params)
        if (reply === null) return
        socket.send(JSON.stringify(reply instanceof Error ? { id, error: reply.message.split(' ').at(-1) } : { id, result: reply }))
      })
    })
  }
}

export const test = base.extend<{ server: Server; open: (hash?: string) => Promise<void>; look: (name: string) => Promise<void> }>({
  server: [async ({ page }, use) => {
    const server = new Server()
    // Chrome encodes a canvas once the page is idle. On a busy machine that took over a second for each
    // image, and sending three of them ran into the time limit.
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.toBlob = function (done, type, quality) {
        const url = this.toDataURL(type, quality), at = url.indexOf(',')
        done(new Blob([Uint8Array.from(atob(url.slice(at + 1)), (c) => c.charCodeAt(0))], { type: url.slice(5, url.indexOf(';')) }))
      }
    })
    await page.clock.install({ time: new Date(data.now) })
    await server.attach(page)
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (m) => {
      // Playwright's own probes are refused by the scriptless app frame.
      if (m.type() === 'error' && !/Failed to load resource|WebSocket|frame is sandboxed/.test(m.text())) problems.push(m.text())
    })
    await use(server)
    expect(problems, 'uncaught errors in the page').toEqual([])
  }, { auto: true }],
  open: async ({ page, server }, use) => {
    await use(async (hash = '') => {
      await page.goto('/' + hash)
      await page.getByLabel('Password', { exact: true }).fill('fixture password')
      await page.getByRole('button', { name: 'Sign in' }).click()
      await expect(page.locator('#workspace')).toBeVisible()
      expect(server.sent('POST /v1/settings/login')).toEqual([{ password: 'fixture password', bootstrap: '' }])
      // The first refresh over the socket redraws the page. Let it finish before acting.
      await expect.poll(() => server.sent('chat.history').length, soon).toBeGreaterThan(0)
      await page.evaluate(() => new Promise(requestAnimationFrame))
    })
  },
  look: async ({ page }, use) => {
    await use(async (name) => {
      await page.mouse.move(0, 0)
      await expect(page).toHaveScreenshot(name + '.png')
    })
  },
})
/** Moves the page's clock until this shows, for what the page asks or tries again within a few seconds. */
export async function appears(page: Page, shown: Locator) {
  let seconds = 0
  await expect.poll(async () => {
    if (await shown.isVisible()) return true
    if (seconds++ < 10) await page.clock.runFor(1000)
    return shown.isVisible()
  }, soon).toBe(true)
}
export { expect }
