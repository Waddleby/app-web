import type { Routes } from './contract'

// A dashboard session lives only in this tab. Apple pairing exchanges a
// short-lived code directly with the server for a separate device key.
let session = '',
  timeout: ReturnType<typeof setTimeout> | undefined

const failures: Record<string, Record<number, string>> = {
  '/password': {
    403: 'Check your current password.',
    422: 'Use a different password of 8 characters or more, up to 512 bytes.',
    429: 'Wait a minute before trying again.',
    0: 'Couldn’t change your password. Try again.',
  },
  '/passkey/register': {
    409: 'You can keep up to 8 passkeys. Remove one first.',
    0: 'Couldn’t add a passkey. Check that you opened Waddleby at its HTTPS address.',
  },
  '/journeys': {
    403: 'Allow this read in connector permissions.',
    409: 'This profile changed. Reopen Places & Travel.',
    422: 'Check the journey time and automatic permissions, or choose a supported ticket.',
    502: 'Check the provider, account permissions and search details.',
    0: 'Unable to load this journey.',
  },
  '/home': {
    404: 'This account was removed. Refresh settings.',
    409: 'The selection changed elsewhere. Reopen Devices.',
    422: 'Choose up to 1,000 devices.',
    424: 'Home Assistant refused the token. Create a new one and replace it under Manage account.',
    502: 'Couldn’t reach Home Assistant. Check its address and that it’s running.',
    0: 'Couldn’t load your devices. Please try again.',
  },
  '/gateway': {
    403: 'The provider denied discovery. Check the service and your organization’s access policy.',
    409: 'Permissions changed. Refresh settings and try again.',
    422: 'These permission changes could not be saved. Check the allowed tools and polling options.',
    424: 'Your sign-in has expired. Reconnect this account and try again.',
    429: 'The provider is limiting requests. Try again later.',
    502: 'Couldn’t load tools from this server. Check that it’s available and try again.',
    0: 'Couldn’t reach the gateway. Please try again.',
  },
}
const general: Record<number, string> = {
  401: 'Check your password and setup details.',
  404: 'This service is no longer available. Refresh settings.',
  409: 'Settings changed or the device limit was reached. Refresh and try again.',
  421: 'Open settings at the web address configured for this connector’s sign-in.',
  422: 'Check the fields and permissions. Names and credentials must be unique.',
  429: 'Too many sign-in attempts. Wait a minute before trying again.',
}
function failure(path: string, status: number) {
  const own = failures[path]
  if (own) return (own[status] || own[0])!
  if (path === '/login' && status === 422) return 'Use at least 8 characters, up to 512 bytes.'
  return general[status] || 'Could not load or save settings. Check the server and retry.'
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
  if (!response.ok) throw Error('Couldn’t verify this passkey. Try again or use your password.')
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
