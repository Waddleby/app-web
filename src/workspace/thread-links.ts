import type { CodingThread } from '../api/contract'

// Built from the thread's two IDs. No link comes from the server or the model.
const segment = (id: string) => encodeURIComponent(id).replace(/[.!~*'()]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
export function links(t: Pick<CodingThread, 'environment' | 'id'>) {
  const path = segment(t.environment) + '/' + segment(t.id)
  return { app: 't3code://threads/' + path, web: 'https://app.t3.codes/' + path, any: 'https://app.t3.codes/threads/' + path }
}
