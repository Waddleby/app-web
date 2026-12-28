// @vitest-environment happy-dom
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import type { Prompt, PromptDetails } from '../src/api/contract'
import { approval as listed, details, history, question as asks } from '../e2e/fixtures'
import { find, type Request, serve, settle } from './page'

// happy-dom has no canvas to draw the bird on.
vi.mock('../src/ui/bird', () => ({ companion: () => document.createElement('i'), pose() {} }))
vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
// The same way in as main.ts, because views import each other.
await import('../src/settings/navigation')
const { store, answers, attempts } = await import('../src/workspace/store')
const { decide, promptRow, promptView, receive, rows, waiting } = await import('../src/workspace/prompts')
const { review } = await import('../src/workspace/review')
const { draw } = await import('../src/workspace/sync')
const { closeStage } = await import('../src/workspace/stage')

const later = (ms: number) => new Date(Date.now() + ms).toISOString()
const email = (extra: Partial<Prompt> = {}) => ({ ...listed, expiresAt: later(600_000), ...extra }) as Prompt
const question = (extra: Partial<Prompt> = {}) => ({ ...asks, ...extra }) as Prompt
let opened: Record<string, Partial<PromptDetails>>, sent: Request['body'][], answer: (body: any) => unknown
const list = (items: Prompt[], partial = false) => receive({ messages: [], prompts: { items, ...(partial ? { partial } : {}) } })
const done = (body: any) => ({ outcomes: body.decisions.map((d: any) => ({ id: d.id, state: d.action === 'approve' ? 'done' : 'declined', result: 'Handled' })) })
const stage = () => document.querySelector<HTMLElement>('.stage')!
const press = (text: string, root: ParentNode = stage()) => find(text, root)!.click()
async function open(p: Prompt) {
  review(p)
  await settle()
}

beforeEach(() => {
  closeStage()
  for (const kept of [answers, attempts]) kept.clear()
  store.prompts = []
  store.page = structuredClone(history) as any
  store.ws = store.page.workspace as any
  store.owner = { chatId: history.chatId } as any
  opened = structuredClone(details)
  sent = []
  answer = done
  store.api = { close() {}, request: async (_: string, { id }: any) => ({ prompt: { ...store.prompts.find((p) => p.id === id), details: opened[id] } }) } as any
  serve(({ path, body }) => {
    if (path !== '/v1/chat/prompts') return {}
    sent.push(body)
    return answer(body)
  })
})

test('shows the exact action as text, and closing it decides nothing', async () => {
  opened[listed.id]!.fields = [{ label: 'To', value: 'lake.hotel@example.org <script>' }]
  list([email()])
  await open(email())
  expect(find('lake.hotel@example.org <script>', stage())).toBeTruthy()
  expect(stage().querySelector('script')).toBeNull()
  expect(stage().textContent).toContain('Gmail · Studio')
  expect(stage().textContent).toContain('Sends one message. Pip does this once, exactly as shown.')
  const exact = stage().querySelector('details')!
  expect(exact.open).toBe(false)
  expect(exact.querySelector('pre')!.textContent).toContain('google_0123456789abcdef.gmail\nsend_message')
  stage().querySelector<HTMLElement>('[aria-label="Close without deciding"]')!.click()
  expect(stage().hidden).toBe(true)
  expect(sent).toEqual([])
})
test('two quick clicks send one decision', async () => {
  list([email()])
  await open(email())
  const no = find('Don’t send', stage())!
  no.click()
  no.click()
  const again = decide([{ id: listed.id, action: 'approve' }])
  await settle()
  expect(sent).toEqual([{ commandId: expect.any(String), decisions: [{ id: listed.id, action: 'decline' }] }])
  expect(await again).toEqual([{ id: listed.id, state: 'declined', result: 'Handled' }])
})
test('an expired approval cannot be approved', async () => {
  vi.useFakeTimers()
  onTestFinished(() => { vi.useRealTimers() })
  list([email({ expiresAt: later(600_000) })])
  review(store.prompts[0]!)
  await vi.advanceTimersByTimeAsync(599_000)
  expect(find('Send', stage())).toBeTruthy()
  await vi.advanceTimersByTimeAsync(2000)
  expect(stage().textContent).toContain('This has expired.')
  expect(find('Send', stage())).toBeFalsy()
  expect(waiting()).toEqual([])
  expect(find('Review', promptRow([store.prompts[0]!]))).toBeFalsy()
})
test.each([
  ['without the exact request', (d: any) => { delete d.exact }],
  ['with a part this page does not know', (d: any) => { d.attachments = ['plan.pdf'] }],
  ['with a field that is not text', (d: any) => { d.fields.push({ label: 'Files', value: ['plan.pdf'] }) }],
])('an approval %s can only be declined', async (_, change) => {
  change(opened[listed.id])
  list([email()])
  await open(email())
  expect((find('Send', stage()) as HTMLButtonElement).disabled).toBe(true)
  press('Send')
  expect(sent).toEqual([])
  press('Don’t send')
  await settle()
  expect(sent[0].decisions).toEqual([{ id: listed.id, action: 'decline' }])
})
test('a group is one row, and one request can approve one action, decline one and leave one out', async () => {
  const [a, b, c] = [email(), email({ id: 'b', title: 'Delete event', account: 'Google Calendar · Studio' }), email({ id: 'c' })]
  opened.b = structuredClone(opened[listed.id]!)
  opened.c = structuredClone(opened[listed.id]!)
  list([a, b, c])
  expect(rows(store.prompts)).toHaveLength(1)
  const row = promptRow([a, b])
  expect(row.textContent).toContain('2 actions to review')
  expect(row.textContent).toContain('Gmail and Google Calendar · Studio')
  await open(b)
  const boxes = [...stage().querySelectorAll('.approval')]
  const choose = (n: number, choice: number) => {
    const input = boxes[n]!.querySelectorAll<HTMLInputElement>('input[type=radio]')[choice]!
    input.checked = true
    input.dispatchEvent(new Event('change'))
  }
  const text = boxes[0]!.querySelector('textarea')!
  text.value = 'Revised'
  text.dispatchEvent(new Event('input'))
  // Nothing is chosen for the owner, not even what is out of sight.
  expect((find('Nothing chosen', stage()) as HTMLButtonElement).disabled).toBe(true)
  choose(0, 0)
  expect(find('Approve 1', stage())).toBeTruthy()
  choose(1, 1)
  press('Approve 1 · Decline 1')
  await settle()
  expect(sent.map((v) => v.decisions)).toEqual([[{ id: a.id, action: 'approve', text: 'Revised' }, { id: 'b', action: 'decline' }]])
  expect(waiting().map((p) => p.id)).toEqual(['c'])
})
test('changed text is kept when the approval is closed, and never sent empty or with a hidden mark', async () => {
  list([email()])
  await open(email())
  const type = (value: string) => {
    const text = stage().querySelector('textarea')!
    text.value = value
    text.dispatchEvent(new Event('input'))
    return (find('Send', stage()) as HTMLButtonElement).disabled
  }
  expect(type(' ')).toBe(true)
  for (const mark of ['\u202e', '\u200b', '\u2060', '\ufeff', '\x07']) expect(type('Hi' + mark)).toBe(true)
  expect(stage().textContent).toContain('has a hidden character')
  expect(type('Two\nlines')).toBe(false)
  expect(stage().textContent).not.toContain('has a hidden character')
  expect(type('We are eight people.')).toBe(false)
  closeStage()
  await open(email())
  expect(stage().querySelector('textarea')!.value).toBe('We are eight people.')
  press('Send')
  await settle()
  expect(sent[0].decisions).toEqual([{ id: listed.id, action: 'approve', text: 'We are eight people.' }])
})
test('a hidden character is written out', async () => {
  Object.assign(opened[listed.id]!, { fields: [{ label: 'File', value: 'invoice\u202efdp.exe' }], edit: { label: 'Message', value: 'See \u2066this' } })
  list([email({ line: 'To \u202emoc.elpmaxe' })])
  expect(promptRow([store.prompts[0]!]).textContent).toContain('To \\u202emoc.elpmaxe')
  await open(store.prompts[0]!)
  expect(find('invoice\\u202efdp.exe', stage())).toBeTruthy()
  // Such text cannot be edited, because the change would hide what is in it.
  expect(stage().querySelector('textarea')).toBeNull()
  expect(stage().textContent).toContain('See \\u2066this')
})
test('a lost reply is asked for again with the same command', async () => {
  list([email()])
  await open(email())
  answer = () => 502
  press('Send')
  await settle()
  // The connection can also break without any status.
  answer = () => { throw TypeError('Failed to fetch') }
  press('Check again')
  await settle()
  expect(stage().textContent).toContain('this may have worked')
  expect(find('Send', stage())).toBeFalsy()
  expect(find('Don’t send', stage())).toBeFalsy()
  // It is still the same command after closing and a refresh that knows nothing new.
  closeStage()
  list([email()])
  await open(email())
  answer = done
  press('Check again')
  await settle()
  expect(sent).toHaveLength(3)
  // Text the owner left alone is not sent as a change.
  expect(sent[0].decisions).toEqual([{ id: listed.id, action: 'approve' }])
  expect(sent[1]).toEqual(sent[0])
  expect(sent[2]).toEqual(sent[0])
  expect(stage().hidden).toBe(true)
  expect(document.querySelector('#notice')!.textContent).toBe('Handled')
})
test('a refused decision explains itself, is not repeated, and offers nothing once settled elsewhere', async () => {
  list([email()])
  await open(email())
  serve(({ path, body }) => {
    if (path === '/v1/chat/prompts') sent.push(body)
    return { error: 'prompt_changed' }
  })
  const reply = globalThis.fetch
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => ({ ...(await reply(path, init)), ok: false, status: 409 }))
  press('Send')
  await settle()
  expect(document.querySelector('#notice')!.textContent).toContain('settled or changed in the meantime')
  expect(attempts.size).toBe(0)
  await decide([{ id: listed.id, action: 'approve' }]).catch(() => {})
  expect(sent[1].commandId).not.toBe(sent[0].commandId)
  // The next refresh brings what another device decided.
  list([email({ state: 'declined', result: 'Not sent' })])
  draw()
  expect(stage().textContent).toContain('Not sent')
  expect(find('Send', stage())).toBeFalsy()
})
test('an unknown outcome stays open, says so and offers no second try', async () => {
  answer = () => ({ outcomes: [{ id: listed.id, state: 'unknown', result: 'It may have been sent. Check Gmail before you ask again.' }] })
  list([email()])
  await open(email())
  press('Send')
  await settle()
  expect(stage().textContent).toContain('Check Gmail before you ask again.')
  expect([...stage().querySelectorAll('.stage-foot button')].map((b) => b.textContent)).toEqual(['Close'])
  const row = promptRow([store.prompts[0]!])
  expect(row.textContent).toContain('Couldn’t confirm “Send email”')
  expect(row.querySelectorAll('button')).toHaveLength(0)
  expect(sent).toHaveLength(1)
})
test('while the gateway is away its approvals stay, without actions', async () => {
  list([email(), question()])
  await open(email())
  list([question()], true)
  draw()
  const kept = store.prompts.find((p) => p.id === listed.id)!
  expect(promptRow([kept]).textContent).toContain('Can’t check this right now.')
  expect(promptRow([kept]).querySelector('button')).toBeNull()
  expect(find('Send', stage())).toBeFalsy()
  expect(waiting()).toHaveLength(2)
  list([email(), question()])
  draw()
  expect(find('Send', stage())).toBeTruthy()
  list([question()])
  draw()
  expect(stage().textContent).toContain('This is no longer waiting.')
  expect(find('Send', stage())).toBeFalsy()
})
test.each([{ kind: 'signature', version: 2 }, { version: 9 }, { state: 'paused' }])('stays readable without actions: %o', (extra) => {
  for (const p of [question(extra), email(extra)]) {
    list([p])
    const view = promptView(p)
    expect(view.textContent).toContain(p.title)
    expect(view.querySelectorAll('button, input')).toHaveLength(0)
  }
})
test('a question starts empty, keeps what was chosen, and sends it in the shown order', async () => {
  list([question()])
  const card = () => promptView(store.prompts[0]!) as HTMLElement
  let view = card()
  expect(view.textContent).toContain('Choose one or more')
  expect(view.querySelectorAll('[aria-pressed=true]')).toHaveLength(0)
  expect((find('Send answer', view) as HTMLButtonElement).disabled).toBe(true)
  const choose = (n: number) => view.querySelectorAll<HTMLElement>('.poll-choice')[n]!.click()
  choose(2)
  choose(0)
  await settle()
  const note = view.querySelector('input')!
  note.value = 'If available'
  note.dispatchEvent(new Event('input'))
  answer = () => 503
  press('Send answer', view)
  await settle()
  // The choice survives a failure and a refresh.
  list([question()])
  view = card()
  expect(view.querySelectorAll('[aria-pressed=true]')).toHaveLength(2)
  expect(view.querySelector('input')!.value).toBe('If available')
  answer = done
  press('Send answer', view)
  await settle()
  expect(sent[0].decisions).toEqual([{ id: asks.id, action: 'answer', selections: ['1', '3'], text: 'If available' }])
  expect(sent[1]).toEqual(sent[0])
  expect(answers.size).toBe(0)
})
test('a single choice replaces the one before, and a day is sent as a date', async () => {
  const one = question({ question: { ...asks.question, mode: 'single' } as any }), day = question({ id: 'day', question: { mode: 'text', input: 'date' } })
  list([one, day])
  const view = promptView(one)
  for (const n of [0, 1]) view.querySelectorAll<HTMLElement>('.poll-choice')[n]!.click()
  expect([...view.querySelectorAll('.poll-choice')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false'])
  const date = promptView(day), field = date.querySelector('input')!
  expect(field.type).toBe('date')
  field.value = '2031-05-09'
  field.dispatchEvent(new Event('input'))
  press('Send answer', date)
  await settle()
  expect(sent[0].decisions).toEqual([{ id: 'day', action: 'answer', text: '2031-05-09' }])
})
test('an older message cannot reopen what the page no longer lists', () => {
  list([])
  const view = promptView(question())
  expect(view.textContent).toContain('No longer waiting')
  expect(view.querySelector('button')).toBeNull()
})
