import type { CallRecord, ChatFile, DayPlan, Document, Message, Page, SettingsPanel, SocketSend, Workspace } from '../api/contract'
import type { Socket } from '../api/wire'

/** The server always sends an identity once setup is complete. reload() returns to setup without one. */
export type OpenWorkspace = Workspace & Required<Pick<Workspace, 'identity'>>
export type OpenPage = Page & { today?: DayPlan }
export interface Draft {
  text: string
  file?: File
  url?: string
  quote?: Pick<Message, 'id' | 'body'> & { correction?: string }
  sending?: boolean
  attempt?: { signature: string; id: string; file?: File }
}
export interface VoiceCall {
  end(): void
  sync(page: OpenPage): void
  speaking?: boolean
}

// One open workspace. Views read this state and redraw after sync.ts replaces it.
// open() connects and reload() fetches a page before any view runs, so views may
// treat these four as present. Only sync.ts and index.ts handle the empty state.
export const store = {
  api: null as unknown as Socket,
  page: null as unknown as OpenPage,
  ws: null as unknown as OpenWorkspace,
  owner: null as unknown as SettingsPanel,
  section: '', topic: '',
  generation: 0, older: [] as Message[], more: false,
  online: false, refreshTimer: undefined as ReturnType<typeof setTimeout> | undefined, lastDayCheck: 0,
  voice: null as VoiceCall | null, voiceAvailable: false,
  debug: false,
  appDock: null as Document | null, openCall: '', preference: null as string | null,
}
try {
  store.debug = localStorage.getItem('waddleby.debugMessages') === 'true'
} catch { /* Storage can be disabled in private browsing. */ }

export const phases = new Map<string, string>()
export const appDrafts = new Map<string, { text: string; rev: number }>()
export const drafts = new Map<string, Draft>()
export const answers = new Map<string, { ids: Set<string>; text: string }>()
export const images = new Map<ChatFile['id'], Promise<string | null>>()
export const voiceRetries = new Map<string, SocketSend>()
export const unsavedCalls = new Map<string, CallRecord>()
