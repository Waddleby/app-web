// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Widget, WidgetLink } from '../src/api/contract'
import { agendaReply, homeReply, newerReply, now, routeReply, tripsReply, viewsReply, weatherReply } from '../e2e/fixtures'
import './page'

await import('../src/settings/navigation')
const { address, widgetCard } = await import('../src/workspace/widgets')

const draw = (page: { messages: object[] }, nth = 0) => {
  const shown = page.messages.flatMap((m) => ('widget' in m ? [m.widget as Widget] : []))
  return widgetCard(shown[nth]!) as HTMLElement
}
const links = (card: HTMLElement) => [...card.querySelectorAll('a')].map((a) => a.getAttribute('href'))
beforeEach(() => { vi.useFakeTimers({ now: Date.parse(now) }) })
afterEach(() => { vi.useRealTimers() })

test('only secure addresses become links, and a foreign one names its host', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'http://example.org/', '//example.org', ''])
    expect(address({ kind: 'web', url } as WidgetLink)).toBe('')
  // A warning may only lead to Apple. This one only looks like it.
  const weather = draw(weatherReply)
  expect(weather.textContent).toContain('Copied alert')
  expect(links(weather)).toEqual(['https://weatherkit.apple.com/alertDetails/example', 'https://weatherkit.apple.com/legal-attribution.html'])
  const news = draw(viewsReply).querySelector('a')!
  expect(news.textContent).toContain('stadtnotizen.example')
  expect(news.rel).toBe('noopener noreferrer')
})
test('directions start and end where the route does', () => {
  expect(links(draw(routeReply))).toEqual(['https://maps.apple.com/directions?source=47.05%2C8.3&destination=47.056%2C8.318&mode=walking'])
})
test('the next train that runs leads, with its delay, and trains that left say so', () => {
  // It is 11:00 in Lucerne. The 10:30 has left, and the 11:06 is four minutes late.
  const lead = () => draw(tripsReply).querySelector('.trip')!
  expect(lead().querySelector('time')!.textContent).toContain('11:10')
  vi.setSystemTime(Date.parse('2031-05-03T09:15:00Z'))
  // The 11:30 is cancelled.
  expect(lead().querySelector('time')!.textContent).toContain('12:00')
  vi.setSystemTime(Date.parse('2031-05-03T14:00:00Z'))
  expect(draw(tripsReply).textContent).toContain('These trains have left.')
})
test('a day marks what is past and what is on', () => {
  const day = draw(agendaReply, 1)
  expect([...day.querySelectorAll('.past strong')].map((e) => e.textContent)).toEqual(['Planning'])
  expect(day.querySelector('.current strong')!.textContent).toBe('Call with Lake Hotel')
})
test('a gap in the readings stays a gap', () => {
  const chart = draw(homeReply)
  expect(chart.querySelectorAll('.stroke')).toHaveLength(2)
  expect(chart.querySelector('[role=img]')!.getAttribute('aria-label')).toMatch(/^Last 21.4 °C at .*, lowest 17.6 °C, highest 23.1 °C$/)
})
test('a widget of a newer server still says what it is about', () => {
  const card = draw(newerReply)
  expect(card.textContent).toContain('The index is 31, which is good for being outside.')
  expect(links(card)).toEqual(['https://air.example/'])
  expect(card.querySelector('a')!.textContent).toContain('air.example')
})
