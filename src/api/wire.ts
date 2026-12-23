import { ownerSession } from './access'
import type { Methods, Routes } from './contract'

const labels: Record<string, string> = {
  voice_creation_failed: 'Couldn’t create a voice. Check project access and the voice limit.',
  voice_preview_failed: 'Couldn’t play the preview. Check Live availability and credits.',
  invalid_voice_settings: 'Check your voice choice and instructions.',
  voice_changed: 'Voice settings changed or a request is running. Reopen Voice mode to refresh.',
  voice_disabled: 'Live voice is disabled on this server.',
  preview_busy: 'A preview is already in progress.',
  voice_settings_unavailable: 'Voice settings are unavailable.',
  chat_changed: 'The workspace changed. Reload before sending.',
  chat_conflict: 'This message has already changed. Refresh and check its status.',
  invalid_work: 'This action is no longer available. Check your selection and try again.',
  invalid_message: 'Check the message length and attachment.',
  invalid_file: 'This file could not be processed.',
  voice_unavailable: 'The voice provider is unavailable.',
  work_busy: 'Another operation is in progress. Try again shortly.',
  work_changed: 'This item changed on another device. Refresh and try again.',
  memory_changed: 'Memory changed on another device. Refresh and try again.',
}
function failure(code: string) {
  return Error(labels[code] || 'Couldn’t complete that request. Refresh and try again.')
}
type Verb<B> = undefined extends B ? 'GET' : 'POST'
type Result<K> = K extends keyof Routes ? Routes[K]['result'] : any
/** Calls the chat API. A body makes it a POST. */
export async function http<P extends string, B extends object | undefined = undefined>(
  path: P, body?: B, headers: Record<string, string> = {},
): Promise<Result<`${Verb<B>} /v1/chat${P}`>> {
  const response = await fetch('/v1/chat' + path, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + ownerSession(),
      'X-Waddleby-Contract': 'v1',
      'Content-Type': 'application/json',
      ...headers,
    },
    keepalive: path === '/calls' && new Blob([JSON.stringify(body)]).size < 60000,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(path === '/voice/settings' ? 100000 : 25000),
  })
  if (response.status === 401) {
    location.replace('/')
    throw Error('Please sign in again.')
  }
  const result = await response.json()
  if (!response.ok) throw failure(result.error)
  return result
}

/** Deletes temporary data on the way out. It expires on the server if this never arrives. */
export function forget(path: string) {
  fetch('/v1/chat' + path, {
    method: 'DELETE', keepalive: true, headers: { Authorization: 'Bearer ' + ownerSession(), 'X-Waddleby-Contract': 'v1' },
  }).catch(() => {})
}

export interface Progress { replyTo?: string; phase?: string }
interface Pending { resolve(value: any): void; reject(error: Error): void; timer: ReturnType<typeof setTimeout> }
export interface Socket {
  close(): void
  /** Sends over the socket, or over HTTP at `path` while it reconnects. Set `write` to POST the params. */
  request<M extends keyof Methods>(method: M, params: Methods[M]['params'], path: string, write?: boolean): Promise<Methods[M]['result']>
}
export function connect(update: () => void, progress: (value: Progress) => void, status: (online: boolean) => void): Socket {
  let socket: WebSocket,
    ready = false,
    ended = false,
    retry: ReturnType<typeof setTimeout> | undefined,
    heartbeat: ReturnType<typeof setTimeout> | undefined,
    attempt = 0
  const pending = new Map<string, Pending>()
  function open() {
    const url = new URL('/v1/chat/socket', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    socket = new WebSocket(url, 'waddleby.v1')
    socket.onopen = () => socket.send(ownerSession())
    socket.onmessage = ({ data }) => {
      clearTimeout(heartbeat)
      heartbeat = setTimeout(() => socket.close(), 38000)
      if (data === 'ready') {
        ready = true
        attempt = 0
        status(true)
        update()
        return
      }
      if (data === 'changed') {
        update()
        return
      }
      if (data === 'heartbeat') return
      const message = JSON.parse(data)
      if (message.event === 'chat.preview' || message.event === 'chat.preview.clear')
        return progress({ replyTo: message.replyTo, phase: message.phase })
      const item = pending.get(message.id)
      if (item) {
        clearTimeout(item.timer)
        pending.delete(message.id)
        if (message.error) item.reject(failure(message.error))
        else item.resolve(message.result)
      }
    }
    socket.onclose = (e) => {
      ready = false
      clearTimeout(heartbeat)
      for (const item of pending.values()) {
        clearTimeout(item.timer)
        item.reject(Error('Connection interrupted. Check the conversation before retrying.'))
      }
      pending.clear()
      if (ended) return
      if (e.code === 1008) {
        location.replace('/')
        return
      }
      status(false)
      retry = setTimeout(open, Math.min(30000, 1000 * 2 ** attempt++))
    }
  }
  open()
  return {
    close() {
      ended = true
      clearTimeout(retry)
      clearTimeout(heartbeat)
      socket.close()
    },
    async request(method, params, path, write = false): Promise<any> {
      if (!ready || socket.readyState !== 1) {
        if (method === 'chat.send') {
          const { chatId, mode, ...rest } = params as Methods['chat.send']['params']
          return http('', rest, { 'If-Match': '"' + chatId + ':' + mode + '"' })
        }
        return http(path, write ? params : undefined)
      }
      return new Promise((resolve, reject) => {
        const id = crypto.randomUUID()
        const timer = setTimeout(() => {
          pending.delete(id)
          reject(Error('Request timed out. Check the result before retrying.'))
          socket.close()
        }, 20000)
        pending.set(id, { resolve, reject, timer })
        socket.send(JSON.stringify({ method, id, params }))
      })
    },
  }
}
