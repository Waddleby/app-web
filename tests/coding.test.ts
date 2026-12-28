// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import './page'

const { links } = await import('../src/workspace/thread-links')

test('links carry both IDs as single path segments', () => {
  expect(links({ environment: 'studio', id: "mcp:1/../x'(1)" })).toEqual({
    app: 't3code://threads/studio/mcp%3A1%2F%2E%2E%2Fx%27%281%29',
    web: 'https://app.t3.codes/studio/mcp%3A1%2F%2E%2E%2Fx%27%281%29',
    any: 'https://app.t3.codes/threads/studio/mcp%3A1%2F%2E%2E%2Fx%27%281%29',
  })
})
