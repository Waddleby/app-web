import { ownerSession, refusedForNow } from './access'
import type { BrowserCommand, BrowserEvent } from './contract'

export interface Picture { image: ImageBitmap; width: number; height: number }
export interface Live {
  send(...commands: BrowserCommand[]): void
  close(): void
}
/** Connects to the shared browser. A lost connection comes back by itself, and input is never repeated. */
export function live(on: { ready(): void; event(event: BrowserEvent): void; picture(picture: Picture): void; lost(why: string): void }): Live {
  let socket: WebSocket, ended = false, attempt = 0, problem = '', retry: ReturnType<typeof setTimeout> | undefined
  function open() {
    const url = new URL('/v1/chat/browser/socket', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const current = socket = new WebSocket(url, 'waddleby.v1')
    current.binaryType = 'arraybuffer'
    current.onopen = () => {
      current.send(ownerSession())
      on.ready()
    }
    current.onmessage = async ({ data }: MessageEvent<string | ArrayBuffer>) => {
      if (typeof data === 'string') {
        const event = JSON.parse(data) as BrowserEvent
        if (event.type === 'state') {
          attempt = 0
          problem = ''
        } else if (event.type === 'problem') problem = event.message
        return on.event(event)
      }
      const size = new DataView(data)
      const image = await createImageBitmap(new Blob([data.slice(4)], { type: 'image/jpeg' })).catch(() => null)
      if (current.readyState !== 1) return
      if (image) on.picture({ image, width: size.getUint16(0), height: size.getUint16(2) })
      current.send('{"type":"seen"}')
    }
    current.onclose = ({ code }) => {
      if (ended) return
      if (code === 1008) return location.replace('/')
      if (code === 3003) refusedForNow()
      on.lost(code === 3003 ? 'Sign in again to use the browser.' : problem || (code === 1013 ? 'The browser isn’t running. Check its containers on your server.' : 'Reconnecting…'))
      retry = setTimeout(open, Math.min(15000, 1000 * 2 ** attempt++))
    }
  }
  open()
  return {
    send(...commands) { if (socket.readyState === 1) for (const c of commands) socket.send(JSON.stringify(c)) },
    close() {
      ended = true
      clearTimeout(retry)
      socket.close()
    },
  }
}
