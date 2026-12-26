export const pretty = (v?: string) => (v || '').replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())
export const when = (v?: string) =>
  v ? new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : ''
// The server ends a note at the midnight after its last day.
export const lastDay = (v: string) =>
  new Date(Date.parse(v) - 1).toLocaleDateString([], { day: 'numeric', month: 'long' })
export const uuid = () => crypto.randomUUID()
export const list = <T>(v?: T[] | null): T[] => v || []
export const duration = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
