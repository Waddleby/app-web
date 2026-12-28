import type { Routes } from './contract'

// A dashboard session lives only in this tab. Apple pairing exchanges a
// short-lived code directly with the server for a separate device key.
let session = '',
  timeout: ReturnType<typeof setTimeout> | undefined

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
export function ownerSession() {
  return session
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
  path: P, method = 'GET' as M, data?: Body<Route<M, P>>,
): Promise<Result<Route<M, P>>> {
  const res = await fetch('/v1/settings' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: 'Bearer ' + session } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    cache: 'no-store',
  })
  if (res.status === 401 && session) {
    location.replace('/')
    throw Error('Unlock settings again.')
  }
  if (!res.ok) throw Error(failure(path, res.status))
  if (session) resetTimer()
  return (res.status === 204 ? null : await res.json()) as Result<Route<M, P>>
}
function resetTimer() {
  clearTimeout(timeout)
  timeout = setTimeout(() => location.replace('/'), 30 * 60 * 1000)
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
      ...(register ? { Authorization: 'Bearer ' + session } : {}),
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
