// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import './page'

const { codingLabel } = await import('../src/settings/coding')
const { links } = await import('../src/workspace/thread-links')

test('links carry both IDs as single path segments', () => {
  expect(links({ environment: 'studio', id: "mcp:1/../x'(1)" })).toEqual({
    app: 't3code://threads/studio/mcp%3A1%2F%2E%2E%2Fx%27%281%29',
    web: 'https://app.t3.codes/studio/mcp%3A1%2F%2E%2E%2Fx%27%281%29',
    any: 'https://app.t3.codes/threads/studio/mcp%3A1%2F%2E%2E%2Fx%27%281%29',
  })
})

test('the connector list says what to do next', () => {
  const later = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString()
  expect(codingLabel({ projects: 0, expires: later(20) })).toBe('Choose projects')
  expect(codingLabel({ projects: 1, expires: later(20) })).toBe('1 project shared')
  expect(codingLabel({ projects: 2, expires: later(2) })).toMatch(/^2 projects shared · Sign in again by /)
  expect(codingLabel({ projects: 2, expires: later(-1) })).toBe('Sign in again')
  expect(codingLabel({ projects: 2, accessIssue: 'sign_in' })).toBe('Sign in again')
})
