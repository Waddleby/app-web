export const pretty = (v?: string) => (v || '').replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())
// Pip is the only name the owner meets. The server describes the work itself, but older ones send the internal name of
// the role. The Apple app has the same list.
const roles = new Map([
  ['pip', 'Main Chat'], ['robin', 'Topics and follow-ups'], ['wren', 'Sorting updates'], ['kite', 'Research and checks'], ['owl', 'Memory'],
  ['lark', 'Briefs'], ['jay', 'Browser'], ['complex kite', 'Contradictory evidence and combined research'],
])
export const workOf = (role: string) => roles.get(role.toLowerCase()) ?? role
export const when = (v?: string) =>
  v ? new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : ''
// The server ends a note at the midnight after its last day.
export const lastDay = (v: string) =>
  new Date(Date.parse(v) - 1).toLocaleDateString([], { day: 'numeric', month: 'long' })
export const uuid = () => crypto.randomUUID()
export const list = <T>(v?: T[] | null): T[] => v || []
export const duration = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
