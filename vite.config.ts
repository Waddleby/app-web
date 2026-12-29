import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

const server = process.env.WADDLEBY_SERVER ?? 'http://127.0.0.1:8080'
const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const policy = json('headers.json')
/** `contract` is what this build knows, `needs` the oldest server it works with. A release names its version. */
const build = {
  version: (process.env.VERSION ?? 'dev').replace(/^v/, ''),
  contract: json('contract/openapi.json').info.version as string,
  needs: json('contract/window.json').needs as string,
}
export default defineConfig({
  plugins: [{
    // Open tabs compare this file with what they are running.
    name: 'version',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(build) + '\n' })
    },
    // Browser tests run under the policies that main.go sends.
    configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        response.setHeader('Content-Security-Policy', request.url === '/map.html' ? policy.map : policy.page)
        next()
      })
    },
  }],
  define: { __BUILD__: JSON.stringify(build) },
  build: { target: 'es2024', assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  server: { proxy: Object.fromEntries(['/v1', '/avatar', '/oauth', '/auth'].map((path) => [path, { target: server, ws: path === '/v1' }])) },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
