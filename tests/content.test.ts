// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'
import type { WidgetLink } from '../src/api/contract'
import { chatId, dealsReply, weatherReply } from '../e2e/fixtures'
import './page'

vi.mock('../src/ui/bird', () => ({ companion: () => document.createElement('i'), pose() {} }))
await import('../src/settings/navigation')
const { store } = await import('../src/workspace/store')
const { message } = await import('../src/workspace/messages')
const { address, widgetCard } = await import('../src/workspace/widgets')
const { links } = await import('../src/workspace/thread-links')
const { codeCard } = await import('../src/workspace/code')

store.page = structuredClone(dealsReply) as any
store.ws = store.page.workspace as any
store.owner = { chatId } as any
const show = (body: string) => message({ ...dealsReply.messages[1]!, body }) as HTMLElement

test('text from outside never becomes markup, and links only lead to web pages', () => {
  const box = show('# <img src=x>\n<script>1</script> [a](javascript:alert) [b](https://b.example/)\n\n| <b>c</b> |\n|---|\n| <i>d</i> |')
  expect(box.querySelector('img, script, b, i')).toBeNull()
  expect([...box.querySelectorAll('a')].map((a) => [a.textContent, a.href, a.rel])).toEqual([['b', 'https://b.example/', 'noopener noreferrer']])
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'http://example.org/', '']) expect(address({ kind: 'web', url } as WidgetLink)).toBe('')
  // A weather warning may only lead to Apple. The second one only looks like it.
  const weather = widgetCard((weatherReply.messages[1] as any).widget) as HTMLElement
  expect([...weather.querySelectorAll('a')].map((a) => new URL(a.href).hostname)).toEqual(['weatherkit.apple.com', 'weatherkit.apple.com'])
  // An ID cannot leave its place in the address.
  expect(links({ environment: 'studio', id: '../x' }).web).toBe('https://app.t3.codes/studio/%2E%2E%2Fx')
})
test('a table in a reply is laid out', () => {
  const box = show(dealsReply.messages[1]!.body)
  expect([...box.querySelectorAll('tr')].map((row) => row.children.length)).toEqual([6, 6, 6, 6, 6, 6, 6])
  expect(box.querySelector('tr:nth-child(2) a')!.getAttribute('href')).toBe('https://deals.example/festa-4')
  expect(box.textContent).not.toContain('|')
})
test('a login code leaves the page at its deadline', () => {
  vi.useFakeTimers()
  onTestFinished(() => { vi.useRealTimers() })
  const code = { code: '482913', expiresAt: new Date(Date.now() + 60_000).toISOString() }, card = codeCard(code)!
  document.body.append(card)
  vi.advanceTimersByTime(59_000)
  expect(card.isConnected).toBe(true)
  vi.advanceTimersByTime(1000)
  expect(card.isConnected).toBe(false)
  expect(codeCard(code)).toBeNull()
})
