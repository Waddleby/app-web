import type { Routes } from './contract'

// A dashboard session lives only in this tab. Apple pairing exchanges a
// short-lived code directly with the server for a separate device key.
let session = '',
  timeout: ReturnType<typeof setTimeout> | undefined,
  used = 0,
  spoken = 0
const idle = 30 * 60 * 1000

const failures: Record<string, Record<number, string>> = {
  '/password': {
    403: 'Check your current password.',
    422: 'Choose a new password with at least 8 characters.',
    429: 'Wait a minute before trying again.',
    0: 'Couldn’t change your password. Try again.',
  },
  '/passkey/register': {
    409: 'You can keep up to 8 passkeys. Remove one first.',
    0: 'Couldn’t add a passkey. Open Waddleby at its HTTPS address.',
  },
  '/journeys': {
    403: 'Allow this read in connector permissions.',
    409: 'This profile changed. Reopen Places & Travel.',
    422: 'Check the time, the permissions or the ticket file.',
    502: 'No answer. Check the permissions and your search.',
    0: 'Unable to load this journey.',
  },
  '/home': {
    404: 'This account was removed. Refresh settings.',
    409: 'The selection changed elsewhere. Reopen Devices.',
    422: 'Choose up to 1,000 devices and reopen Devices.',
    424: 'Home Assistant refused the token. Add a new one under Manage account.',
    502: 'Couldn’t reach Home Assistant. Is it running?',
    0: 'Couldn’t load your devices. Please try again.',
  },
  '/coding': {
    404: 'This account was removed. Refresh settings.',
    409: 'The selection changed elsewhere. Reopen Projects.',
    422: 'A project is no longer in T3 Code. Reopen Projects.',
    424: 'The T3 Code sign-in ended. Open Manage account and sign in again.',
    502: 'Couldn’t reach T3 Code. Is the computer awake?',
    0: 'Couldn’t load your projects. Please try again.',
  },
  '/server': {
    404: 'Your server can’t do this yet. Update it to set up apps, keys and models here.',
    409: 'These settings changed elsewhere. Close this and open it again.',
    0: 'Couldn’t reach these settings. Please try again.',
  },
  '/gateway': {
    403: 'Access denied. Check your organization’s policy.',
    409: 'Permissions changed. Refresh settings and try again.',
    422: 'Couldn’t save these permissions. Check your choices.',
    424: 'Your sign-in has expired. Reconnect this account.',
    429: 'Too many requests. Try again later.',
    502: 'Couldn’t load the tools. Is the server running?',
    0: 'Couldn’t reach the gateway. Please try again.',
  },
}
const general: Record<number, string> = {
  401: 'Check your password and setup details.',
  404: 'This service is no longer available. Refresh settings.',
  409: 'Settings changed, or you reached the device limit. Refresh and try again.',
  421: 'Open settings at the address you set up for this sign-in.',
  422: 'Check the fields. Names and credentials must be unique.',
  429: 'Too many attempts. Wait a minute.',
  502: 'Couldn’t reach that service. Check the address and that it’s running.',
}
function failure(path: string, status: number) {
  const own = failures[path]
  if (own) return (own[status] || own[0])!
  if (path === '/login' && status === 422) return 'Use at least 8 characters, up to 512 bytes.'
  return general[status] || 'Couldn’t reach your settings. Is the server running?'
}
/** Changes on their way to the server. While one runs, nobody knows yet whether it arrived. */
export const writes = { running: 0 }
export async function counted<T>(change: boolean, work: () => Promise<T>) {
  if (!change) return work()
  writes.running++
  try { return await work() } finally { writes.running-- }
}
export function ownerSession() {
  return session
}
/** Continues the session that this tab had before an update. */
export function resume(saved: string) {
  session = saved
  resetTimer()
}
export async function signIn(password: string, bootstrap: string) {
  session = (await call('/login', 'POST', { password, bootstrap })).session
  resetTimer()
}
type Verb = 'GET' | 'POST' | 'DELETE'
type Route<M extends Verb, P extends string> = `${M} /v1/settings${P}`
type Body<K> = K extends keyof Routes ? (Routes[K]['body'] extends undefined ? Record<string, never> : Routes[K]['body']) : unknown
type Result<K> = K extends keyof Routes ? Routes[K]['result'] : any
/** Calls the settings API. Paths listed in the contract have checked bodies and results. */
export async function call<P extends string, M extends Verb = 'GET'>(
  path: P, method = 'GET' as M, data?: Body<Route<M, P>>, signal?: AbortSignal,
): Promise<Result<Route<M, P>>> {
  const res = await counted(method !== 'GET', () => fetch('/v1/settings' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: 'Bearer ' + session } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    cache: 'no-store',
    signal,
  }))
  if (res.headers.get('X-Waddleby-Role') === 'web') throw Error('Your proxy sends the server’s addresses to the web app. Compare its rules with “Your own proxy” in the setup guide.')
  // A wrong password while a call goes on must not end it.
  if (session && path !== '/login' && onlyCall(res)) throw Error(signInAgain)
  // Only this route explains in words what the owner has to correct.
  const explained = path === '/server' && res.status === 422 ? (await res.json().catch(() => null))?.problem : ''
  if (!res.ok) throw Error(explained || failure(path, res.status))
  // The server doesn’t count reading either, because open lists refresh themselves.
  // Starting a passkey sign-in proves nothing yet.
  if (session && (method !== 'GET' || path === '/devices') && path !== '/passkey/login') resetTimer()
  return (res.status === 204 ? null : await res.json()) as Result<Route<M, P>>
}
function resetTimer() {
  used = Date.now()
  limited = false
  waitToLock()
}
function waitToLock() {
  clearTimeout(timeout)
  if (locksIn() <= 0) return location.replace('/')
  const unattended = Date.now() - used >= idle
  if (unattended) narrow()
  timeout = setTimeout(waitToLock, unattended ? locksIn() : used + idle - Date.now())
}
// A computer that slept may wake up long after the time was over.
document.addEventListener('visibilitychange', () => session && waitToLock())
let limited = false, close = () => {}
/** Nobody used this page for 30 minutes, and only a call keeps it open. */
export const onlyCallOpen = () => limited
export function onLimit(run: () => void) {
  close = run
}
function narrow() {
  if (limited) return
  limited = true
  close()
}
/** Milliseconds until this page locks itself. */
export const locksIn = () => Math.max(used, spoken) + idle - Date.now()
/** The owner spoke in a call that the server hears too. The server decides, and this page only waits as long. */
export function spoke() {
  spoken = Date.now()
}
/** Clicks and key presses keep the page open. After 30 minutes without one, only signing in again counts. */
export function touch() {
  if (session && Date.now() - used < idle) call('/devices').catch(() => {})
}
let ask = () => {}
export function onSignInAgain(run: () => void) {
  ask = run
}
export const signInAgain = 'Sign in again to use this. Your call goes on.'
/** Only a call keeps this page open. A list that refreshes itself must not interrupt the owner. */
export function askToSignIn() {
  if (navigator.userActivation?.isActive !== false) ask()
}
export function refusedForNow() {
  narrow()
  askToSignIn()
}
/** Whether the server refused because only a call keeps this page open. Any other missing access locks it. */
export function onlyCall(response: Response) {
  if (response.status !== 401) return false
  if (response.headers.get('WWW-Authenticate')?.includes('insufficient_user_authentication')) {
    refusedForNow()
    return true
  }
  location.replace('/')
  throw Error('Please sign in again.')
}
export async function passkey(register: boolean) {
  const start = await call('/passkey/' + (register ? 'register' : 'login'), 'POST', {})
  const json = start.options.publicKey
  const credential = register
    ? await navigator.credentials.create({
        publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(json),
      })
    : await navigator.credentials.get({
        publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(json),
      })
  if (!credential) throw Error('No passkey selected.')
  const response = await fetch('/v1/settings/passkey/' + (register ? 'create' : 'verify'), {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-Waddleby-Challenge': start.id,
      ...(session ? { Authorization: 'Bearer ' + session } : {}),
    },
    body: JSON.stringify((credential as PublicKeyCredential).toJSON()),
  })
  if (!response.ok) throw Error('Passkey not accepted. Try again or use your password.')
  if (!register) session = (await response.json()).session
  resetTimer()
}
export function supportsPasskeys() {
  return (
    location.protocol === 'https:' &&
    !!window.PublicKeyCredential?.parseCreationOptionsFromJSON &&
    !!window.PublicKeyCredential?.prototype.toJSON
  )
}
