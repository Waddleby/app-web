// An open tab keeps running the version it was loaded with. This offers the new
// one and takes the sign-in and everything unsent along.
import { askToSignIn, call, onlyCallOpen, ownerSession, resume, writes } from './api/access'
import { canLeave } from './settings/navigation'
import { dialog, notice } from './ui/dialog'
import { button, el } from './ui/dom'
import { build, mismatch, server } from './version'
import { root } from './workspace/layout'
import { asideOpen } from './workspace/side'
import { type Draft, drafts, store, unsent } from './workspace/store'

// The tab stores only a one-time code. The server keeps the rest for 20 seconds
// and gives it out once, together with a new session. So what a browser saves
// of a tab, or restores after it was closed, opens nothing.
const slot = 'waddleby.update'
const forget = () => { try { sessionStorage.removeItem(slot) } catch { /* Nothing was stored. */ } }

// Taken out while the page loads, so it is gone even if the server never answers.
let left: string | null = null
try { left = sessionStorage.getItem(slot) } catch { /* No storage, no update. */ }
forget()

const pack = (_: string, value: unknown) => (value instanceof Map ? [...value] : value instanceof Set ? { $set: [...value] } : value)
const unpack = (_: string, value: any) => (Array.isArray(value?.$set) ? new Set(value.$set) : value)

/** Continues after an update. */
export async function takeOver() {
  const code = left
  left = null
  if (!code) return false
  try {
    const { session, text } = await call('/handover/claim', 'POST', { code })
    resume(session)
    const { messages, ...kept } = JSON.parse(text, unpack) as { messages: [string, Draft][] } & Record<string, [string, never][]>
    for (const [topic, draft] of messages) drafts.set(topic, draft)
    for (const [name, map] of Object.entries(unsent)) for (const [key, value] of kept[name] ?? []) map.set(key, value)
  } catch { /* Used, expired or damaged. Without a session the page asks for the password. */ }
  return !!ownerSession()
}

async function keep() {
  // Files stay behind. An attempt without files repeats the same command, so the server never runs it twice.
  const messages = [...drafts].filter(([, d]) => d.text || d.quote).map(([topic, { text, quote, attempt }]) => [topic, { text, quote, files: [], attempt: attempt && !attempt.files.length ? attempt : undefined }])
  const { code } = await call('/handover', 'POST', { text: JSON.stringify({ messages, ...unsent }, pack) }, AbortSignal.timeout(10000))
  sessionStorage.setItem(slot, code)
}

/** Nothing can be sent or typed while the text is on its way. A modal dialog has to be named, because it ignores its page. */
function freeze(on: boolean) {
  for (const part of [document.body, ...document.querySelectorAll('dialog')]) part.inert = on
}

async function reload() {
  const waiting = [...drafts.values()], decisions = [...unsent.attempts.values()]
  if (store.voice) return notice('End your call first.')
  // Only the call kept this page open, so the server hands nothing over.
  if (onlyCallOpen()) return askToSignIn()
  if (writes.running || waiting.some((d) => d.sending) || [...unsent.unsavedCalls.values()].some((c) => c.saving)) return notice('Something is still being sent. Try again in a moment.')
  if (waiting.some((d) => d.files.length && d.attempt?.files.length)) return notice('A message with files has no answer yet. Send it again or remove its files, then update.')
  if (!canLeave()) return
  const lost = [waiting.some((d) => d.files.length) && 'attached files', dialog.open && 'the open form', asideOpen() && 'the side question'].filter(Boolean)
  if (lost.length && !confirm(`Not kept: ${lost.join(', ')}. The rest of your text is. Update now?`)) return
  freeze(true)
  let started = Date.now()
  try {
    await keep()
  } catch (error) {
    freeze(false)
    if ((error as Error).name === 'TimeoutError') return notice('The server didn’t answer. Try again in a moment.')
    // An older server has no handover, and some browsers have no storage.
    forget()
    if (waiting.some((d) => d.attempt) || decisions.length || unsent.voiceRetries.size || unsent.unsavedCalls.size)
      return notice('Something has no answer yet and could run twice. Send it again first, then update.')
    if (!confirm('You have to sign in again, and unsent text is lost. Update now?')) return
    started = Date.now()
  }
  // The code works for 20 seconds, and the new page needs some of them to start.
  // If it isn't here by then, stop it first. It could still arrive without the code.
  freeze(true)
  setTimeout(() => { window.stop(); stay() }, started + 15000 - Date.now())
  location.reload()
}
function stay() {
  forget()
  freeze(false)
}
window.addEventListener('pageshow', (event) => { if (event.persisted) stay() })

let later = ''
function offer(version: string) {
  if (document.querySelector('#update') || version === later) return
  const bar = el('div')
  bar.id = 'update'
  bar.setAttribute('role', 'status')
  bar.append(
    el('span', '', 'Another version is ready.'),
    button('Update', reload, 'primary'),
    button('Later', () => { later = version; bar.remove() }, 'secondary'),
  )
  document.body.append(bar)
}

let checked = 0
/** Looks for another version that this server can run. The setup has no text to come back to, so it is left alone. */
export async function checkVersion() {
  if (Date.now() - checked < 20000 || document.visibilityState !== 'visible' || !ownerSession() || root.hidden) return
  checked = Date.now()
  try {
    // The server may have changed since the sign-in. These are plain requests, so they never keep a session open.
    const [next, now] = await Promise.all(['/version.json', '/v1/settings/login'].map((path) => fetch(path, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))))
    if (now.contract) Object.assign(server, { contract: now.contract, oldestClient: now.oldestClient })
    if (typeof next.version === 'string' && next.version !== build.version && !mismatch(server, next)) offer(next.version)
  } catch { /* The web app is restarting. The next check follows. */ }
}
setInterval(checkVersion, 5 * 60000)
document.addEventListener('visibilitychange', checkVersion)
// A part of the old version that was not loaded yet is no longer on the server.
window.addEventListener('vite:preloadError', () => {
  later = ''
  checked = 0
  void checkVersion()
})
