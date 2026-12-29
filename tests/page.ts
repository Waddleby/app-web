import { readFileSync } from 'node:fs'
import { vi } from 'vitest'

// The real page. Modules find their elements in it when they load.
document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(readFileSync('index.html', 'utf8'))![1]!

// happy-dom has no Option constructor.
vi.stubGlobal('Option', function (text = '', value = text, _default = false, selected = false) {
  return Object.assign(document.createElement('option'), { textContent: text, value, selected })
})

export type Request = { path: string; method: string; body: any }
/** Replaces fetch. The reply can be a value, or a status to fail with. */
export function serve(reply: (request: Request) => unknown) {
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    const value = reply({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(String(init.body)) : undefined })
    const status = typeof value === 'number' ? value : value === undefined ? 204 : 200
    return { ok: status < 400, status, headers: new Headers(), json: async () => value }
  })
}
export const find = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLElement>('button, summary, p, small, dd, h2, h3')].find((n) => n.textContent === text)
export const settle = () => new Promise((resolve) => setTimeout(resolve))
