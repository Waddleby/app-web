import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

const server = process.env.WADDLEBY_SERVER ?? 'http://127.0.0.1:8080'
const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
export default defineConfig({
  plugins: [{
    // The backend refuses a bundle built for a newer API than it serves.
    name: 'contract',
    generateBundle() {
      const source = JSON.stringify({ version: json('contract/openapi.json').info.version, backend: json('contract/source.json').commit }) + '\n'
      this.emitFile({ type: 'asset', fileName: 'contract.json', source })
    },
    // Browser tests run under the policies the backend sends.
    configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        response.setHeader('Content-Security-Policy', request.url === '/artifact.html'
          ? "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'; form-action 'none'; base-uri 'none'"
          : request.url === '/map.html' ? "default-src 'none'; script-src 'self' https://cdn.apple-mapkit.com; style-src 'unsafe-inline'; img-src data: blob: https://*.apple-mapkit.com; font-src https://*.apple-mapkit.com; connect-src https://*.apple-mapkit.com https://*.apple.com; worker-src blob:; frame-ancestors 'self'; form-action 'none'; base-uri 'none'"
          : "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        next()
      })
    },
  }],
  build: { target: 'es2024', assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  server: { proxy: Object.fromEntries(['/v1', '/avatar', '/oauth', '/auth'].map((path) => [path, { target: server, ws: path === '/v1' }])) },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
