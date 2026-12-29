import type { CallRecord, ChatFile, DayPlan, Message, Page, Prompt, PromptDecision, PromptOutcomes, SettingsPanel, SocketSend, Workspace } from '../api/contract'
import type { Progress, Socket } from '../api/wire'
import type { Piece } from './stage'

/** The server always sends an identity once setup is complete. reload() returns to setup without one. */
export type OpenWorkspace = Workspace & Required<Pick<Workspace, 'identity'>>
export type OpenPage = Page & { today?: DayPlan }
export interface Draft {
  text: string
  /** Several only if each is an image. The URL shows it in the composer. */
  files: { file: File; url: string }[]
  quote?: Pick<Message, 'id' | 'body'> & { correction?: string }
  sending?: boolean
  /** `more` holds the IDs of the images after the first. */
  attempt?: { signature: string; id: string; files: File[]; more: string[] }
}
/** A list beside the conversation. */
export type List = 'today' | 'tasks' | 'artifacts'
/** What the owner chose to keep open on this device. */
interface Kept { sidebar: boolean; pane: List | ''; captions: boolean }
/** A card from an answer of the running call. */
export interface ShownCard { id: string; widget: NonNullable<Message['widget']> }
export interface VoiceCall {
  /** Its messages and its later record have this ID. */
  id: string
  /** Prompts that already waited when the call started. */
  before: Set<string>
  /** The conversation it was started in. It keeps running while another one is open. */
  topic: string
  end(): void
  /** Hands a finished reply from the call's own conversation to the voice. */
  sync(page: Pick<Page, 'chatId' | 'messages'>): void
  /** Tells the voice what is on screen to answer, and what was answered there. */
  questions(): void
  /** A spoken request has no reply yet. */
  waiting(): boolean
  /** The server sends the requests of this call, so only its conversation shows them. */
  managed?: boolean
  redraw(): void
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
  /** Everything open and what was settled lately. `held` are approvals the gateway could not confirm. */
  prompts: [] as Prompt[], held: new Set<string>(),
  todayProblem: '', topic: '', pane: '' as List | '', sidebar: false, kept: { sidebar: false, pane: '', captions: false } as Kept,
  generation: 0, older: [] as Message[], more: false,
  online: false, refreshTimer: undefined as ReturnType<typeof setTimeout> | undefined, lastDayCheck: 0,
  /** Where the last call started. It is all that stays on a page that nobody used for a while. */
  callTopic: '',
  voice: null as VoiceCall | null, voiceAvailable: false, browserAvailable: false,
  debug: false,
  stage: null as Piece | null, preference: null as string | null,
}
try {
  store.debug = localStorage.getItem('waddleby.debugMessages') === 'true'
} catch { /* Storage can be disabled in private browsing. */ }

try {
  const saved = JSON.parse(localStorage.getItem('waddleby.layout') ?? '{}') as Partial<Kept>
  store.sidebar = store.kept.sidebar = saved.sidebar === true
  store.kept.captions = saved.captions === true
  if (['today', 'tasks', 'artifacts'].includes(saved.pane ?? '')) store.kept.pane = saved.pane!
} catch { /* Storage can be disabled in private browsing. */ }
export function saveLayout() {
  try {
    localStorage.setItem('waddleby.layout', JSON.stringify(store.kept))
  } catch { /* The layout still works until the page closes. */ }
}

/** The last progress of each running turn. */
export const phases = new Map<string, Progress & { writes?: boolean; ended?: boolean }>()
export const textDrafts = new Map<string, { text: string; rev: number }>()
export const drafts = new Map<string, Draft>()
/** What the owner chose or wrote for a question and has not sent. */
export const answers = new Map<string, { ids: Set<string>; text: string }>()
/** A decision without a reply yet. `sent` while it is on its way. */
export interface Attempt { commandId: string; decisions: PromptDecision[]; sent?: Promise<PromptOutcomes['outcomes']> }
export const attempts = new Map<string, Attempt>()
export const images = new Map<ChatFile['id'], Promise<string | null>>()
export const voiceRetries = new Map<string, SocketSend>()
/** `saving` until the last automatic attempt failed. `heard` is the last message that arrived during the call. */
export const unsavedCalls = new Map<string, { record: CallRecord; saving: boolean; heard: number }>()
/** What the owner typed for a task and has not sent. */
export const taskDrafts = new Map<string, { text: string; attempt?: { signature: string; id: string } }>()
/** What the owner started to write, for each browser job and question, until it is sent. */
export const jobDrafts = new Map<string, string>()
/** Wording of an approval that the owner changed and has not sent. Closing or losing a review keeps it. */
export const reviewEdits = new Map<string, string>()
/** Everything unsent or without an answer. An update of the app takes it along, so add new state here. */
export const unsent = { textDrafts, answers, attempts, voiceRetries, unsavedCalls, taskDrafts, jobDrafts, reviewEdits }
