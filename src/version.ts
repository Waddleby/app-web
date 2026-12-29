declare const __BUILD__: { version: string; contract: string; needs: string }
export const build = __BUILD__

/** What this server said about itself. */
export const server: { contract?: string; oldestClient?: string } = {}

const parts = (version: string) => version.split('.').slice(0, 2).map(Number)
function before(a: string, b: string) {
  const [x, y] = [parts(a), parts(b)]
  return x[0] === y[0] ? x[1]! < y[1]! : x[0]! < y[0]!
}
/** Why this app and the server do not fit together, or nothing. Servers before contract 1.16 do not name their oldest client. */
export function mismatch({ contract, oldestClient }: { contract?: string; oldestClient?: string }, app: { contract: string; needs: string } = build) {
  if (contract && before(contract, app.needs))
    return `This web app is newer than your server supports. Update the Waddleby server, or go back to an earlier web app. The server has interface ${contract} and this app needs ${app.needs}.`
  if (oldestClient && before(app.contract, oldestClient))
    return `This web app is too old for your server. Update the web app. It was built for interface ${app.contract} and the server needs ${oldestClient}.`
  return ''
}
