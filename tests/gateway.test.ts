// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import './page'

const { human, pollingLabel } = await import('../src/settings/gateway')

test('reads tool names from every provider style', () => {
  expect(['list_notifications', 'notion-query-data-sources', 'ListIssues', 'GetLiveContext'].map(human))
    .toEqual(['List notifications', 'Notion query data sources', 'List issues', 'Get live context'])
})
test('names the service that denied access', () => {
  expect(pollingLabel({ service: 'gmail', accessIssue: 'denied' })).toMatch(/^Google denied/)
  expect(pollingLabel({ service: 'linear', accessIssue: 'denied' })).not.toMatch(/Google/)
})
