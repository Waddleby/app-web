// Generated from contract/ by npm run contract. Do not edit.
export const contractVersion = '1.19.0'

/** Requests that work over the socket and its HTTP fallback. */
export interface Methods {
  'chat.history': { params: HistoryQuery; result: HistoryPage }
  'chat.send': { params: SocketSend; result: SendPage }
  'work.change': { params: WorkChange; result: WorkPage }
  'memory.change': { params: MemoryChange; result: MemoryPage }
  'plan.today': { params: Empty; result: TodayPage }
  'prompt.get': { params: ById; result: PromptPage }
  'records.list': { params: RecordQuery; result: RecordsPage }
  'document.get': { params: EditionQuery; result: DocumentPage }
  'work.get': { params: ById; result: WorkDetailPage }
  'investigation.get': { params: ById; result: InvestigationPage }
  'sources.list': { params: ById; result: SourcesPage }
  'trace.get': { params: ById; result: TracePage }
  'usage.summary': { params: UsageQuery; result: UsagePage }
  'apps.list': { params: Empty; result: AppsPage }
  'activity.list': { params: Empty; result: ActivityPage }
  'lab.review': { params: LabQuery; result: LabPage }
  'file.put': { params: PartUpload; result: UploadPage }
  'file.get': { params: PartDownload; result: DownloadPage }
  'push.register': { params: PushRegistration; result: Page }
}

export interface Routes {
  'POST /v1/settings/journeys': { body: TravelRequest; result: TravelPage }
  'GET /v1/settings/map': { body: undefined; result: MapAccess }
  'POST /v1/settings/coding': { body: CodingEdit; result: CodingProjects }
  'POST /v1/settings/home': { body: HomeEdit; result: HomeDevices }
  'POST /v1/settings/people': { body: PeopleEdit; result: PeopleReview }
  'POST /v1/settings/meet': { body: MeetQuery; result: MeetResult }
  'GET /v1/settings/setup': { body: undefined; result: SetupProgress }
  'POST /v1/chat/calls': { body: CallRecord; result: CallReceipt }
  'GET /v1/chat/calls/{id}': { body: undefined; result: CallTranscript }
  'POST /v1/chat/calls/{id}/pictures': { body: PictureUpload; result: PictureReceipt }
  'GET /v1/chat/calls/{id}/pictures': { body: undefined; result: CallPictures }
  'DELETE /v1/chat/calls/{id}/pictures': { body: undefined; result: CallReceipt }
  'GET /v1/chat/calls/{id}/pictures/{picture}': { body: undefined; result: PictureData }
  'DELETE /v1/chat/calls/{id}/pictures/{picture}': { body: undefined; result: CallReceipt }
  'POST /v1/settings/passkey/login': { body: undefined; result: PasskeyChallenge }
  'POST /v1/settings/passkey/verify': { body: WebCredential; result: SettingsSession }
  'POST /v1/settings/passkey/register': { body: undefined; result: PasskeyChallenge }
  'POST /v1/settings/passkey/create': { body: WebCredential; result: null }
  'POST /v1/settings/passkey/remove': { body: undefined; result: null }
  'POST /v1/settings/passkey/revoke': { body: PasskeyRevocation; result: null }
  'GET /v1/settings/passkeys': { body: undefined; result: PasskeyList }
  'GET /v1/settings/plan': { body: undefined; result: PlanStatus }
  'POST /v1/settings/plan': { body: undefined; result: PlanStart }
  'GET /v1/settings/gateway': { body: undefined; result: GatewaySettings }
  'POST /v1/settings/gateway': { body: GatewayEdit; result: GatewayResult }
  'GET /v1/settings/server': { body: undefined; result: ServerSettings }
  'POST /v1/settings/server': { body: ServerChange; result: ServerReply }
  'GET /v1/settings/skills': { body: undefined; result: SkillLibrary }
  'POST /v1/settings/handover': { body: StartHandover; result: Handover }
  'POST /v1/settings/handover/claim': { body: ClaimHandover; result: ClaimedHandover }
  'POST /v1/settings/password': { body: ChangePassword; result: null }
  'GET /v1/settings/login': { body: undefined; result: SettingsEnrollment }
  'POST /v1/settings/login': { body: SettingsLogin; result: SettingsSession }
  'GET /v1/settings': { body: undefined; result: SettingsPanel }
  'POST /v1/settings': { body: SettingsEdit; result: AuthorizationLink }
  'GET /v1/settings/devices': { body: undefined; result: DeviceList }
  'POST /v1/settings/devices': { body: DeviceAction; result: SetupCode }
  'DELETE /v1/settings/devices': { body: undefined; result: null }
  'POST /v1/pair': { body: PairDevice; result: PairedDevice }
  'GET /v1/chat': { body: undefined; result: HistoryPage }
  'POST /v1/chat': { body: Send; result: SendPage }
  'POST /v1/chat/work': { body: WorkChange; result: WorkPage }
  'GET /v1/chat/side/{panel}': { body: undefined; result: SidePanel }
  'POST /v1/chat/side/{panel}': { body: SideAsk; result: SidePanel }
  'DELETE /v1/chat/side/{panel}': { body: undefined; result: null }
  'POST /v1/chat/side/{panel}/keep': { body: SideKeep; result: SidePanel }
  'POST /v1/chat/memory': { body: MemoryChange; result: MemoryPage }
  'GET /v1/chat/today': { body: undefined; result: TodayPage }
  'POST /v1/chat/prompts': { body: PromptDecide; result: PromptOutcomes }
  'GET /v1/chat/prompts/{id}': { body: undefined; result: PromptPage }
  'GET /v1/chat/records': { body: undefined; result: RecordsPage }
  'GET /v1/chat/documents/{id}': { body: undefined; result: DocumentPage }
  'GET /v1/chat/work/{id}': { body: undefined; result: WorkDetailPage }
  'GET /v1/chat/investigations/{id}': { body: undefined; result: InvestigationPage }
  'GET /v1/chat/sources/{id}': { body: undefined; result: SourcesPage }
  'GET /v1/chat/trace/{id}': { body: undefined; result: TracePage }
  'GET /v1/chat/usage': { body: undefined; result: UsagePage }
  'GET /v1/chat/apps': { body: undefined; result: AppsPage }
  'GET /v1/chat/activity': { body: undefined; result: ActivityPage }
  'GET /v1/chat/lab': { body: undefined; result: LabPage }
  'POST /v1/chat/files/put': { body: PartUpload; result: UploadPage }
  'POST /v1/chat/files/get': { body: PartDownload; result: DownloadPage }
  'POST /v1/chat/push': { body: PushRegistration; result: Page }
  'POST /v1/chat/voice/settings': { body: VoiceSettings; result: VoiceStatus }
  'POST /v1/chat/voice/preview': { body: VoicePreview; result: VoiceClip }
  'GET /v1/chat/voice': { body: undefined; result: VoiceStatus }
  'POST /v1/chat/voice': { body: VoiceOffer; result: VoiceAnswer }
  'GET /v1/chat/browser': { body: undefined; result: BrowserStatus }
  'GET /v1/chat/browser/runs/{id}': { body: undefined; result: BrowserRun }
  'POST /v1/chat/browser/runs/{id}/message': { body: BrowserMessage; result: BrowserMessageReceipt }
  'POST /v1/chat/browser/runs/{id}/decide': { body: BrowserDecision; result: BrowserMessageReceipt }
  'POST /v1/chat/browser/runs/{id}/form': { body: BrowserFormAnswer; result: BrowserFormResult }
  'GET /v1/chat/browser/runs/{id}/pictures/{n}': { body: undefined; result: BrowserPicture }
  'GET /v1/chat/browser/socket': { body: undefined; result: null }
  'GET /v1/chat/socket': { body: undefined; result: null }
}

/**
 * The complete list for a GitHub account. Omit it to leave the list unchanged. An empty area keeps a repository out of every area.
 */
export type RepositoryAreas = {
  name: string
  area: string
}[]
export type Identifier = string
/**
 * all shares every device for viewing and control, now and later, except for the parts in except. selected shares only what devices lists. Every action still needs its own approval. A save without a mode means selected.
 */
export type HomeMode = 'all' | 'selected'
/**
 * Parts of the home that mode all leaves out, with what is in them now and later. The narrowest one counts.
 */
export type HomeExceptions = {
  kind: 'area' | 'device' | 'entity'
  /**
   * An area ID, a device ID as in choices, or an entity ID.
   */
  id: string
  /**
   * none hides it. read allows viewing but no control.
   */
  access: 'none' | 'read'
  name?: string
  /**
   * Home Assistant no longer has it. It still counts, since it can come back or be replaced. While an area is gone, everything without an area has the same limit.
   */
  gone?: boolean
  /**
   * Only left out because it may belong to something that is, for example a replacement or a new device without an area. Ask the owner.
   */
  unsure?: boolean
}[]
/**
 * What scheduled tasks may read without the owner. An optional feature has to be on in access. history is the history of all devices in mode all. The account’s automation has to be on too.
 */
export type HomeUnattended = ('statistics' | 'traces' | 'logs' | 'repairs' | 'areas' | 'updates' | 'history')[]
/**
 * Pip handed off work, someone asked Pip to look or remember, the owner had just spoken about it, or a new scene held still.
 */
export type PictureReason = 'handoff' | 'asked' | 'spoken' | 'scene'
export type GatewayEdit =
  | {
      action: 'verification'
      id: string
      rev: string
    }
  | {
      action: 'discover'
      id: string
      rev: string
    }
  | {
      action: 'save'
      id: string
      rev: string
      automation: boolean
      poll: boolean
      meetEvents?: boolean
      webhook?: boolean
      secret?: string
      fast?: boolean
      /**
       * Drive or Google Meet account for recaps on this polling calendar.
       */
      notes?: string
      modes: {
        [k: string]: 'allow' | 'blocked' | 'ask' | undefined
      }
    }
export type SettingsEdit =
  | {
      service: string
      rev: string
      formRev: string
      entry: {
        [k: string]: string | boolean | number | string[] | undefined
      }
      remove?: boolean
      reauthorize?: boolean
    }
  | {
      identity: DoSetIdentity
    }
  | {
      memory: MemoryChange
    }
  | {
      command: DoPersonalSkill | DoPreviewMorning | DoUndoAdaptation
    }
export type DeviceAction =
  | {
      action: 'issue'
      origin: string
    }
  | {
      action: 'cancel' | 'revoke'
      id: string
    }
export type RecordQuery =
  | {
      view: 'detail'
      id: Identifier
    }
  | {
      view: 'review'
      topicId?: Identifier
      after?: Identifier
    }
  | {
      view: 'timeline' | 'history'
      topicId: Identifier
      after?: Identifier
    }
/**
 * Select by action. Every variant also requires chatId, mode and a stable commandId. Server checks authorization, current revisions and cross-field business rules at execution.
 */
export type WorkChange =
  | DoAcceptTask
  | DoCheckTask
  | DoReopenCommitment
  | DoResumeSchedule
  | DoStopWorker
  | DoStopBrowser
  | DoManageProject
  | DoWorkflow
  | DoTaskDuration
  | DoContactNote
  | DoRelationshipFeedback
  | DoSuggestionFeedback
  | DoConnectCommitment
  | DoMatterNode
  | DoRoutineIdea
  | DoCreateTopic
  | DoCreateTask
  | DoUpdateTopic
  | DoArchive
  | DoRestore
  | DoPin
  | DoUnpin
  | DoReviewProject
  | DoUpdateTask
  | DoRun
  | DoComplete
  | DoCancel
  | DoReopen
  | DoStopReply
  | DoRetryResearch
  | DoRetryReply
  | DoSetPlan
  | DoRemovePlan
  | DoSetIdentity
  | DoInitiative
  | DoPause
  | DoResume
  | DoTip
  | DoPrioritizeToday
  | DoSnooze
  | DoUnsnooze
  | DoSaveBrief
  | DoPreviewBrief
  | DoPreviewMorning
  | DoTopicContext
  | DoClearNotificationArea
  | DoSetAttention
  | DoBriefStatus
  | DoCancelSchedule
  | DoUpdateSchedule
  | DoCompleteCommitment
  | DoCancelCommitment
  | DoRescheduleCommitment
  | DoRetryReviewPart
  | DoCancelReviews
  | DoCancelReviewPart
  | DoPrioritizeReviewPart
  | DoResetReviewPriority
  | DoSteerReviews
  | DoSteerReviewPart
  | DoPersonalSkill
  | DoDismissUpdate
  | DoBookingUpdate
  | DoFollowDocument
  | DoFreezeDocument
  | DoRefreshDocument
  | DoRestoreDocument
  | DoEditDocument
  | DoSetConstraints
  | DoLinkFile
  | DoConfirmRecord
  | DoDismissRecord
  | DoRefreshRecord
  | DoUndoRecord
  | DoWatchRecord
  | DoFileRecord
  | DoSetPeople
  | DoSaveCost
  | DoRemoveCost
  | DoSaveScenario
  | DoDeleteScenario
  | DoUseScenario
  | DoCheckPrice
  | DoSelectOption
  | DoDismissOption
  | DoRestoreOption
  | DoChoiceFeedback
  | DoUndoChoice
  | DoDismissReview
  | DoDismissOpportunity
  | DoSaveLink
  | DoForgetLink
  | DoCheckMonitor
  | DoStopMonitor
  | DoPauseMonitor
  | DoResumeMonitor
  | DoDeleteWatch
  | DoPauseWatch
  | DoResumeWatch
  | DoEditWatch
  | DoEditDelivery
  | DoLoginCodes
  | DoResearchTeam
  | DoMarkMissed
  | DoClearMissed
  | DoRateUpdate
  | DoRateResearch
  | DoNotificationFeedback
  | DoUndoAdaptation
export type GatewayResult =
  | GatewayState
  | {
      state: 'verification'
      verificationToken: string
    }
export type PasskeyList = {
  id: string
  /**
   * Where the passkey is kept, or Passkey if unknown.
   */
  name: string
  /**
   * Absent for passkeys added before this was recorded.
   */
  added?: string
}[]
export type DeviceList = {
  id: string
  platform: string
  created: string
}[]
/**
 * info: the assistant works on it. attention: the owner's move. warning: changed or late. good. bad. Show an unknown one as neutral. The words always say it too.
 */
export type WidgetTone = string
/**
 * Skip an unknown type. If none is left, show title, status, summary and links.
 */
export type WidgetBlock =
  WidgetText | WidgetFacts | WidgetList | WidgetChart | WidgetMap | WidgetForecast | WidgetTrips | WidgetPictures
/**
 * clear, partly_cloudy, cloudy, fog, drizzle, rain, sleet, snow, thunderstorm or wind. Show an unknown one as cloudy.
 */
export type Sky = string
export type RecordsPage = Page & Required<Pick<Page, 'records'>>
export type HistoryPage = Page & Required<Pick<Page, 'memory'>>
export type SendPage = Page & {
  messages?: {
    [k: string]: unknown | undefined
  }
}
export type WorkPage = Page & Required<Pick<Page, 'workspace'>>
export type PromptPage = Page & Required<Pick<Page, 'prompt'>>
export type MemoryPage = Page
export type TodayPage = Page & Required<Pick<Page, 'today'>>
export type AppsPage = Page & Required<Pick<Page, 'apps'>>
export type ActivityPage = Page & Required<Pick<Page, 'activity'>>
export type LabPage = Page & Required<Pick<Page, 'lab'>>
export type UsagePage = Page & Required<Pick<Page, 'usage'>>
export type TracePage = Page & Required<Pick<Page, 'trace'>>
export type SourcesPage = Page & Required<Pick<Page, 'evidence'>>
export type InvestigationPage = Page & Required<Pick<Page, 'reviewParts'>>
export type WorkDetailPage = Page & Required<Pick<Page, 'work'>>
export type DocumentPage = Page & Required<Pick<Page, 'document'>>
export type UploadPage = Page & Required<Pick<Page, 'part'>>
export type DownloadPage = Page & Required<Pick<Page, 'part'>>
export type Control = 'ready' | 'changed' | 'heartbeat'
/**
 * A text frame of the client, only with the workspace feature presence. It has no reply.
 */
export type Presence = 'front' | 'away'
export type BrowserCommand =
  | {
      type: 'watch'
      window: string
    }
  | {
      type: 'open'
      address?: string
    }
  | {
      type: 'go'
      address: string
    }
  | {
      type: 'seen' | 'back' | 'forward' | 'reload' | 'close' | 'take' | 'give' | 'copy'
    }
  | {
      type: 'pointer'
      event: 'move' | 'down' | 'up'
      x: number
      y: number
      clicks?: number
    }
  | {
      type: 'wheel'
      x: number
      y: number
      dx: number
      dy: number
    }
  | {
      type: 'key'
      event: 'down' | 'up'
      key: string
      code: string
      shift?: boolean
      alt?: boolean
      /**
       * Command on a Mac, Control elsewhere.
       */
      command?: boolean
    }
  | {
      type: 'text'
      text: string
    }
  | {
      type: 'answer'
      accept: boolean
      value?: string
    }
  | {
      type: 'choose'
      index: number
    }
export type BrowserEvent =
  | {
      type: 'state'
      windows: BrowserWindow[]
    }
  | {
      type: 'step'
      step: BrowserStep
    }
  | {
      type: 'steps'
      window: string
      steps: BrowserStep[]
    }
  | {
      type: 'opened'
      window: string
    }
  | {
      type: 'dialog'
      window: string
      kind: 'alert' | 'confirm' | 'prompt' | 'beforeunload'
      message: string
      value: string
    }
  | {
      type: 'choices'
      window: string
      box: BrowserBox
      options: {
        label: string
        disabled: boolean
        selected: boolean
      }[]
    }
  | {
      type: 'copied'
      text: string
    }
  | {
      type: 'problem'
      message: string
    }
export type ServerFrame = Control | Preview | Clear | Success | Failure
export type ClientFrame =
  | ChatHistoryRequest
  | ChatSendRequest
  | WorkChangeRequest
  | MemoryChangeRequest
  | PlanTodayRequest
  | PromptGetRequest
  | RecordsListRequest
  | DocumentGetRequest
  | InvestigationGetRequest
  | WorkGetRequest
  | SourcesListRequest
  | TraceGetRequest
  | UsageSummaryRequest
  | AppsListRequest
  | ActivityListRequest
  | LabReviewRequest
  | FilePutRequest
  | FileGetRequest
  | PushRegisterRequest

export interface Contract {
  RepositoryAreas?: RepositoryAreas
  TravelRequest?: TravelRequest
  PromptDecision?: PromptDecision
  PromptDecide?: PromptDecide
  CodingEdit?: CodingEdit
  ServerChange?: ServerChange
  HomeEdit?: HomeEdit
  PeopleEdit?: PeopleEdit
  MeetQuery?: MeetQuery
  CallRecord?: CallRecord
  CallPictureInput?: CallPictureInput
  PictureReason?: PictureReason
  PictureUpload?: PictureUpload
  GatewayEdit?: GatewayEdit
  SetupPlan?: SetupPlan
  WebCredential?: WebCredential
  ChangePassword?: ChangePassword
  StartHandover?: StartHandover
  ClaimHandover?: ClaimHandover
  SettingsLogin?: SettingsLogin
  SettingsEdit?: SettingsEdit
  SideAsk?: SideAsk
  SideKeep?: SideKeep
  PasskeyRevocation?: PasskeyRevocation
  DeviceAction?: DeviceAction
  PairDevice?: PairDevice
  Identifier?: Identifier
  BookingUpdate?: BookingUpdate
  CostInput?: CostInput
  ProjectLimitsInput?: ProjectLimitsInput
  LinkEdit?: LinkEdit
  PlanEdit?: PlanEdit
  Prerequisite?: Prerequisite
  SignalRef?: SignalRef
  RoutineInput?: RoutineInput
  ScenarioEdit?: ScenarioEdit
  AlternativePlanInput?: AlternativePlanInput
  QuoteRequestInput?: QuoteRequestInput
  MemoryChange?: MemoryChange
  Empty?: Empty
  HistoryQuery?: HistoryQuery
  ById?: ById
  EditionQuery?: EditionQuery
  RecordQuery?: RecordQuery
  UsageQuery?: UsageQuery
  LabQuery?: LabQuery
  Attachment?: Attachment
  ImageAttachment?: ImageAttachment
  Send?: Send
  SocketSend?: SocketSend
  PartUpload?: PartUpload
  PartDownload?: PartDownload
  PushRegistration?: PushRegistration
  VoiceSettings?: VoiceSettings
  VoicePreview?: VoicePreview
  VoiceOffer?: VoiceOffer
  DoCreateTopic?: DoCreateTopic
  DoCreateTask?: DoCreateTask
  DoUpdateTopic?: DoUpdateTopic
  DoArchive?: DoArchive
  DoRestore?: DoRestore
  DoPin?: DoPin
  DoUnpin?: DoUnpin
  DoReviewProject?: DoReviewProject
  DoUpdateTask?: DoUpdateTask
  DoRun?: DoRun
  DoComplete?: DoComplete
  DoCancel?: DoCancel
  DoReopen?: DoReopen
  DoStopReply?: DoStopReply
  DoRetryResearch?: DoRetryResearch
  DoRetryReply?: DoRetryReply
  DoSetPlan?: DoSetPlan
  DoRemovePlan?: DoRemovePlan
  DoSetIdentity?: DoSetIdentity
  DoInitiative?: DoInitiative
  DoPause?: DoPause
  DoResume?: DoResume
  DoTip?: DoTip
  DoPrioritizeToday?: DoPrioritizeToday
  DoSnooze?: DoSnooze
  DoUnsnooze?: DoUnsnooze
  BriefEdit?: BriefEdit
  DoTopicContext?: DoTopicContext
  DoClearNotificationArea?: DoClearNotificationArea
  DoSetAttention?: DoSetAttention
  DoSaveBrief?: DoSaveBrief
  DoPreviewBrief?: DoPreviewBrief
  DoBriefStatus?: DoBriefStatus
  DoAcceptTask?: DoAcceptTask
  DoCheckTask?: DoCheckTask
  DoReopenCommitment?: DoReopenCommitment
  DoResumeSchedule?: DoResumeSchedule
  DoStopWorker?: DoStopWorker
  BrowserMessage?: BrowserMessage
  BrowserDecision?: BrowserDecision
  BrowserFormAnswer?: BrowserFormAnswer
  DoStopBrowser?: DoStopBrowser
  DoCancelSchedule?: DoCancelSchedule
  DoUpdateSchedule?: DoUpdateSchedule
  DoCompleteCommitment?: DoCompleteCommitment
  DoCancelCommitment?: DoCancelCommitment
  DoRescheduleCommitment?: DoRescheduleCommitment
  DoRetryReviewPart?: DoRetryReviewPart
  DoCancelReviews?: DoCancelReviews
  DoCancelReviewPart?: DoCancelReviewPart
  DoPrioritizeReviewPart?: DoPrioritizeReviewPart
  DoResetReviewPriority?: DoResetReviewPriority
  DoSteerReviews?: DoSteerReviews
  DoSteerReviewPart?: DoSteerReviewPart
  DoPersonalSkill?: DoPersonalSkill
  DoDismissUpdate?: DoDismissUpdate
  DoBookingUpdate?: DoBookingUpdate
  DoFollowDocument?: DoFollowDocument
  DoFreezeDocument?: DoFreezeDocument
  DoRefreshDocument?: DoRefreshDocument
  DoRestoreDocument?: DoRestoreDocument
  DoEditDocument?: DoEditDocument
  DoSetConstraints?: DoSetConstraints
  DoLinkFile?: DoLinkFile
  DoConfirmRecord?: DoConfirmRecord
  DoDismissRecord?: DoDismissRecord
  DoRefreshRecord?: DoRefreshRecord
  DoUndoRecord?: DoUndoRecord
  DoWatchRecord?: DoWatchRecord
  DoFileRecord?: DoFileRecord
  DoSetPeople?: DoSetPeople
  DoSaveCost?: DoSaveCost
  DoRemoveCost?: DoRemoveCost
  DoSaveScenario?: DoSaveScenario
  DoDeleteScenario?: DoDeleteScenario
  DoUseScenario?: DoUseScenario
  DoCheckPrice?: DoCheckPrice
  DoSelectOption?: DoSelectOption
  DoDismissOption?: DoDismissOption
  DoRestoreOption?: DoRestoreOption
  DoChoiceFeedback?: DoChoiceFeedback
  DoUndoChoice?: DoUndoChoice
  DoDismissReview?: DoDismissReview
  DoDismissOpportunity?: DoDismissOpportunity
  DoSaveLink?: DoSaveLink
  DoForgetLink?: DoForgetLink
  DoCheckMonitor?: DoCheckMonitor
  DoStopMonitor?: DoStopMonitor
  DoPauseMonitor?: DoPauseMonitor
  DoResumeMonitor?: DoResumeMonitor
  DoDeleteWatch?: DoDeleteWatch
  DoPauseWatch?: DoPauseWatch
  DoResumeWatch?: DoResumeWatch
  DoEditWatch?: DoEditWatch
  DoEditDelivery?: DoEditDelivery
  DoLoginCodes?: DoLoginCodes
  DoResearchTeam?: DoResearchTeam
  DoMarkMissed?: DoMarkMissed
  DoClearMissed?: DoClearMissed
  DoRateUpdate?: DoRateUpdate
  DoRateResearch?: DoRateResearch
  DoNotificationFeedback?: DoNotificationFeedback
  DoUndoAdaptation?: DoUndoAdaptation
  DoPreviewMorning?: DoPreviewMorning
  DoWorkflow?: DoWorkflow
  DoTaskDuration?: DoTaskDuration
  DoContactNote?: DoContactNote
  DoRelationshipFeedback?: DoRelationshipFeedback
  DoSuggestionFeedback?: DoSuggestionFeedback
  DoConnectCommitment?: DoConnectCommitment
  DoMatterNode?: DoMatterNode
  DoRoutineIdea?: DoRoutineIdea
  DoManageProject?: DoManageProject
  WorkChange?: WorkChange
  Journey?: Journey
  TravelProfile?: TravelProfile
  TravelSnapshot?: TravelSnapshot
  TravelPage?: TravelPage
  SetupProgress?: SetupProgress
  PlanModel?: PlanModel
  PlanStatus?: PlanStatus
  PlanStart?: PlanStart
  GatewayResult?: GatewayResult
  GatewayState?: GatewayState
  GatewayTool?: GatewayTool
  HomeSelection?: HomeSelection
  HomeAccess?: HomeAccess
  HomeUnattended?: HomeUnattended
  HomeMode?: HomeMode
  HomeExceptions?: HomeExceptions
  CodingProjects?: CodingProjects
  CodingThread?: CodingThread
  CodingQuestion?: CodingQuestion
  HomeDevices?: HomeDevices
  PeopleReview?: PeopleReview
  GatewayAccount?: GatewayAccount
  GatewaySettings?: GatewaySettings
  ServerReply?: ServerReply
  ServerSettings?: ServerSettings
  ServerGroup?: ServerGroup
  ConfigField?: ConfigField
  ConfigForm?: ConfigForm
  SettingsGroup?: SettingsGroup
  SkillLibrary?: SkillLibrary
  SettingsPanel?: SettingsPanel
  Handover?: Handover
  ClaimedHandover?: ClaimedHandover
  SettingsSession?: SettingsSession
  SidePanel?: SidePanel
  PasskeyList?: PasskeyList
  PasskeyChallenge?: PasskeyChallenge
  MeetResult?: MeetResult
  SettingsEnrollment?: SettingsEnrollment
  AuthorizationLink?: AuthorizationLink
  SetupCode?: SetupCode
  DeviceList?: DeviceList
  PairedDevice?: PairedDevice
  Capabilities?: Capabilities
  Page?: Page
  Activity?: Activity
  Calls?: Calls
  BookingComparison?: BookingComparison
  StageStats?: StageStats
  ActivityItem?: ActivityItem
  RunDetails?: RunDetails
  SourceHealth?: SourceHealth
  QuestionOption?: QuestionOption
  PromptQuestion?: PromptQuestion
  PromptButton?: PromptButton
  PromptDetails?: PromptDetails1
  Prompt?: Prompt
  Prompts?: Prompts1
  PromptOutcomes?: PromptOutcomes
  Adjustment?: Adjustment
  AlternativePlan?: AlternativePlan
  Cost?: Cost
  QuoteRequest?: QuoteRequest
  CostUpdate?: CostUpdate
  Constraints?: Constraints
  Comparison?: Comparison
  Option?: Option
  Record?: Record
  Deadline?: Deadline
  RecordFact?: RecordFact
  Document?: Document
  Evidence?: Evidence
  ContextHit?: ContextHit
  Lab?: Lab
  ScreeningMode?: ScreeningMode
  BusyTrial?: BusyTrial
  LimitTrial?: LimitTrial
  TimingTrial?: TimingTrial
  Trial?: Trial
  Evaluation?: Evaluation
  Scenario?: Scenario
  FeedbackSummary?: FeedbackSummary
  LabEvent?: LabEvent
  MemorySnapshot?: MemorySnapshot
  LearningEvent?: LearningEvent
  Note?: Note
  DecisionVersion?: DecisionVersion
  Quote?: Quote
  Sky?: Sky
  WeatherPoint?: WeatherPoint
  MapAccess?: MapAccess
  WidgetTone?: WidgetTone
  WidgetValue?: WidgetValue1
  WidgetBadge?: WidgetBadge
  WidgetStatus?: WidgetStatus
  WidgetPoint?: WidgetPoint
  WidgetLink?: WidgetLink
  WidgetItem?: WidgetItem
  WidgetText?: WidgetText
  WidgetFacts?: WidgetFacts
  WidgetList?: WidgetList
  WidgetChart?: WidgetChart
  WidgetRoute?: WidgetRoute
  WidgetMap?: WidgetMap
  WidgetForecast?: WidgetForecast
  WidgetTrips?: WidgetTrips
  BrowserWork?: BrowserWork
  BrowserForm?: BrowserForm
  BrowserMessageReceipt?: BrowserMessageReceipt
  BrowserFormResult?: BrowserFormResult
  WidgetPictures?: WidgetPictures
  WidgetBlock?: WidgetBlock
  Widget?: Widget
  CallReceipt?: CallReceipt
  CallPicture?: CallPicture
  CallPictures?: CallPictures
  PictureReceipt?: PictureReceipt
  PictureData?: PictureData
  CallTranscript?: CallTranscript
  CallInfo?: CallInfo
  Message?: Message
  MessageBrief?: MessageBrief
  BriefPlan?: BriefPlan
  BriefLink?: BriefLink
  MessageAnchor?: MessageAnchor
  ChatFile?: ChatFile
  RecordLink?: RecordLink
  ScheduleLink?: ScheduleLink
  FilePart?: FilePart
  RecordList?: RecordList
  RecordView?: RecordView
  RecordAlert?: RecordAlert
  Payment?: Payment
  ReplyChange?: ReplyChange
  ReviewPart?: ReviewPart
  DayPlan?: DayPlan
  DayBrief?: DayBrief
  DayItem?: DayItem
  Usage?: Usage
  AgentUsage?: AgentUsage
  UsageRow?: UsageRow
  UsageSource?: UsageSource
  MatterNode?: MatterNode
  Report?: Report
  RoutineIdea?: RoutineIdea
  Workspace?: Workspace
  ProjectChoice?: ProjectChoice
  Commitment?: Commitment
  WorkspaceUpdate?: WorkspaceUpdate
  Connection?: Connection
  DeliveryRule?: DeliveryRule
  Highlight?: Highlight
  Investigation?: Investigation
  Link?: Link
  WebMonitor?: WebMonitor
  MonitorReading?: MonitorReading
  NotificationRule?: NotificationRule
  Opportunity?: Opportunity
  Impact?: Impact
  BalanceChange?: BalanceChange
  LineChange?: LineChange
  PersonalSkill?: PersonalSkill
  SignalSource?: SignalSource
  ProjectDecision?: ProjectDecision
  RecordCount?: RecordCount
  ResearchRating?: ResearchRating
  ProjectReview?: ProjectReview
  ReviewItem?: ReviewItem
  ProjectScenario?: ProjectScenario
  PriceQuote?: PriceQuote
  ScheduleRun?: ScheduleRun
  Schedule?: Schedule
  Shortlist?: Shortlist
  Choice?: Choice
  PricePoint?: PricePoint
  Snooze?: Snooze
  WorkAction?: WorkAction
  WorkItem?: WorkItem
  WorkDetail?: WorkDetail
  WorkTask?: WorkTask
  TaskPlan?: TaskPlan
  PlanSignal?: PlanSignal
  WorkTopic?: WorkTopic
  Budget?: Budget
  Expense?: Expense
  CostTotal?: CostTotal
  ProjectLimits?: ProjectLimits
  Routine?: Routine
  BrowserRun?: BrowserRun
  BrowserPicture?: BrowserPicture
  BrowserStatus?: BrowserStatus
  VoiceStatus?: VoiceStatus
  VoiceClip?: VoiceClip
  VoiceAnswer?: VoiceAnswer
  Error?: Error
  RecordsPage?: RecordsPage
  HistoryPage?: HistoryPage
  SendPage?: SendPage
  WorkPage?: WorkPage
  PromptPage?: PromptPage
  MemoryPage?: MemoryPage
  TodayPage?: TodayPage
  AppsPage?: AppsPage
  Linked?: Linked
  AppCatalog?: AppCatalog
  ActivityPage?: ActivityPage
  LabPage?: LabPage
  UsagePage?: UsagePage
  TracePage?: TracePage
  MessageTrace?: MessageTrace
  TraceAttempt?: TraceAttempt
  SourcesPage?: SourcesPage
  InvestigationPage?: InvestigationPage
  WorkDetailPage?: WorkDetailPage
  DocumentPage?: DocumentPage
  UploadPage?: UploadPage
  DownloadPage?: DownloadPage
  Control?: Control
  Presence?: Presence
  Preview?: Preview
  Clear?: Clear
  Success?: Success
  Failure?: Failure
  BrowserBox?: BrowserBox
  BrowserWindow?: BrowserWindow
  BrowserStep?: BrowserStep
  BrowserCommand?: BrowserCommand
  BrowserEvent?: BrowserEvent
  ServerFrame?: ServerFrame
  ClientFrame?: ClientFrame
  ChatHistoryRequest?: ChatHistoryRequest
  ChatSendRequest?: ChatSendRequest
  WorkChangeRequest?: WorkChangeRequest
  MemoryChangeRequest?: MemoryChangeRequest
  PlanTodayRequest?: PlanTodayRequest
  PromptGetRequest?: PromptGetRequest
  RecordsListRequest?: RecordsListRequest
  DocumentGetRequest?: DocumentGetRequest
  WorkGetRequest?: WorkGetRequest
  InvestigationGetRequest?: InvestigationGetRequest
  SourcesListRequest?: SourcesListRequest
  TraceGetRequest?: TraceGetRequest
  UsageSummaryRequest?: UsageSummaryRequest
  AppsListRequest?: AppsListRequest
  ActivityListRequest?: ActivityListRequest
  LabReviewRequest?: LabReviewRequest
  FilePutRequest?: FilePutRequest
  FileGetRequest?: FileGetRequest
  PushRegisterRequest?: PushRegisterRequest
}
export interface TravelRequest {
  account?: string
  revision?: string
  text?: string
  query?: string
  action:
    | 'profiles'
    | 'places'
    | 'watch'
    | 'stop'
    | 'clear'
    | 'preview'
    | 'import'
    | 'find_journeys'
    | 'check_journeys'
    | 'list_tickets'
    | 'get_forecast'
    | 'resolve_place'
    | 'calculate_route'
    | 'list_holidays'
  args?: {
    [k: string]: string | undefined
  }
  trip?: Journey
}
export interface Journey {
  origin: string
  destination: string
  train: string
  platform?: string
  warning?: string
  departure: string
  arrival: string
  expected?: string
  delayMinutes?: number
  transfers: number
  cancelled?: boolean
  board?: string
  boardAt?: string
}
export interface PromptDecision {
  id: Identifier
  action: 'answer' | 'approve' | 'decline' | 'dismiss' | 'again'
  /**
   * Offered IDs in display order. Send one for single.
   */
  selections?: string[]
  /**
   * A written answer or a note, or the changed wording of an approval that offered edit. An answer with its labels must fit 4096 UTF-8 bytes.
   */
  text?: string
}
export interface PromptDecide {
  commandId: Identifier
  /**
   * One prompt, or several approvals of one group. Prompts you leave out stay pending.
   */
  decisions: PromptDecision[]
}
export interface CodingEdit {
  action: 'list' | 'save'
  id: string
  rev?: string
  projects?: string[]
}
export interface ServerChange {
  group: string
  rev: string
  action: 'save' | 'remove' | 'test'
  /**
   * Leave it out to add an entry.
   */
  id?: string
  /**
   * The name and the declared fields. Leave out a secret to keep the saved one.
   */
  values?: {
    [k: string]: string | boolean | number | unknown[] | undefined
  }
}
export interface HomeEdit {
  action: 'list' | 'save'
  id: string
  rev?: string
  mode?: HomeMode
  devices?: HomeSelection
  except?: HomeExceptions
  /**
   * From the list the owner decided on. Without it, whatever could be new to them stays out.
   */
  seen?: number
  access?: HomeAccess
  unattended?: HomeUnattended
}
/**
 * Shared devices by exact entity ID. A missing device is not shared.
 */
export interface HomeSelection {
  [k: string]: 'read' | 'control' | undefined
}
/**
 * Optional features of one Home Assistant account. A missing feature is off. read lets Pip look things up. manage also lets it propose changes, each with its own approval.
 */
export interface HomeAccess {
  /**
   * Long-term statistics of shared devices.
   */
  statistics?: 'read'
  /**
   * Recorded runs of shared automations and scripts. Needs an administrator’s token.
   */
  traces?: 'read'
  /**
   * Recent warnings and errors. Needs an administrator’s token.
   */
  logs?: 'read'
  /**
   * Repair issues. Changes can only ignore an issue or show it again.
   */
  repairs?: 'read' | 'manage'
  /**
   * All areas, with shared devices and entities. Changes need an administrator’s token.
   */
  areas?: 'read' | 'manage'
  /**
   * Every update entity, also of devices that are not shared. Some updates install whatever version is newest then. Full release notes and installing need an administrator’s token.
   */
  updates?: 'read' | 'manage'
}
export interface PeopleEdit {
  action: 'list' | 'search' | 'link' | 'remove'
  book: string
  account?: string
  rev?: string
  key?: string
  contact?: string
  query?: string
  id?: string
}
export interface MeetQuery {
  account: string
  meetingCode: string
  at: string
  read: boolean
}
export interface CallRecord {
  id: string
  chatId: string
  topicId?: string
  seconds: number
  turns: {
    owner: boolean
    startMs: number
    text: string
  }[]
  /**
   * Time the caller shared video.
   */
  videoSeconds?: number
  /**
   * Every picture kept from the call. The server drops an uploaded picture that is missing here.
   */
  pictures?: CallPictureInput[]
}
export interface CallPictureInput {
  id: string
  startMs: number
  reason: PictureReason
}
export interface PictureUpload {
  id: string
  chatId: string
  topicId?: string
  startMs: number
  reason: PictureReason
  /**
   * What was said around that moment, at most 2048 UTF-8 bytes. Used once for the description and then removed.
   */
  said?: string
  /**
   * JPEG of at most 384 KiB and 2048 pixels on each side.
   */
  data: string
}
export interface SetupPlan {
  priority?: string
  guidance?: string
  ownerName?: string
  firstDay?: {
    [k: string]: string | undefined
  }
  workflows?: ('morning' | 'meeting' | 'followup')[]
  days?: ('mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun')[]
  start?: string
  end?: string
  attentionRev: number
  workOnly?: boolean
  holdPersonal?: boolean
  /**
   * Private style sample, at most 1024 UTF-8 bytes. Not a literal profile instruction.
   */
  replyExample?: string
  /**
   * At most 1024 UTF-8 bytes of reviewed reply preferences.
   */
  personality?: string
  adaptive?: boolean
}
export interface WebCredential {
  id: string
  rawId: string
  type: 'public-key'
  response: {}
  [k: string]: unknown | undefined
}
export interface ChangePassword {
  current: string
  password: string
}
export interface StartHandover {
  /**
   * What the app wants back, up to 1 MiB with its JSON. The server never reads it and forgets it after 20 seconds.
   */
  text: string
}
export interface ClaimHandover {
  code: string
}
export interface SettingsLogin {
  password: string
  bootstrap?: string
}
export interface DoSetIdentity {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'set_identity'
  avatar?: string
  setup?: SetupPlan
  rev: number
  title: string
  status: string
}
/**
 * The note ID and book version identify the edit. decline and forget_source need the declineSuggestion feature. decline removes an unconfirmed suggestion and hides nothing. forget_source also hides the conversation it came from. Body limit is 1,024 UTF-8 bytes. Omit topicId for global memory.
 */
export interface MemoryChange {
  area?: string
  action: 'add' | 'edit' | 'forget' | 'decline' | 'forget_source'
  body?: string
  category?:
    | 'general'
    | 'travel'
    | 'lodging'
    | 'home'
    | 'work'
    | 'agenda'
    | 'delivery'
    | 'project'
    | 'decisions'
    | 'identity'
    | 'communication'
    | 'about'
    | 'core'
    | 'conventions'
    | 'routines'
    | 'avoidance'
    | 'research'
    | 'example_prefer'
    | 'example_avoid'
  chatId: Identifier
  id: Identifier
  topicId?: Identifier
  version: number
}
/**
 * Personal skill ID and revision. Enabling requires reviewed text.
 */
export interface DoPersonalSkill {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'personal_skill'
  target: Identifier
  rev: number
  status: 'delete' | 'pause' | 'missed' | 'helpful' | 'enable'
  answer?: string
}
export interface DoPreviewMorning {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'preview_morning'
}
export interface DoUndoAdaptation {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'undo_adaptation'
  target: Identifier
}
export interface SideAsk {
  id: Identifier
  topicId?: Identifier
  body: string
}
export interface SideKeep {
  id: Identifier
}
export interface PasskeyRevocation {
  id: string
}
export interface PairDevice {
  code: string
  platform: 'Mac' | 'iPhone' | 'iPad'
}
export interface BookingUpdate {
  day: string
  key: string
  recipient?: string
  source: 'calendar' | 'confirmation'
  title: string
  withdraw?: boolean
}
export interface CostInput {
  amount: string
  currency: string
  quantity: number
  scope: 'shared' | 'person'
  stage: 'estimated' | 'selected' | 'committed' | 'actual'
  title: string
}
export interface ProjectLimitsInput {
  airlines?: string
  basis?: string
  budget?: string
  currency?: string
  end?: string
  lodging?: string
  preferences?: string
  required?: string
  search?: boolean
  start?: string
}
export interface LinkEdit {
  kind: 'person' | 'place' | 'project'
  reference: string
  source?: string
  title: string
  topicId: Identifier
}
export interface PlanEdit {
  after?: Prerequisite[]
  deadline?: string
  detail?: string
  mode: 'manual' | 'research' | 'prepare'
  signal?: SignalRef
}
export interface Prerequisite {
  id: Identifier
  rev: number
}
export interface SignalRef {
  id: string
  kind: string
  version: string
}
export interface RoutineInput {
  assess?: string
  days?: string
  guards?: string[]
  match?: string
  transition?: string
  unless?: string[]
  window?: string
}
export interface ScenarioEdit {
  id?: Identifier
  plan: AlternativePlanInput
  rev?: number
}
export interface AlternativePlanInput {
  costs?: CostInput[]
  drops?: string[]
  end?: string
  missing?: QuoteRequestInput
  note?: string
  start?: string
  title: string
}
export interface QuoteRequestInput {
  brief: string
  currency: string
  quantity: number
  scope: 'shared' | 'person'
  title: string
}
export interface Empty {}
/**
 * Omit cursors for the latest page. Supply at most one of before and after. The workspace parameter has no effect.
 */
export interface HistoryQuery {
  limit?: number
  before?: number
  after?: number
  workspace?: 1
  /**
   * With the workspaceTag feature, the tag of the snapshot the client has.
   */
  workspaceTag?: string
  scope?: Identifier
}
export interface ById {
  id: Identifier
}
export interface EditionQuery {
  id: Identifier
  rev?: number
}
export interface UsageQuery {
  days: 1 | 7 | 30
}
export interface LabQuery {
  days: 1 | 7 | 30
  before?: Identifier
}
/**
 * SHA-256 in lowercase hex over the original bytes. Stage parts with the same commandId before sending. Image OCR is optional. The server checks byte limits, file type, name, digest and extracted text.
 */
export interface Attachment {
  name: string
  kind: 'image' | 'text' | 'pdf' | 'docx' | 'meeting'
  size: number
  digest: string
  clipped?: boolean
  recognized?: string
}
/**
 * One image after the first. Use a fresh UUID as its id and stage its parts with that id. Keep the id for a retry.
 */
export interface ImageAttachment {
  id: Identifier
  name: string
  kind: 'image'
  size: number
  digest: string
  clipped?: boolean
  recognized?: string
}
/**
 * Text must contain non-whitespace and fit in 16,384 UTF-8 bytes. Omit topicId for Main Chat.
 */
export interface Send {
  /**
   * Run delegated speech with the reasoning profile for calls and normal owner permissions. With the videoCalls feature it can carry one image file.
   */
  voiceRequest?: boolean
  /**
   * With the callRequests feature, the ID of the call this was spoken in. The later call record uses the same ID. Requires voiceRequest.
   */
  callId?: string
  quoteId?: Identifier
  correctionFor?: Identifier
  commandId: Identifier
  topicId?: Identifier
  body: string
  file?: Attachment
  /**
   * With the multipleImages feature, the images after file in the order chosen. Requires an image as file. Not available with voiceRequest.
   */
  moreImages?: ImageAttachment[]
}
/**
 * Text must contain non-whitespace and fit in 16,384 UTF-8 bytes. Omit topicId for Main Chat.
 */
export interface SocketSend {
  /**
   * Run delegated speech with the reasoning profile for calls and normal owner permissions. With the videoCalls feature it can carry one image file.
   */
  voiceRequest?: boolean
  /**
   * With the callRequests feature, the ID of the call this was spoken in. The later call record uses the same ID. Requires voiceRequest.
   */
  callId?: string
  quoteId?: Identifier
  correctionFor?: Identifier
  commandId: Identifier
  topicId?: Identifier
  body: string
  file?: Attachment
  /**
   * With the multipleImages feature, the images after file in the order chosen. Requires an image as file. Not available with voiceRequest.
   */
  moreImages?: ImageAttachment[]
  chatId: Identifier
  mode: 'codex'
}
/**
 * Zero-based. Decode to 1–65536 bytes. Use part 0 through 5 for previews.
 */
export interface PartUpload {
  id: Identifier
  chatId: Identifier
  topicId: Identifier
  part: number
  preview?: boolean
  data: string
}
export interface PartDownload {
  id: Identifier
  chatId: Identifier
  topicId: Identifier
  part: number
  preview?: false
  thumbnail?: boolean
}
/**
 * APNs only. Send an empty token to unregister this device. A registration needs a valid IANA time zone.
 */
export interface PushRegistration {
  chatId: Identifier
  deviceId: Identifier
  token: string
  availability?: 'active' | 'idle' | 'busy'
  quiet?: boolean
  zone?: string
}
export interface VoiceSettings {
  options: {
    language?: string
    accent?: string
    pace?: string
    timing?: string
    delivery?: string
    expression?: string
    interruptions?: string
    length?: string
    questions?: string
    greeting?: string
    voice: string
    instructions?: string
  }
  traits?: {
    [k: string]: string | undefined
  }
  revision: number
  gender?: 'Male' | 'Female'
  action: 'save' | 'create' | 'recover' | 'dismiss'
}
export interface VoicePreview {
  /**
   * Explicitly authorize a billable customized preview. Omit for bundled samples.
   */
  live?: boolean
  options: {
    language?: string
    accent?: string
    pace?: string
    timing?: string
    delivery?: string
    expression?: string
    interruptions?: string
    length?: string
    questions?: string
    greeting?: string
    voice: string
    instructions?: string
  }
  traits?: {
    [k: string]: string | undefined
  }
}
/**
 * A single WebRTC offer with audio, a data channel and optionally one send-only H.264 video track. Entire request is limited to 65,536 bytes.
 */
export interface VoiceOffer {
  chatId: Identifier
  topicId?: Identifier
  /**
   * With the managedCalls feature, the ID of the later call record. It asks the server to take part in the call.
   */
  callId?: string
  sdp: string
  pace: 'normal' | 'slow' | 'quick'
  voice: string
}
/**
 * Create a project. commandId becomes its topic ID.
 */
export interface DoCreateTopic {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'create_topic'
  title: string
  status?: string
}
/**
 * Target a topic or omit target for Main Chat. commandId becomes the task ID.
 */
export interface DoCreateTask {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'create_task'
  target?: Identifier
  title: string
}
/**
 * Topic ID and work revision.
 */
export interface DoUpdateTopic {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'update_topic'
  target: Identifier
  rev: number
  title?: string
  status?: string
}
/**
 * Topic ID and work revision.
 */
export interface DoArchive {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'archive'
  target: Identifier
  rev: number
}
/**
 * Topic ID and work revision.
 */
export interface DoRestore {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'restore'
  target: Identifier
  rev: number
}
/**
 * Topic ID and work revision.
 */
export interface DoPin {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'pin'
  target: Identifier
  rev: number
}
/**
 * Topic ID and work revision.
 */
export interface DoUnpin {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'unpin'
  target: Identifier
  rev: number
}
/**
 * Topic ID and work revision.
 */
export interface DoReviewProject {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'review_project'
  target: Identifier
  rev: number
}
/**
 * Task ID and revision.
 */
export interface DoUpdateTask {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'update_task'
  target: Identifier
  rev: number
  title?: string
  status?: string
}
/**
 * Task ID and revision. Reopening clears the old plan.
 */
export interface DoRun {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'run'
  target: Identifier
  rev: number
}
/**
 * Task ID and revision. Reopening clears the old plan.
 */
export interface DoComplete {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'complete'
  target: Identifier
  rev: number
}
/**
 * Task ID and revision. Reopening clears the old plan.
 */
export interface DoCancel {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'cancel'
  target: Identifier
  rev: number
}
/**
 * Task ID and revision. Reopening clears the old plan.
 */
export interface DoReopen {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'reopen'
  target: Identifier
  rev: number
}
/**
 * Owner message ID and message revision. Check the current state and canRetry.
 */
export interface DoStopReply {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'stop_reply'
  target: Identifier
  rev: number
}
/**
 * Exact failed schedule run ID and retryRev from the current workspace.
 */
export interface DoRetryResearch {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'retry_research'
  target: Identifier
  rev: number
}
/**
 * Owner message ID and message revision. Check the current state and canRetry.
 */
export interface DoRetryReply {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'retry_reply'
  target: Identifier
  rev: number
}
/**
 * Task ID and revision. Use the current prerequisite revisions and signal version.
 */
export interface DoSetPlan {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'set_plan'
  target: Identifier
  rev: number
  plan: PlanEdit
}
/**
 * Task ID and revision.
 */
export interface DoRemovePlan {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'remove_plan'
  target: Identifier
  rev: number
}
/**
 * Select background behavior.
 */
export interface DoInitiative {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'initiative'
  title: 'Quiet' | 'Balanced' | 'Proactive'
}
/**
 * Change background processing. Do not infer an individual approval.
 */
export interface DoPause {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'pause'
}
/**
 * Change background processing. Do not infer an individual approval.
 */
export interface DoResume {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'resume'
}
/**
 * Control one onboarding suggestion.
 */
export interface DoTip {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'tip'
  title: 'plan' | 'promise' | 'home'
  status: 'hide' | 'restore'
}
/**
 * Task ID and day item revision. Use a move offered in today.items and its server day.
 */
export interface DoPrioritizeToday {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'prioritize_today'
  target: Identifier
  rev: number
  status: 'first' | 'later' | 'normal' | 'undo'
  at: string
}
/**
 * Workspace version. Target a decision, commitment, task or proposed skill by ID. Use chatId for the records group. Snooze for up to eight days. Approval and deadline clocks keep running.
 */
export interface DoSnooze {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'snooze'
  target: Identifier
  rev: number
  status: 'decision' | 'commitment' | 'task' | 'skill' | 'records'
  at: string
}
/**
 * Workspace version. Target a decision, commitment, task or proposed skill by ID. Use chatId for the records group. Snooze for up to eight days. Approval and deadline clocks keep running.
 */
export interface DoUnsnooze {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'unsnooze'
  target: Identifier
  rev: number
  status: 'decision' | 'commitment' | 'task' | 'skill' | 'records'
}
export interface BriefEdit {
  action: 'create' | 'update'
  id?: Identifier
  rev?: number
  title: string
  at?: string
  days?: ('mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun')[]
  sections: (
    | 'tasks'
    | 'decisions'
    | 'calendar'
    | 'reminders'
    | 'deadlines'
    | 'completed'
    | 'follow_up'
    | 'conflicts'
    | 'updates'
    | 'news'
  )[]
  trigger?: 'schedule' | 'meeting' | 'change'
  delivery?: 'changes' | 'always'
  condition?: '' | 'task' | 'decision' | 'calendar' | 'deadline'
  window: 'today' | 'tomorrow'
  focus?: string
  area?: string
}
export interface DoTopicContext {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  rev: number
  action: 'topic_context'
  target: Identifier
  status: 'save' | 'clear'
  area?: string
  responsibility?: 'lead' | 'contribute' | 'follow'
}
export interface DoClearNotificationArea {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'clear_notification_area'
  target: Identifier
  rev: number
}
export interface DoSetAttention {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  rev: number
  action: 'set_attention'
  attention:
    | {
        mode: 'hours'
        start: string
        end: string
        days: ('mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun')[]
      }
    | {
        mode: 'work' | 'work_briefs' | 'personal'
        area: string
        digest?: string
      }
    | {
        mode: 'anytime'
        area: string
      }
    | {
        mode: 'meeting'
        minutes: number
      }
    | {
        mode: 'priority' | 'normal'
        person: string
      }
    | {
        mode: 'account'
        account: string
        area: string
        repositories?: RepositoryAreas
      }
    | {
        mode: 'auto_account'
        account: string
        repositories?: RepositoryAreas
      }
    | {
        mode: 'today'
        area: 'work' | 'busy' | 'off' | 'travel' | 'vacation' | 'auto'
      }
    | {
        mode: 'quiet'
        start: string
        end: string
      }
    | {
        mode: 'sign_in_now' | 'sign_in_morning' | 'sign_in_off'
      }
}
/**
 * Destination topic ID and routine settings.
 */
export interface DoSaveBrief {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'save_brief'
  target: Identifier
  brief: BriefEdit
}
/**
 * Destination topic ID and routine settings.
 */
export interface DoPreviewBrief {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'preview_brief'
  target: Identifier
  brief: BriefEdit
}
/**
 * Named brief ID and revision.
 */
export interface DoBriefStatus {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'brief_status'
  status: 'pause' | 'resume' | 'delete'
  target: Identifier
  rev: number
}
/**
 * Close a finished task the owner has read. Reopen brings it back.
 */
export interface DoAcceptTask {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'accept_task'
  target: Identifier
  rev: number
}
/**
 * Look again now instead of at the planned time.
 */
export interface DoCheckTask {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'check_task'
  target: Identifier
  rev: number
}
/**
 * Wait again after a stop, a completion or an unanswered check.
 */
export interface DoReopenCommitment {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'reopen_commitment'
  target: Identifier
  rev: number
}
/**
 * Start a stopped routine again at its next usual time.
 */
export interface DoResumeSchedule {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'resume_schedule'
  target: Identifier
  rev: number
}
/**
 * Stop a private check and everything it started. This cannot be undone.
 */
export interface DoStopWorker {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'stop_worker'
  target: Identifier
  rev: number
}
/**
 * Tells a browser job something, or answers its question.
 */
export interface BrowserMessage {
  text: string
  /**
   * The question it answers. Another one in its place gives 409.
   */
  question?: string
}
/**
 * Declines the form that waits, or asks again after a request expired.
 */
export interface BrowserDecision {
  action: 'decline' | 'again'
  /**
   * The form that the owner saw. Only for decline.
   */
  form?: string
}
/**
 * What the owner entered. The server passes it to the page and stores none of it.
 */
export interface BrowserFormAnswer {
  form: Identifier
  /**
   * By field id. A checked box is yes.
   */
  values: {
    [k: string]: string | undefined
  }
}
/**
 * Stop a browser job and close its pages. This cannot be undone.
 */
export interface DoStopBrowser {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'stop_browser'
  target: Identifier
  rev: number
}
/**
 * Schedule ID and revision.
 */
export interface DoCancelSchedule {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'cancel_schedule'
  target: Identifier
  rev: number
}
/**
 * Schedule ID and revision. Times are future instants. Managed schedules require their owning feature.
 */
export interface DoUpdateSchedule {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'update_schedule'
  target: Identifier
  rev: number
  title?: string
  at?: string
}
/**
 * Commitment ID and revision.
 */
export interface DoCompleteCommitment {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'complete_commitment'
  target: Identifier
  rev: number
}
/**
 * Commitment ID and revision.
 */
export interface DoCancelCommitment {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'cancel_commitment'
  target: Identifier
  rev: number
}
/**
 * Commitment ID and revision. Set a future check.
 */
export interface DoRescheduleCommitment {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'reschedule_commitment'
  target: Identifier
  rev: number
  at: string
}
/**
 * Review part ID and revision.
 */
export interface DoRetryReviewPart {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'retry_review_part'
  target: Identifier
  rev: number
}
/**
 * Origin message ID and revision.
 */
export interface DoCancelReviews {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'cancel_reviews'
  target: Identifier
  rev: number
}
/**
 * Review part ID and revision.
 */
export interface DoCancelReviewPart {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'cancel_review_part'
  target: Identifier
  rev: number
}
/**
 * Review part ID and revision.
 */
export interface DoPrioritizeReviewPart {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'prioritize_review_part'
  target: Identifier
  rev: number
}
/**
 * Review part ID and revision.
 */
export interface DoResetReviewPriority {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'reset_review_priority'
  target: Identifier
  rev: number
}
/**
 * Origin message ID and revision.
 */
export interface DoSteerReviews {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'steer_reviews'
  target: Identifier
  rev: number
  answer: string
}
/**
 * Review part ID and revision.
 */
export interface DoSteerReviewPart {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'steer_review_part'
  target: Identifier
  rev: number
  answer: string
}
/**
 * Connector event ID.
 */
export interface DoDismissUpdate {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'dismiss_update'
  target: Identifier
}
/**
 * Topic ID, or Main Chat if omitted. Supply the expected revision and one dated source or withdrawal.
 */
export interface DoBookingUpdate {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'booking_update'
  target?: Identifier
  rev: number
  booking: BookingUpdate
}
/**
 * Document ID and current revision.
 */
export interface DoFollowDocument {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'follow_document'
  target: Identifier
  rev: number
}
/**
 * Document ID and current revision.
 */
export interface DoFreezeDocument {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'freeze_document'
  target: Identifier
  rev: number
}
/**
 * Document ID and current revision.
 */
export interface DoRefreshDocument {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'refresh_document'
  target: Identifier
  rev: number
}
/**
 * Document ID, current revision and earlier edition number.
 */
export interface DoRestoreDocument {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'restore_document'
  target: Identifier
  rev: number
  restore: number
}
/**
 * Document ID, current revision and complete replacement.
 */
export interface DoEditDocument {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'edit_document'
  target: Identifier
  rev: number
  title: string
  answer: string
}
/**
 * Topic ID and work revision. Replace the project limits as one value.
 */
export interface DoSetConstraints {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'set_constraints'
  target: Identifier
  rev: number
  limits: ProjectLimitsInput
}
/**
 * File ID and revision. Status holds the task ID, or omit to detach.
 */
export interface DoLinkFile {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'link_file'
  target: Identifier
  rev: number
  status?: Identifier | ''
}
/**
 * Record ID and record revision.
 */
export interface DoConfirmRecord {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'confirm_record'
  target: Identifier
  rev: number
}
/**
 * Record ID and record revision.
 */
export interface DoDismissRecord {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'dismiss_record'
  target: Identifier
  rev: number
}
/**
 * Record ID and record revision.
 */
export interface DoRefreshRecord {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'refresh_record'
  target: Identifier
  rev: number
}
/**
 * Record ID and record revision.
 */
export interface DoUndoRecord {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'undo_record'
  target: Identifier
  rev: number
}
/**
 * Record ID and revision. Title contains the public monitoring question.
 */
export interface DoWatchRecord {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'watch_record'
  target: Identifier
  rev: number
  title: string
}
/**
 * Record ID and revision. Choose an existing destination by ID or create a topic by title.
 */
export interface DoFileRecord {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'file_record'
  target: Identifier
  rev: number
  title?: string
  status?: Identifier
}
/**
 * Topic ID and budget revision.
 */
export interface DoSetPeople {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'set_people'
  target: Identifier
  rev: number
  expense: {
    people: number
  }
}
/**
 * Topic ID and budget revision. Omit expense.id to add.
 */
export interface DoSaveCost {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'save_cost'
  target: Identifier
  rev: number
  expense: {
    cost: CostInput
    id?: Identifier
  }
}
/**
 * Topic ID and budget revision.
 */
export interface DoRemoveCost {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'remove_cost'
  target: Identifier
  rev: number
  expense: {
    id: Identifier
  }
}
/**
 * Topic ID and budget revision. To edit, include scenario.id and scenario.rev.
 */
export interface DoSaveScenario {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'save_scenario'
  target: Identifier
  rev: number
  scenario: ScenarioEdit
}
/**
 * Scenario ID and revision.
 */
export interface DoDeleteScenario {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'delete_scenario'
  target: Identifier
  rev: number
}
/**
 * Scenario ID and revision.
 */
export interface DoUseScenario {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'use_scenario'
  target: Identifier
  rev: number
}
/**
 * Scenario ID and revision.
 */
export interface DoCheckPrice {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'check_price'
  target: Identifier
  rev: number
}
/**
 * Option ID with its parent shortlist revision.
 */
export interface DoSelectOption {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'select_option'
  target: Identifier
  rev: number
}
/**
 * Option ID with its parent shortlist revision.
 */
export interface DoDismissOption {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'dismiss_option'
  target: Identifier
  rev: number
}
/**
 * Option ID with its parent shortlist revision.
 */
export interface DoRestoreOption {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'restore_option'
  target: Identifier
  rev: number
}
/**
 * Option ID with its feedbackRev. Empty status removes feedback.
 */
export interface DoChoiceFeedback {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'choice_feedback'
  target: Identifier
  rev: number
  status: 'reason' | 'worked' | 'regret' | ''
  answer?: string
}
/**
 * Choice ID and plan revision. Check canUndo.
 */
export interface DoUndoChoice {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'undo_choice'
  target: Identifier
  rev: number
}
/**
 * Topic ID and review revision.
 */
export interface DoDismissReview {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'dismiss_review'
  target: Identifier
  rev: number
}
/**
 * Opportunity ID and revision.
 */
export interface DoDismissOpportunity {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'dismiss_opportunity'
  target: Identifier
  rev: number
}
/**
 * Omit both target and rev to create. To edit, send link ID and revision.
 */
export interface DoSaveLink {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'save_link'
  target?: Identifier
  rev?: number
  link: LinkEdit
}
/**
 * Link ID and revision.
 */
export interface DoForgetLink {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'forget_link'
  target: Identifier
  rev: number
}
/**
 * Monitor ID and revision.
 */
export interface DoCheckMonitor {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'check_monitor'
  target: Identifier
  rev: number
}
/**
 * Monitor ID and revision.
 */
export interface DoStopMonitor {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'stop_monitor'
  target: Identifier
  rev: number
}
/**
 * Monitor ID and revision.
 */
export interface DoPauseMonitor {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'pause_monitor'
  target: Identifier
  rev: number
}
/**
 * Monitor ID and revision.
 */
export interface DoResumeMonitor {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'resume_monitor'
  target: Identifier
  rev: number
}
/**
 * Watch ID and revision.
 */
export interface DoDeleteWatch {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'delete_watch'
  target: Identifier
  rev: number
}
/**
 * Watch ID and revision.
 */
export interface DoPauseWatch {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'pause_watch'
  target: Identifier
  rev: number
}
/**
 * Watch ID and revision.
 */
export interface DoResumeWatch {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'resume_watch'
  target: Identifier
  rev: number
}
/**
 * Watch ID and revision. Answer contains newline-separated conditions. Status is the hold duration.
 */
export interface DoEditWatch {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'edit_watch'
  target: Identifier
  rev: number
  title: string
  answer: string
  status?: string
  at?: string
  cooldown?: string
  routine?: RoutineInput
}
/**
 * Delivery rule ID and revision.
 */
export interface DoEditDelivery {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'edit_delivery'
  target: Identifier
  rev: number
  status: 'default' | 'brief' | 'important' | 'sunday' | 'important_sunday'
}
/**
 * What happens to login codes in mail. Uses the attention revision.
 */
export interface DoLoginCodes {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'login_codes'
  rev: number
  status: 'hide' | 'notify' | 'show'
}
/**
 * Accepted for released apps and without effect. A team always does larger research.
 */
export interface DoResearchTeam {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'research_team'
  rev: number
  status: 'on' | 'off'
}
/**
 * Decision Lab event ID.
 */
export interface DoMarkMissed {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'mark_missed'
  target: Identifier
}
/**
 * Decision Lab event ID.
 */
export interface DoClearMissed {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'clear_missed'
  target: Identifier
}
/**
 * Update or research run ID with the current rating revision (initially zero).
 */
export interface DoRateUpdate {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'rate_update'
  target: Identifier
  rev: number
  status: 'helpful' | 'dismissed' | 'reset'
}
/**
 * Update or research run ID with the current rating revision (initially zero).
 */
export interface DoRateResearch {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'rate_research'
  target: Identifier
  rev: number
  status: 'helpful' | 'dismissed' | 'reset'
}
/**
 * Notification ID and optional preference revision.
 */
export interface DoNotificationFeedback {
  chatId: Identifier
  mode: 'codex'
  commandId: Identifier
  action: 'notification_feedback'
  target: Identifier
  rev?: number
  status: 'helpful' | 'quiet' | 'less' | 'repeat' | 'mute' | 'reset'
}
export interface DoWorkflow {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  target: Identifier
  rev: number
  action: 'workflow'
  status: 'start' | 'accept' | 'stop' | 'pause' | 'resume' | 'revise'
  answer?: string
}
export interface DoTaskDuration {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  target: Identifier
  rev: number
  action: 'task_duration'
  status: 'estimate' | 'finish'
  answer: string
}
export interface DoContactNote {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  target: Identifier
  rev: number
  action: 'contact_note'
  answer?: string
}
export interface DoRelationshipFeedback {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  target: Identifier
  rev: number
  action: 'relationship_feedback'
  status: 'correct' | 'hide' | 'undo'
  answer?: string
}
export interface DoSuggestionFeedback {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  target: Identifier
  rev: number
  action: 'suggestion_feedback'
  status: 'dismiss' | 'undo'
}
export interface DoConnectCommitment {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  target: Identifier
  rev: number
  action: 'connect_commitment'
  status: 'link' | 'separate' | 'merge' | 'split'
  answer: string
  restore?: number
}
export interface DoMatterNode {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  target: Identifier
  rev: number
  action: 'matter_node'
  status: 'label' | 'link' | 'separate'
  title?: string
  answer?: Identifier
}
export interface DoRoutineIdea {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  target: Identifier
  rev: number
  action: 'routine_idea'
  status: 'daily' | 'weekly' | 'dismiss'
  at?: string
  answer?: string
}
export interface DoManageProject {
  chatId: Identifier
  commandId: Identifier
  mode: 'codex'
  action: 'manage_project'
  target: Identifier
  rev: number
  status: 'start' | 'stop' | 'pause' | 'resume' | 'research'
  title?: string
}
export interface TravelProfile {
  id: string
  name: string
  revision: string
  origin?: string
  destination?: string
  service: 'sbb' | 'maps' | 'weather' | 'holidays'
  poll: boolean
  savedRoute?: boolean
  watch?: Journey
}
export interface TravelSnapshot {
  source: string
  checked: string
  facts: {
    key: string
    text: string
    signal: string
  }[]
  hours?: {
    at: string
    celsius: number
    rainPercent: number
    gustKmh: number
  }[]
  tickets?: {
    product: string
    date: string
    train?: string
    origin?: string
    destination?: string
    price?: string
    class?: string
    departure?: string
  }[]
  trips?: Journey[]
  places?: {
    name: string
    point: string
    kind: string
  }[]
}
export interface TravelPage {
  profiles: TravelProfile[]
  result?: TravelSnapshot
}
export interface SetupProgress {
  stage: 'unconfigured' | 'preparing' | 'introduction' | 'memory' | 'apps' | 'ready' | 'incomplete' | 'deferred'
}
export interface PlanModel {
  model: string
  for: string[]
  optional?: boolean
  available: boolean
}
export interface PlanStatus {
  status: 'connected' | 'disconnected' | 'unavailable' | 'codex' | 'codex_connected'
  models?: PlanModel[]
}
export interface PlanStart {
  url: string
}
export interface GatewayState {
  state: 'saved'
}
export interface GatewayTool {
  locked?: string
  name: string
  description: string
  read: boolean
  mode: 'allow' | 'blocked' | 'ask'
  fingerprint: string
  schema: null
}
export interface CodingProjects {
  rev: string
  /**
   * IDs of the projects Pip may see.
   */
  projects: string[]
  choices?: {
    id: string
    title: string
  }[]
  /**
   * T3 Code ends the sign-in then. It cannot be renewed, only repeated.
   */
  expires?: string
}
/**
 * Filled from T3 Code. Build links from environment and id, each percent-encoded: t3code://threads/{environment}/{id} for the desktop app, https://app.t3.codes/{environment}/{id} for the web app, and https://app.t3.codes/threads/{environment}/{id} to let the device choose. Show an unknown state as its title without a status.
 */
export interface CodingThread {
  account: string
  environment: string
  id: string
  title: string
  project: string
  /**
   * working, question, approval, finished, failed, stopped, idle or unreachable
   */
  state: string
  model?: string
  /**
   * The agent’s latest words. Plain text.
   */
  said?: string
  since?: string
  until?: string
  pullRequest?: {
    number: number
    state?: string
    url: string
  }
}
/**
 * A coding agent’s own words. Plain text, never markup.
 */
export interface CodingQuestion {
  header?: string
  prompt: string
  many?: boolean
  options?: {
    label: string
    detail?: string
  }[]
}
export interface HomeDevices {
  rev: string
  mode?: HomeMode
  devices: HomeSelection1
  except?: HomeExceptions
  /**
   * Send this back with a decision about except. Whatever is newer stays open.
   */
  seen?: number
  areas?: {
    id: string
    name: string
  }[]
  access?: HomeAccess
  unattended?: HomeUnattended
  /**
   * Sent with choices. Tells whether the token belongs to an administrator.
   */
  admin?: boolean
  choices?: {
    id: string
    name?: string
    area?: string
    class?: string
    diagnostic?: boolean
    hidden?: boolean
    actions?: boolean
    /**
     * What an exception for the whole device covers. The same for all of its entities, also from another integration.
     */
    device?: string
    deviceName?: string
    areaId?: string
    /**
     * What the exceptions allow for it. Show this instead of working it out.
     */
    access?: 'none' | 'read' | 'control'
  }[]
}
/**
 * Shared devices by exact entity ID. A missing device is not shared.
 */
export interface HomeSelection1 {
  [k: string]: 'read' | 'control' | undefined
}
export interface PeopleReview {
  enabled: boolean
  rev: string
  targets: {
    id: string
    label: string
    service: string
    seen?: string[]
  }[]
  contacts: {
    contactId: string
    name: string
    emails: string[]
    organization?: string
  }[]
  links: {
    id: string
    name: string
    key: string
    account: string
    label: string
    inactive: boolean
  }[]
}
export interface GatewayAccount {
  fixed?: boolean
  meetEvents?: boolean
  eventsAvailable?: boolean
  events?: 'live' | 'pending' | 'unavailable'
  notes?: string
  hook?: string
  signed?: boolean
  pending?: boolean
  accessIssue?: 'denied' | 'sign_in' | 'service_disabled'
  /**
   * Home Assistant devices the owner picked. Missing while all are shared.
   */
  devices?: number
  /**
   * Missing while all is well. offline: nothing has arrived from Home Assistant for a minute, or the server cannot store it. setup: the connection settings cannot be used. What is shared does not change.
   */
  connection?: 'offline' | 'setup'
  /**
   * The whole home is shared, except for exceptions.
   */
  allDevices?: boolean
  /**
   * Areas and devices left out while the whole home is shared.
   */
  exceptions?: number
  /**
   * Something in the home stays hidden until the owner looks at its exceptions and saves.
   */
  review?: boolean
  /**
   * T3 Code projects the owner shared.
   */
  projects?: number
  /**
   * When a T3 Code sign-in ends.
   */
  expires?: string
  id: string
  name: string
  service: string
  rev: string
  automation: boolean
  poll: boolean
  fastUntil?: string
  pollStatus?: {
    lastSuccess?: string
    nextCheck: string
    reason:
      | 'initial'
      | 'waiting'
      | 'overnight'
      | 'outside_work'
      | 'low_activity'
      | 'calendar'
      | 'work'
      | 'regular'
      | 'catch_up'
      | 'retry'
      | 'rate_limit'
    failures: number
  }
  tools: GatewayTool[]
}
export interface GatewaySettings {
  accounts: GatewayAccount[]
}
export interface ServerReply {
  problem?: string
  message?: string
  conflict?: boolean
}
export interface ServerSettings {
  groups: ServerGroup[]
  /**
   * Forms whose service does not answer now.
   */
  missing?: string[]
}
export interface ServerGroup {
  id: string
  /**
   * Such as apps, models or background. Show a form of an unknown section too.
   */
  section: string
  title: string
  description?: string
  /**
   * To copy into the form of a provider.
   */
  address?: string
  /**
   * A page of the public guide.
   */
  guide?: string
  several?: boolean
  /**
   * Entries cannot be added or removed.
   */
  fixed?: boolean
  test?: boolean
  rev: string
  fields: ConfigField[]
  entries: {
    id: string
    name: string
    note?: string
    values: {
      [k: string]: string | boolean | number | unknown[] | undefined
    }
    /**
     * Secret fields that are saved. Their values never leave the server.
     */
    kept?: string[]
    /**
     * Replaces the fields of the form for this entry.
     */
    fields?: ConfigField[]
  }[]
}
export interface ConfigField {
  defaultOn?: boolean
  /**
   * Show the field only while the named one has this value, and send nothing for it otherwise.
   */
  only?: {
    key: string
    value: string
  }
  key: string
  type: 'text' | 'secret' | 'file' | 'url' | 'toggle' | 'select' | 'list' | 'number' | 'multiline'
  label: string
  hint?: string
  placeholder?: string
  required?: boolean
  advanced?: boolean
  options?: {
    value: string
    label: string
  }[]
}
export interface ConfigForm {
  icon?: string
  symbol?: string
  warning?: string
  version: 1
  name: string
  kind: 'connector' | 'mcp' | 'key'
  description: string
  authorization: 'direct' | 'oauth' | 'login' | 'pending'
  fields: ConfigField[]
}
export interface SettingsGroup {
  form: ConfigForm
  formRev: string
  rev: string
  entries: {
    [k: string]: string | boolean | number | string[] | undefined
  }[]
  ready: {
    [k: string]: string | undefined
  }
  static: boolean
  hints?: {
    [k: string]:
      | {
          readAt?: string
          people?: string[]
          projects?: string[]
        }
      | undefined
  }
}
export interface SkillLibrary {
  guides: {
    name: string
    description: string
    roles: string[]
    body: string
    local: boolean
  }[]
  personal: PersonalSkill[]
  topics: {
    [k: string]: string | undefined
  }
  localUnavailable: boolean
}
export interface PersonalSkill {
  body: string
  id: string
  rating?: string
  rev: number
  state: string
  title: string
  topicId: string
  uses: number
}
export interface SettingsPanel {
  chatId: Identifier
  timezone: string
  identity: Identity
  attention: Attention
  notes: Note[]
  groups: {
    [k: string]: SettingsGroup | undefined
  }
  connections: Connection[]
  morning?: BriefPlan
  linked?: Linked
  pattern?: {
    start: string
    end: string
    days: string[]
    samples: number
  }
  [k: string]: unknown | undefined
}
export interface Identity {
  rev: number
  name: string
  color: string
}
export interface Attention {
  hoursSet?: boolean
  rev: number
  days: ('mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun')[]
  start: string
  end: string
  areas: {
    [k: string]:
      | {
          mode: string
          digest?: string
        }
      | undefined
  }
  adaptive?: boolean
  meetingLead?: number
  signIn?: 'now' | 'morning' | 'off'
  loginCodes?: 'hide' | 'notify' | 'show'
  researchTeam?: boolean
  quietStart?: string
  quietEnd?: string
  learned?: {
    id: Identifier
    text: string
    kind: 'priority' | 'hours' | 'meeting'
  }[]
}
export interface Note {
  lesson?: 'preference' | 'episode' | 'correction' | 'opportunity'
  recalledAt?: string
  area?: string
  after: number
  body: string
  category: string
  disputed?: boolean
  evidence?: number
  examples?: string[]
  expires?: string
  id: string
  observed: string
  origin: string
  ref: string
  revision: number
  /**
   * Optional shorter wording awaiting owner review. The original body stays authoritative.
   */
  concise?: string
  /**
   * Editor for this confirmed global profile entry. Omitted for ordinary memories and items awaiting review.
   */
  profilePage?: 'account' | 'assistant'
  /**
   * Assistant reply that saved this exact wording.
   */
  savedBy?: string
  sourceTopic?: string
}
export interface Connection {
  /**
   * Account address, if the provider has reported it. Display it to tell accounts apart.
   */
  address?: string
  gaps: number
  id: string
  name: string
  readAt?: string
  reads?: string
  recoveredAt?: string
  seenAt?: string
  since?: string
  status: string
  area?: string
}
export interface BriefPlan {
  area?: string
  id: string
  rev: number
  topicId: string
  title: string
  at: string
  window: string
  days: string[]
  sections: string[]
  trigger?: string
  condition?: string
  focus?: string
  delivery?: string
  outcome?: string
  lastCheck?: string
  lastDelivery?: string
  nextAt?: string
  morning?: boolean
}
/**
 * What Pip filed on its own or for the owner. Origin says who decided.
 */
export interface Linked {
  day: {
    mode: string
    origin: 'owner' | 'calendar' | 'holiday' | 'previous' | 'hours'
    detail?: string
  }
  accounts: {
    id: string
    area: string
    origin: 'owner' | 'learned' | 'none'
    /**
     * Present for GitHub. A repository goes before its owner, written as owner/*, and both go before the account.
     */
    repositories?: {
      name: string
      area: string
    }[]
  }[]
}
export interface Handover {
  code: string
}
export interface ClaimedHandover {
  session: string
  text: string
}
export interface SettingsSession {
  session: string
}
export interface SidePanel {
  panel: Identifier
  questions: {
    id: Identifier
    body: string
    answer?: string
    state: 'queued' | 'running' | 'done' | 'failed'
    kept?: boolean
  }[]
}
export interface PasskeyChallenge {
  id: string
  options: {
    publicKey: {}
  }
}
export interface MeetResult {
  state: 'active' | 'off' | 'processing' | 'ready' | 'unknown' | 'unavailable'
  text?: string
}
export interface SettingsEnrollment {
  hatched: boolean
  passkey?: '' | 'available' | 'registered'
  create: boolean
  contract?: string
  /**
   * Clients built for this contract version or a later one work with the server.
   */
  oldestClient?: string
}
export interface AuthorizationLink {
  url: string
}
export interface SetupCode {
  code: string
  expires: string
  /**
   * Base64 PNG of the exact WB1 pairing text.
   */
  qr: string
}
export interface PairedDevice {
  token: string
}
/**
 * Supported owner API features only. Availability and permission are checked per request.
 */
export interface Capabilities {
  features?: string[]
  contract: string
  /**
   * The kinds this server sends, each with its version.
   */
  prompts: {
    [k: string]: number | undefined
  }
}
export interface Page {
  work?: WorkDetail
  capabilities?: Capabilities
  apps?: AppCatalog
  linked?: Linked
  activity?: Activity
  chatId: Identifier
  prompts?: Prompts
  prompt?: Prompt
  document?: Document
  evidence?: Evidence
  trace?: MessageTrace
  lab?: Lab
  memory?: MemorySnapshot
  messages: Message[]
  mode: 'codex'
  /**
   * Advance using messages or records as specified by the method.
   */
  more: boolean
  part?: FilePart
  pushEnabled?: boolean
  records?: RecordList
  replyChanges?: ReplyChange[]
  reviewParts?: ReviewPart[]
  today?: DayPlan
  topicMemory?: MemorySnapshot
  usage?: Usage
  workspace?: Workspace
  /**
   * Names the content of the snapshot. Opaque.
   */
  workspaceTag?: string
  workspaceUpdate?: WorkspaceUpdate
}
export interface WorkDetail {
  item: WorkItem
  detail?: string
  doneWhen?: string
  /**
   * The run ended without showing that the task is complete.
   */
  unconfirmed?: boolean
  result?: string
  documentIds?: Identifier[]
  /**
   * Newest first.
   */
  log: {
    at: string
    /**
     * Currently started, progress, waiting, woke, asked, answered, sent, result, blocked, failed, done, stopped or reopened.
     */
    kind: string
    line: string
    messageId?: Identifier
  }[]
}
/**
 * One thing Pip does for the owner. The server derives group, phase and line on every read. Show an unknown phase as text without a symbol of its own.
 */
export interface WorkItem {
  id: Identifier
  /**
   * Currently task, prompt, commitment, schedule, monitor, worker, browser, reply or reviews.
   */
  kind: string
  topicId: Identifier
  title: string
  group: 'needs' | 'progress' | 'todo' | 'closed'
  /**
   * Currently decide, failed, ready, working, waiting, todo, done or stopped.
   */
  phase: string
  line?: string
  /**
   * When Pip looks again, or the deadline of the owner's own work.
   */
  nextAt?: string
  repeat?: 'daily' | 'weekly'
  /**
   * The prompt that belongs to this item. Never show another one in its place.
   */
  promptId?: string
  /**
   * The message that shows this item as a card.
   */
  messageId?: string
  actions?: {
    stop?: WorkAction
    reopen?: WorkAction
    check?: WorkAction
    done?: WorkAction
    start?: WorkAction
    /**
     * Reopen cannot undo this stop. Ask before sending it.
     */
    final?: boolean
  }
}
/**
 * A complete command. Add only chatId, mode and commandId.
 */
export interface WorkAction {
  action:
    | 'cancel'
    | 'reopen'
    | 'complete'
    | 'run'
    | 'accept_task'
    | 'check_task'
    | 'cancel_commitment'
    | 'complete_commitment'
    | 'reopen_commitment'
    | 'cancel_schedule'
    | 'resume_schedule'
    | 'stop_monitor'
    | 'check_monitor'
    | 'resume_monitor'
    | 'stop_worker'
    | 'stop_browser'
    | 'cancel_reviews'
  target: Identifier
  rev: number
}
export interface AppCatalog {
  settings: boolean
  setups?: {
    service: string
    title: string
    symbol: string
    authorization: 'oauth' | 'pending' | 'login' | 'direct'
    warning: string
    description: string
    profiles: {
      id: string
      label: string
      summary: string
      connected: boolean
    }[]
  }[]
  items: {
    title: string
    symbol: string
    events?: boolean
    warning?: string
    id: string
    service: string
    label: string
    writes?: string[]
    actions?: string[]
    revision?: string
    tools: number
    reads: number
    review: number
    poll: boolean
    issue?: 'denied' | 'sign_in' | 'service_disabled'
  }[]
}
export interface Activity {
  backgroundRuns: number
  calls: Calls
  comparison?: BookingComparison
  connectorChecks: boolean
  connectorRuns: number
  day: string
  directEvents: number
  findings: number
  investigations: StageStats
  items: ActivityItem[]
  pendingWakes: number
  quiet: boolean
  receivedEvents: number
  reported: number
  routing: StageStats
  scheduleRuns: number
  scheduledAI: boolean
  screenedOut: number
  sources: SourceHealth[]
  timeZone: string
  tokens: number
  triageTokens: number
  updatesUsed: number
  waitingInputs: number
}
export interface Calls {
  accepted: number
  attempts: number
  busy: number
  failed: number
  notices: number
  pushAttempts: number
  recovered: number
  retries: number
  returned: number
  screenings: number
  uncertain: number
  unknownUsage: number
}
export interface BookingComparison {
  both: number
  onlyModel: number
  onlyRule: number
  unassessed: number
}
export interface StageStats {
  attempts: number
  medianMs?: number
  reads: number
  reported: number
  tokens: number
}
export interface ActivityItem {
  details?: RunDetails
  durationMs?: number
  id: string
  kind: string
  startedAt: string
  state: string
  topicId: string
}
export interface RunDetails {
  actions?: string[]
  cached?: number
  contextBytes?: number
  contextReads?: number
  critical?: boolean
  effort?: string
  evidenceCount?: number
  evidenceSources?: string[]
  finding?: string
  firstEventMs?: number
  firstPreviewMs?: number
  groupSize?: number
  input?: number
  instructionBytes?: number
  interactive: boolean
  memoryReads?: number
  memorySearches?: number
  model?: string
  modelRounds?: number
  output?: number
  prepared?: boolean
  priority?: boolean
  providerRetries?: number
  reads?: number
  reason?: string
  resource?: string
  retryAt?: string
  revision?: number
  role?: string
  searches?: number
  setupMs?: number
  stage?: string
  stoppedAt?: string
  taskId?: string
  tier?: string
  tokens?: number
  toolBytes?: number
  triage?: string
  triageTokens?: number
  triageVote?: string
  updates?: number
}
export interface SourceHealth {
  connected: boolean
  filtered: number
  gapAt?: string
  gaps: number
  lastGap?: string
  pending: number
  readAt?: string
  source: string
  status: string
}
/**
 * Everything open and what was settled recently. Comes with every chat.history.
 */
export interface Prompts {
  items: Prompt[]
  /**
   * The gateway did not answer, so approvals are missing. Keep the ones you have, without actions.
   */
  partial?: boolean
}
/**
 * One thing that waits for the owner, or what became of it. It never changes under its ID while it is pending. Keep an unknown kind, version or state readable without actions.
 */
export interface Prompt {
  id: Identifier
  version: number
  /**
   * question, approval or elsewhere
   */
  kind: string
  /**
   * pending, running, done, declined, expired, changed or unknown
   */
  state: string
  topicId: Identifier
  /**
   * The message that asks. Show the prompt there.
   */
  messageId?: string
  /**
   * Only for an approval. The owner message that led to it. Show the prompt with the reply to that message. Pending approvals of one group are decided together.
   */
  groupId?: string
  taskId?: Identifier
  /**
   * The server refuses every decision after it. Only while pending.
   */
  expiresAt?: string
  /**
   * When the server reminds a device once if nobody decided. Not another deadline.
   */
  remindAt?: string
  /**
   * The same names as in a widget.
   */
  symbol?: string
  title: string
  /**
   * What it is about, such as the recipient.
   */
  line?: string
  /**
   * The app and account it uses. Missing together with line while only a call keeps a browser session open.
   */
  account?: string
  /**
   * What happened, in words.
   */
  result?: string
  /**
   * Where the owner can look, such as the calendar after an unknown outcome.
   */
  links?: WidgetLink[]
  /**
   * How the work that waited for this answer goes on.
   */
  continuation?: 'queued' | 'running' | 'failed'
  /**
   * A step of a workflow, which asks even for a read.
   */
  workflow?: boolean
  /**
   * Only while an approval is pending. What fixed rules found unusual, at most one entry for each code and the most serious first. It informs and never blocks. The first field of details repeats the texts under the label Check first.
   */
  warnings?: {
    /**
     * recipient, lookalike, many, sensitive, elsewhere or earlier. Show the text of an unknown one as well.
     */
    code: string
    text: string
  }[]
  /**
   * Only for an approval that expired or changed. Nothing ran, and the owner can ask for the same again.
   */
  again?: boolean
  question?: PromptQuestion
  thread?: CodingThread
  /**
   * Only for elsewhere. Empty if the agent needs a permission, which T3 Code does not describe.
   */
  questions?: CodingQuestion[]
  details?: PromptDetails
}
/**
 * A target. Build the address from it. Ignore an unknown kind.
 */
export interface WidgetLink {
  /**
   * web, maps, t3code or waddleby
   */
  kind: string
  /**
   * For t3code the verb, such as Answer. The client adds where.
   */
  label?: string
  url?: string
  /**
   * An address of the service itself. Show the host of any other.
   */
  own?: boolean
  from?: WidgetPoint
  to?: WidgetPoint
  mode?: string
  environment?: string
  thread?: string
  topicId?: string
  documentId?: string
}
export interface WidgetPoint {
  name: string
  latitude: number
  longitude: number
}
export interface PromptQuestion {
  mode: 'text' | 'single' | 'multiple'
  /**
   * date asks for a day, checklist for things to tick off. Show an unknown value as usual for its mode.
   */
  input?: string
  options?: QuestionOption[]
  /**
   * What the owner chose. Only once it is done.
   */
  selected?: string[]
  /**
   * What the owner wrote next to the choices.
   */
  note?: string
}
export interface QuestionOption {
  id: string
  /**
   * Wrap or shorten a longer one. Its length never makes the question unanswerable.
   */
  label: string
}
/**
 * Only from prompt.get, and only for a pending approval.
 */
export interface PromptDetails {
  /**
   * Plain text. Hidden direction characters are already written out, such as \u202e.
   */
  fields: {
    label: string
    value: string
  }[]
  effect: string
  /**
   * The one text the owner may change. It is not in fields. Send the new wording as text with approve.
   */
  edit?: {
    label: string
    value: string
  }
  exact: {
    account: string
    tool: string
    /**
     * JSON
     */
    arguments: string
  }
  approve: PromptButton
  decline: PromptButton
}
export interface PromptButton {
  label: string
  destructive?: boolean
}
export interface Document {
  addedLinks?: string[]
  body?: string
  checked?: string
  current?: number
  tables?: {
    header: string[]
    first: number
    rows: string[][]
  }[]
  editableBody?: string
  following: boolean
  id: string
  links?: string[]
  outdated?: boolean
  removedLinks?: string[]
  research?: boolean
  rev: number
  saved?: string
  source?: string
  sourceId?: string
  title: string
  topicId: string
  updating?: boolean
}
export interface Evidence {
  items: ContextHit[]
  messageId: string
  topicId: string
  unavailable: number
}
export interface ContextHit {
  date: string
  excerpt: string
  kind: string
  ref?: string
  status: string
  title: string
}
export interface MessageTrace {
  messageId: string
  topicId: string
  input?: string
  output?: string
  attempts: TraceAttempt[]
}
export interface TraceAttempt {
  kind: string
  outcome: string
  disposition: string
  recovered: boolean
  startedAt: string
  offsetMs: number
  durationMs?: number
  profiles?: string[]
  metrics: {}
  actions?: string[]
  steps: {
    kind: 'phase' | 'tool' | 'model' | 'web'
    name: string
    input?: {
      [k: string]: string | undefined
    }
    output?: {
      [k: string]: string | undefined
    }
    startMs: number
    durationMs?: number
    failed?: boolean
  }[]
}
export interface Lab {
  adaptive: Trial
  baseline: Trial
  busy?: BusyTrial
  calls: number
  compared: number
  days: number
  direct: number
  evaluation: Evaluation
  feedback: FeedbackSummary
  flagged: number
  limits?: LimitTrial[]
  /**
   * The newest events that scorer.risks counts, at most 100. Only on the first page.
   */
  misses?: LabEvent[]
  /**
   * How screening ran in this period, oldest first. Two entries mean that the counts mix both. Missing if the screening model was not asked. Only on the first page.
   */
  modes?: ScreeningMode[]
  medianMs?: number
  next?: string
  observations: number
  recent: LabEvent[]
  replaced: number
  reported: number
  scored: number
  scorer: Trial
  screening: number
  silent?: {
    [k: string]: number | undefined
  }
  /**
   * Start of the period. Only on the first page.
   */
  since?: string
  timing?: TimingTrial
  tokens: number
}
export interface Trial {
  groups: number
  kept: number
  risks: number
  unverified: number
}
/**
 * What updates did when they reached a conversation in the middle of an exchange, or would have done while the worker only observes. Right and wrong compare interruptions with the owner's rating.
 */
export interface BusyTrial {
  interrupt: number
  interruptRight: number
  interruptWrong: number
  note: number
  queue: number
}
export interface Evaluation {
  cases: Scenario[]
  passed: number
  version: number
}
export interface Scenario {
  actual: string
  area: string
  expected: string
  id: string
  input: string
}
export interface FeedbackSummary {
  trends?: {
    kind: string
    current: number
    previous: number
  }[]
  dismissed: number
  helpful: number
  medianMs?: number
  pausedSkills: number
  replies: number
  reported: number
  tokens: number
  usefulSkills: number
}
/**
 * What one confidence limit would have dropped. Risks turned out useful. Nobody assessed the unverified ones.
 */
export interface LimitTrial {
  confidence: number
  dropped: number
  risks: number
  unverified: number
}
export interface LabEvent {
  at: string
  canMark: boolean
  contextBytes: number
  critical: boolean
  elapsedMs?: number
  examples: number
  group: number
  id: string
  instructionBytes: number
  marked: boolean
  pattern: string
  priority: boolean
  reason: string
  resource: string
  source: string
  state: string
  toolBytes: number
  vote: string
}
/**
 * With shadow, votes are recorded and change nothing. With filter, they are applied. Counts the requests to the screening model, also those without an answer.
 */
export interface ScreeningMode {
  first: string
  last: string
  mode: 'shadow' | 'filter'
  requests: number
}
/**
 * What the learned notification threshold changed, or would have changed while mode is observe. Right and wrong compare each change with the owner's own reaction.
 */
export interface TimingTrial {
  answers: number
  hold: number
  holdRight: number
  holdWrong: number
  mode: 'observe' | 'adaptive' | 'off'
  raise: number
  raiseRight: number
  raiseWrong: number
  scored: number
}
export interface MemorySnapshot {
  book: string
  notes: Note[]
  version: number
}
export interface Message {
  call?: CallInfo
  /**
   * The call this owner message was spoken in. The call message has this ID once the call ends.
   */
  callId?: string
  brief?: MessageBrief
  quote?: Quote
  widget?: Widget
  /**
   * Browser jobs that stand under this message. A follow-up moves its job to the newest message.
   */
  jobs?: BrowserWork[]
  browsed?: BrowserWork1
  session?: BrowserWork2
  loginCode?: {
    code: string
    expiresAt: string
  }
  author: string
  body: string
  briefLinks?: BriefLink[]
  canRetry?: boolean
  createdAt: string
  destinations?: {
    [k: string]: MessageAnchor | undefined
  }
  documents?: Document[]
  file?: ChatFile
  /**
   * The images after file in the order sent. Each has its own ID for file.get.
   */
  moreImages?: ChatFile[]
  forwardedFrom?: MessageAnchor
  fromMainChat?: boolean
  /**
   * New notes saved by this reply.
   */
  memoriesSaved?: number
  /**
   * New notes proposed for review by this reply.
   */
  memoriesSuggested?: number
  /**
   * Context or project receipts are available. Personalization from memory alone does not set this flag.
   */
  hasSources?: boolean
  id: Identifier
  records?: RecordLink[]
  replyTo?: Identifier
  /**
   * What this message asked. An entry in the page’s prompts is newer.
   */
  prompts?: Prompt[]
  /**
   * On a message of the owner: when the reply took long and went on beside the conversation. It stays after the reply ended.
   */
  movedAt?: string
  retrying?: boolean
  rev: number
  scheduleLinks?: ScheduleLink[]
  seq: number
  state?: string
  steeredInto?: string
  topicId?: Identifier
  topicLinks?: string[]
}
export interface CallInfo {
  videoSeconds?: number
  seconds: number
  summary: string
  summarized: boolean
}
export interface MessageBrief {
  area?: string
  title: string
  day: string
  sections: {
    title: string
    items: {
      text: string
      kind: string
      id?: string
      topicId?: string
      action?: 'prepare_meeting' | 'plan_task' | 'draft_followup' | 'review_update'
      /**
       * The IDs in workspace.notifications that this line is about. Identical updates share a line.
       */
      updates?: Identifier[]
    }[]
  }[]
  morning?: boolean
}
export interface Quote {
  id: Identifier
  seq: number
  text?: string
  correctionFor?: Identifier
}
/**
 * Display data. It carries no commands and no permissions.
 */
export interface Widget {
  /**
   * What it is about. In a call a newer widget with the same key replaces the older one.
   */
  key: string
  /**
   * calendar, chart, door, drive, image, issue, list, mail, map, news, note, pull, route, tasks, terminal, thermometer, train or weather. Show an unknown one with a neutral symbol.
   */
  symbol: string
  title: string
  detail?: string
  /**
   * Show all times in this zone.
   */
  zone?: string
  lead?: WidgetValue
  status?: WidgetStatus
  blocks: WidgetBlock[]
  links?: WidgetLink[]
  /**
   * Missing on a view the assistant wrote itself.
   */
  source?: {
    name: string
    account?: string
    checkedAt?: string
  }
  /**
   * One line for a minimized call and for a client that knows none of the blocks.
   */
  summary: string
  /**
   * What the blocks show, in words. Give it to the voice in a call.
   */
  text?: string[]
}
/**
 * The one thing to see first.
 */
export interface WidgetValue {
  /**
   * time, date, duration, distance, money, number or text
   */
  kind: string
  at?: string
  date?: string
  seconds?: number
  meters?: number
  amount?: string
  currency?: string
  number?: number
  unit?: string
  digits?: number
  text?: string
}
/**
 * Add how long it lasts since then, or how long it took until then.
 */
export interface WidgetStatus {
  text: string
  tone?: WidgetTone
  since?: string
  until?: string
}
export interface WidgetText {
  type: 'text'
  text: string
}
export interface WidgetFacts {
  type: 'facts'
  items: {
    label: string
    text: string
  }[]
}
export interface WidgetList {
  type: 'list'
  /**
   * agenda, numbered or missing. The numbers belong to the pins of a map.
   */
  style?: string
  items: WidgetItem[]
  /**
   * Rows that were not sent.
   */
  omitted?: number
}
export interface WidgetItem {
  title: string
  detail?: string
  start?: string
  end?: string
  /**
   * For the whole day.
   */
  date?: string
  /**
   * The day after the last one.
   */
  endDate?: string
  value?: WidgetValue1
  badge?: WidgetBadge
  link?: WidgetLink
}
/**
 * Format it for the device. Leave out an unknown kind.
 */
export interface WidgetValue1 {
  /**
   * time, date, duration, distance, money, number or text
   */
  kind: string
  at?: string
  date?: string
  seconds?: number
  meters?: number
  amount?: string
  currency?: string
  number?: number
  unit?: string
  digits?: number
  text?: string
}
export interface WidgetBadge {
  text: string
  tone?: WidgetTone
}
export interface WidgetChart {
  type: 'chart'
  /**
   * bars, line or spans
   */
  style: string
  bars?: {
    label: string
    detail?: string
    value: WidgetValue1
  }[]
  /**
   * In order of time. A point without a value is a gap.
   */
  points?: {
    at: string
    value?: number
    low?: number
    high?: number
  }[]
  unit?: string
  digits?: number
  from?: string
  to?: string
  /**
   * The state between the spans.
   */
  rest?: string
  spans?: {
    from: string
    to: string
    label: string
    tone?: WidgetTone
  }[]
}
/**
 * Places or one route.
 */
export interface WidgetMap {
  type: 'map'
  places?: WidgetPoint[]
  route?: WidgetRoute
}
export interface WidgetRoute {
  /**
   * walking, cycling, driving or transit
   */
  mode: string
  from: WidgetPoint
  to: WidgetPoint
  meters: number
  seconds: number
  provider: string
  /**
   * Latitude and longitude along the way. Missing for transit.
   */
  path?: number[][]
}
/**
 * It draws the whole card. For provider apple, show the Apple Weather mark and link to https://weatherkit.apple.com/legal-attribution.html. Link each alert.
 */
export interface WidgetForecast {
  type: 'forecast'
  place: string
  latitude: number
  longitude: number
  /**
   * Show all times in this zone.
   */
  zone: string
  /**
   * apple or open-meteo
   */
  provider: string
  now?: WeatherPoint
  hours?: WeatherPoint[]
  days?: {
    date: string
    low: number
    high: number
    sky: Sky
    rainPercent: number
  }[]
  alerts?: {
    title: string
    until?: string
    link?: string
  }[]
}
export interface WeatherPoint {
  at: string
  celsius: number
  sky: Sky
  rainPercent: number
  windKmh: number
  night?: boolean
}
/**
 * The next connections between two stops. It draws the whole card.
 */
export interface WidgetTrips {
  type: 'trips'
  from: string
  to: string
  /**
   * Show all times in this zone.
   */
  zone: string
  /**
   * The timetable to credit.
   */
  provider: string
  trips: {
    departure: string
    arrival: string
    /**
     * The arrival with current delays.
     */
    expected?: string
    platform?: string
    /**
     * The stop where the first ride starts, if there is a way to walk first.
     */
    board?: string
    boardAt?: string
    /**
     * The trains in order, separated by an arrow.
     */
    line?: string
    transfers: number
    delayMinutes?: number
    cancelled?: boolean
    warning?: string
  }[]
}
/**
 * Images the owner sent earlier. Load each file like any chat file, with its own topicId, never from a website.
 */
export interface WidgetPictures {
  type: 'pictures'
  items: {
    file: ChatFile
    caption?: string
  }[]
}
export interface ChatFile {
  thumbnailSize?: number
  clipped?: boolean
  digest: string
  id: string
  kind: 'image' | 'text' | 'pdf' | 'docx' | 'meeting'
  name: string
  recognized?: string
  rev: number
  size: number
  taskId?: string
  topicId: string
}
/**
 * One job of the assistant in the shared browser. The server writes step from what happened.
 */
export interface BrowserWork {
  id: Identifier
  /**
   * working, waiting, done, stopped or failed. Show an unknown one without actions.
   */
  state: string
  step: string
  link?: string
  /**
   * The latest step with a picture. Read it from /v1/chat/browser/runs/{id}/pictures/{shot}.
   */
  shot?: number
  updated: string
  title?: string
  form?: BrowserForm
  /**
   * Waits for the owner's words. Answer with POST /v1/chat/browser/runs/{id}/message and its id.
   */
  question?: {
    id: Identifier
    text: string
    choices?: string[]
  }
  /**
   * What the job told the owner last, while it waits for them.
   */
  said?: string
  /**
   * What the current step is for, in words of the model. Show it as a description beside step, and never as part of a form.
   */
  doing?: string
  /**
   * The main color of the page, dark enough for white words.
   */
  tint?: string
  /**
   * The page can show details of the owner. The job then has no shot. Show a lock on the card.
   */
  private?: boolean
  /**
   * What the owner decided last in this job, in one line.
   */
  decided?: string
  /**
   * Nobody answered in time. The page is closed and nothing was sent. Offer to ask again with POST /v1/chat/browser/runs/{id}/decide.
   */
  expired?: string
  /**
   * The owner uses the page. The job goes on when they hand it back, so it needs nothing else.
   */
  yours?: boolean
  /**
   * Missing for a job the owner asked for. research, worker or task if Pip needed a website for that. Its report goes there, and only a task's job has a card.
   */
  for?: string
  /**
   * How long a finished session took. Only the message with its result has it.
   */
  seconds?: number
  /**
   * The websites a finished session read. Only its result has them.
   */
  sites?: string[]
}
/**
 * A form of a website that waits for the owner. The browser service reads it from the page, and the assistant can't word any of it. Show all of it outside the page. Send the answer to /v1/chat/browser/runs/{id}/form and keep it nowhere else.
 */
export interface BrowserForm {
  id: Identifier
  /**
   * Who gets the details.
   */
  site: string
  /**
   * False if the page isn't encrypted. Warn before anything is typed.
   */
  secure: boolean
  /**
   * The words on the button that is pressed once.
   */
  button: string
  signIn: boolean
  fields: {
    id: string
    label: string
    /**
     * text, email, tel, number, date, password, code, area, choice or check. Show an unknown one as text.
     */
    kind: string
    required: boolean
    autocomplete?: string
    options?: string[]
  }[]
  /**
   * What the form already contains.
   */
  details: {
    label: string
    value: string
  }[]
  /**
   * Lines of the page next to the form, such as a date with a price, and what the owner should know before they confirm.
   */
  summary?: string[]
  /**
   * Confirming opens the address in details, on another site and without the login from before. No button of the page is pressed.
   */
  opens?: boolean
}
/**
 * One job of the assistant in the shared browser. The server writes step from what happened.
 */
export interface BrowserWork1 {
  id: Identifier
  /**
   * working, waiting, done, stopped or failed. Show an unknown one without actions.
   */
  state: string
  step: string
  link?: string
  /**
   * The latest step with a picture. Read it from /v1/chat/browser/runs/{id}/pictures/{shot}.
   */
  shot?: number
  updated: string
  title?: string
  form?: BrowserForm
  /**
   * Waits for the owner's words. Answer with POST /v1/chat/browser/runs/{id}/message and its id.
   */
  question?: {
    id: Identifier
    text: string
    choices?: string[]
  }
  /**
   * What the job told the owner last, while it waits for them.
   */
  said?: string
  /**
   * What the current step is for, in words of the model. Show it as a description beside step, and never as part of a form.
   */
  doing?: string
  /**
   * The main color of the page, dark enough for white words.
   */
  tint?: string
  /**
   * The page can show details of the owner. The job then has no shot. Show a lock on the card.
   */
  private?: boolean
  /**
   * What the owner decided last in this job, in one line.
   */
  decided?: string
  /**
   * Nobody answered in time. The page is closed and nothing was sent. Offer to ask again with POST /v1/chat/browser/runs/{id}/decide.
   */
  expired?: string
  /**
   * The owner uses the page. The job goes on when they hand it back, so it needs nothing else.
   */
  yours?: boolean
  /**
   * Missing for a job the owner asked for. research, worker or task if Pip needed a website for that. Its report goes there, and only a task's job has a card.
   */
  for?: string
  /**
   * How long a finished session took. Only the message with its result has it.
   */
  seconds?: number
  /**
   * The websites a finished session read. Only its result has them.
   */
  sites?: string[]
}
/**
 * One job of the assistant in the shared browser. The server writes step from what happened.
 */
export interface BrowserWork2 {
  id: Identifier
  /**
   * working, waiting, done, stopped or failed. Show an unknown one without actions.
   */
  state: string
  step: string
  link?: string
  /**
   * The latest step with a picture. Read it from /v1/chat/browser/runs/{id}/pictures/{shot}.
   */
  shot?: number
  updated: string
  title?: string
  form?: BrowserForm
  /**
   * Waits for the owner's words. Answer with POST /v1/chat/browser/runs/{id}/message and its id.
   */
  question?: {
    id: Identifier
    text: string
    choices?: string[]
  }
  /**
   * What the job told the owner last, while it waits for them.
   */
  said?: string
  /**
   * What the current step is for, in words of the model. Show it as a description beside step, and never as part of a form.
   */
  doing?: string
  /**
   * The main color of the page, dark enough for white words.
   */
  tint?: string
  /**
   * The page can show details of the owner. The job then has no shot. Show a lock on the card.
   */
  private?: boolean
  /**
   * What the owner decided last in this job, in one line.
   */
  decided?: string
  /**
   * Nobody answered in time. The page is closed and nothing was sent. Offer to ask again with POST /v1/chat/browser/runs/{id}/decide.
   */
  expired?: string
  /**
   * The owner uses the page. The job goes on when they hand it back, so it needs nothing else.
   */
  yours?: boolean
  /**
   * Missing for a job the owner asked for. research, worker or task if Pip needed a website for that. Its report goes there, and only a task's job has a card.
   */
  for?: string
  /**
   * How long a finished session took. Only the message with its result has it.
   */
  seconds?: number
  /**
   * The websites a finished session read. Only its result has them.
   */
  sites?: string[]
}
export interface BriefLink {
  id: string
  kind: string
}
export interface MessageAnchor {
  id: string
  request?: boolean
  seq: number
}
export interface RecordLink {
  id: string
  title: string
}
export interface ScheduleLink {
  cadence: string
  delivery: boolean
  detail: string
  id: string
  kind: string
  outcome: string
  topicId: string
  searchQueries?: string[]
  sourceLinks?: string[]
  visitedSites?: string[]
  when: string
}
export interface FilePart {
  thumbnail?: boolean
  chatId: string
  data?: string
  id: string
  part: number
  preview?: boolean
  topicId: string
}
export interface RecordList {
  items: RecordView[]
  version: number
}
export interface RecordView {
  alerts?: RecordAlert[]
  canUndo?: boolean
  changes?: string[]
  created: string
  current: Record
  earlier?: Record
  file?: ChatFile
  id: string
  needsCorrection?: boolean
  origin: string
  original?: string
  pages: number[]
  payment?: Payment
  priorId?: string
  question?: string
  reading: Record
  rev: number
  sourceId: string
  stale?: boolean
  status: string
  topicId: string
}
export interface RecordAlert {
  cutoff: string
  due?: string
  kind: string
  scheduleId: string
  status: string
}
export interface Record {
  commitment?: string
  correction?: boolean
  currency?: string
  deadlines?: Deadline[]
  end?: string
  expense?: string
  facts?: RecordFact[]
  kind: string
  milestone?: string
  paid?: string
  previous?: string
  priceSource?: string
  question?: string
  quotes: string[]
  reference?: string
  refunded?: string
  start?: string
  state: string
  task?: string
  title: string
  total?: string
}
export interface Deadline {
  kind: string
  lead?: string
  when: string
}
export interface RecordFact {
  label: string
  value: string
}
export interface Payment {
  outstanding: string
  paid: string
  recordId: string
  refunded: string
  total?: string
}
export interface ReplyChange {
  call?: CallInfo
  canRetry?: boolean
  id: string
  movedAt?: string
  retrying?: boolean
  rev: number
  seq: number
  state: string
  steeredInto?: string
}
export interface ReviewPart {
  retryable?: boolean
  editable: boolean
  finding?: string
  id: string
  name: string
  prioritized?: boolean
  rev: number
  sources?: string[]
  state: string
}
export interface DayPlan {
  capacity?: {
    free: number
    known: boolean
    needed: number
    blocks: {
      id: string
      topicId: string
      basis: string
      title: string
      rev: number
      minutes: number
      start?: string
      deadline?: string
    }[]
  }
  suggestions?: Opportunity[]
  hiddenSuggestion?: Opportunity
  focus?: {
    title: string
    reason: string
    window?: string
    taskId?: Identifier
  }
  brief?: DayBrief
  day: string
  ends: string
  items: DayItem[]
  zone: string
}
export interface Opportunity {
  alternatives?: string[]
  detail: string
  evidence: string
  id: string
  impact?: Impact
  kind: string
  observed?: string
  reason?: string
  relatedTopic?: string
  rev: number
  source: string
  title: string
  topicId: string
}
export interface Impact {
  blocked?: boolean
  breakEven?: string
  currencies?: BalanceChange[]
  direction: string
  endDays?: number
  lines?: LineChange[]
  startDays?: number
  warnings?: string[]
  worthChecking?: boolean
}
export interface BalanceChange {
  after: string
  before: string
  currency: string
  delta: string
  remaining?: string
}
export interface LineChange {
  currency: string
  delta: string
  title: string
}
export interface DayBrief {
  changes: string[]
  finished: string[]
  period: string
  refresh: string
  upcoming: string[]
}
export interface DayItem {
  /**
   * Known groups are needs, first, pip and later. Keep unknown groups readable.
   */
  group: string
  /**
   * Opaque item ID. Key with kind. Synthetic calendar IDs are not UUIDs.
   */
  id: string
  kind: string
  /**
   * Only show supported moves in this array. Carry the item revision and plan day.
   */
  moves?: string[]
  project?: string
  rev?: number
  starter?: string
  title: string
  topicId: string
  when?: string
}
export interface Usage {
  agents: AgentUsage[]
  background: UsageRow[]
  daily: UsageRow[]
  days: number
  direct: UsageRow
  end: string
  models: UsageRow[]
  roles: UsageRow[]
  sources: UsageSource[]
  start: string
  total: UsageRow
  zone: string
}
export interface AgentUsage {
  effort: string
  model: string
  promotional: boolean
  tier: string
  totals: UsageRow
}
export interface UsageRow {
  busy: number
  cached: number
  calls: number
  detailed: number
  errors: number
  firstMs?: number
  grouped: number
  medianMs?: number
  name: string
  output: number
  p95Ms?: number
  pending: number
  reported: number
  tokens: number
  uncached: number
}
export interface UsageSource {
  calls: number
  critical: number
  deferred: number
  delivered: number
  dismissed: number
  failed: number
  findings: number
  name: string
  pending: number
  received: number
  silent: number
  tokens: number
  useful: number
}
export interface Workspace {
  work?: WorkItem[]
  notificationAreas?: {
    id: string
    source: string
    label: string
    area: string
  }[]
  attention?: Attention
  choices?: ProjectChoice[]
  assignments?: {
    id: string
    title: string
    source: string
    due?: string
  }[]
  commitments?: Commitment[]
  connections?: Connection[]
  deliveryRules?: DeliveryRule[]
  documents?: Document[]
  files?: ChatFile[]
  hiddenTips: string[]
  highlights?: Highlight[]
  identity?: Identity
  initiative: string
  investigations?: Investigation[]
  workflows?: {
    id: string
    topicId: string
    state: string
    rev: number
    current: number
    steps: {
      taskId?: Identifier
      taskRev?: number
      account: string
      revision: string
      tool: string
      label: string
      detail: string
    }[]
  }[]
  people?: {
    id: string
    name: string
    organization?: string
    identities: string[]
    note?: string
    rev: number
    activity: {
      kind: string
      detail: string
    }[]
  }[]
  knowledge?: {
    id: Identifier
    topicId: Identifier
    src: string
    subject: string
    relation: string
    dst: string
    object: string
    proof: string
    observed: string
    certainty: string
    correction?: string
    hidden?: boolean
    rev: number
  }[]
  matterNodes?: MatterNode[]
  reports?: Report[]
  routineIdeas?: RoutineIdea[]
  links?: Link[]
  monitors?: WebMonitor[]
  notifications?: NotificationRule[]
  opportunities?: Opportunity[]
  paused: boolean
  personalSkills?: PersonalSkill[]
  planSources?: SignalSource[]
  projectDecisions?: ProjectDecision[]
  records?: RecordCount[]
  researchRatings?: ResearchRating[]
  reviews?: ProjectReview[]
  scenarios?: ProjectScenario[]
  learning?: LearningEvent[]
  scheduleActivity: ScheduleRun[]
  setupTurn?: string
  activeBriefs?: {
    id: string
    topicId: string
    kind: 'morning' | 'preparation' | 'meeting'
  }[]
  briefPlans?: BriefPlan[]
  schedules: Schedule[]
  shortlists?: Shortlist[]
  /**
   * Empty when supported with nothing snoozed. Hide these controls when the field is absent.
   */
  snoozes?: Snooze[]
  tasks: WorkTask[]
  topics: WorkTopic[]
  /**
   * Snapshot watermark. Replace the current workspace only after checking chat identity and revision.
   */
  version: number
  /**
   * Newest state of cards that can change, such as coding threads. Prefer it to the card of a message with the same key.
   */
  widgets?: Widget[]
  /**
   * Newest state of browser jobs of the last day. Prefer it over the job in an older card with the same id.
   */
  browserWork?: BrowserWork[]
  watches?: {
    conditions: string[]
    cooldown: number
    expires: string | null
    hold: number
    id: string
    last: string | null
    messageId: string
    paused: boolean
    rev: number
    routine: Routine
    since?: string
    title: string
    topicId: string
  }[]
}
export interface ProjectChoice {
  canUndo: boolean
  documents: number
  id: string
  label: string
  monitors: number
  rev: number
  subject: string
  tasks: number
  topicId: string
}
export interface Commitment {
  trail?: {
    kind: 'origin' | 'assignment' | 'merged' | 'separate' | 'suggestion' | 'report' | 'possible'
    label: string
    id?: string
    title?: string
    ref?: string
    rev?: number
  }[]
  alsoWatch?: string
  blocker?: string
  cue?: string
  dueAt: string
  evidence?: string
  goal?: string
  id: string
  nextStep?: string
  notice?: string
  origin: string
  rev: number
  source?: string
  state: string
  title: string
  topicId: string
  waitingOn?: string
  checkOnly?: boolean
}
export interface DeliveryRule {
  connector: string
  delivery: string
  id: string
  rev: number
  scope: string
}
export interface Highlight {
  body: string
  date: string
  id: string
  join?: string
  kind: string
  topicId: string
}
export interface Investigation {
  rev?: number
  running?: number
  summary?: MessageAnchor
  finished: number
  messageId: string
  missing: number
  returnAt: string
  state: string
  topicId: string
  total: number
}
export interface MatterNode {
  id: Identifier
  topicId: Identifier
  cluster: Identifier
  kind: 'issue' | 'person'
  ref: string
  label: string
  source: string
  rev: number
  independent: boolean
  linked?: boolean
  priority?: boolean
  promises?: string[]
  related?: string[]
}
export interface Report {
  id: Identifier
  issue?: Identifier
  person?: Identifier
  phase: 'reported' | 'blocked' | 'merged' | 'deployed' | 'verified' | 'reopened' | 'resolved'
  summary: string
  at: string
  duplicate: boolean
}
export interface RoutineIdea {
  id: Identifier
  topicId: Identifier
  detail: string
  cadence: 'daily' | 'weekly'
  rev: number
  examples: {
    at: string
    request: string
  }[]
}
export interface Link {
  id: string
  inactive?: boolean
  kind: string
  reference: string
  rev: number
  source?: string
  title: string
  topicId: string
}
export interface WebMonitor {
  checked?: string
  compare: string
  detail: string
  dueAt?: string
  endsAt: string
  history?: MonitorReading[]
  id: string
  reason?: string
  repeat: boolean
  rev: number
  running: boolean
  status: string
  taskId?: string
  threshold?: string
  title: string
  topicId: string
  unit?: string
  value?: string
}
export interface MonitorReading {
  at: string
  id: string
  matched: boolean
  reason: string
  source?: string
  summary?: string
  value?: string
}
export interface NotificationRule {
  choice: string
  evidence?: string
  id: string
  label: string
  learned?: boolean
  messageId: string
  preference?: boolean
  rating?: string
  ratingRev?: number
  related?: string
  revision?: number
  source?: string
  suggestion?: string
  why?: string
}
export interface SignalSource {
  id: string
  kind: string
  main?: boolean
  title: string
  topicId?: string
  version: string
}
export interface ProjectDecision {
  reason?: string
  effects?: string[]
  earlier?: DecisionVersion[]
  affected: number
  date: string
  detail: string
  id: string
  label: string
  messageId: string
  topicId: string
}
export interface DecisionVersion {
  detail: string
  date: string
  reason?: string
  effects?: string[]
}
export interface RecordCount {
  topicId: string
  total: number
  waiting: number
}
export interface ResearchRating {
  brief: boolean
  detail: string
  id: string
  messageId: string
  rating: string
  rev: number
  topicId: string
}
export interface ProjectReview {
  checked: string
  dismissed: boolean
  findings: ReviewItem[]
  next: string
  preparation?: string
  preparedTask?: string
  rev: number
  revisit?: string
  stale: boolean
  topicId: string
}
export interface ReviewItem {
  due?: string
  id: string
  kind: string
  relatedTopic?: string
  text: string
}
export interface ProjectScenario {
  changed: boolean
  id: string
  impact: Impact
  messageId?: string
  plan: AlternativePlan
  quote?: PriceQuote
  rev: number
  topicId: string
}
export interface AlternativePlan {
  costs?: Cost[]
  drops?: string[]
  end?: string
  missing?: QuoteRequest
  note?: string
  start?: string
  title: string
}
export interface Cost {
  amount: string
  currency: string
  quantity: number
  scope: string
  stage: string
  title: string
}
export interface QuoteRequest {
  brief: string
  currency: string
  quantity: number
  scope: string
  title: string
}
export interface PriceQuote {
  checked?: string
  rate?: string
  scheduleId: string
  source?: string
  status: string
  summary?: string
}
export interface LearningEvent {
  id: string
  at: string
  kind: string
  noteId?: string
  skillId?: string
  explanation?: string
}
export interface ScheduleRun {
  failure?: string
  retryRev?: number
  retries?: number
  completedParts?: number
  totalParts?: number
  cadence: string
  detail: string
  id: string
  kind: string
  outcome: string
  findings?: string
  documentId?: string
  scheduleId: string
  scheduledFor: string
  startedAt: string
  topicId: string
  searchQueries?: string[]
  sourceLinks?: string[]
  visitedSites?: string[]
}
export interface Schedule {
  cadence: string
  checksLeft: number
  detail: string
  dueAt?: string
  expiresAt?: string
  finishedParts?: number
  id: string
  kind: string
  managed?: boolean
  parts?: string[]
  recordId?: string
  rev: number
  running: boolean
  stopWhen?: string
  topicId: string
  searchQueries?: string[]
  sourceLinks?: string[]
  visitedSites?: string[]
  zone: string
}
export interface Shortlist {
  basis: string
  category: string
  changed?: boolean
  id: string
  messageId: string
  options: Choice[]
  rev: number
  title: string
  topicId: string
}
export interface Choice {
  current: boolean
  feedbackRev: number
  fit?: string
  history?: PricePoint[]
  id: string
  impact?: Impact
  observed: string
  outcome?: string
  reason?: string
  report: Option
  state: string
}
export interface PricePoint {
  availability: string
  currency: string
  end?: string
  observed: string
  price: string
  source?: string
  start?: string
}
export interface Option {
  availability: string
  currency?: string
  end?: string
  name: string
  price?: string
  quote?: string
  source?: string
  start?: string
  tradeoff: string
}
export interface Snooze {
  kind: string
  target: Identifier
  until: string
}
export interface WorkTask {
  id: string
  main?: boolean
  originMessage?: string
  plan?: TaskPlan
  result?: string
  rev: number
  state: string
  status: string
  title: string
  topicId: string
  turnId?: string
}
export interface TaskPlan {
  after?: string[]
  deadline?: string
  dependencies?: {
    id: string
    kind: string
    rev: number
    state: string
    title: string
    topicId: string
  }[]
  detail?: string
  mode: string
  ready: boolean
  scheduleId?: string
  signal?: PlanSignal
  status: string
}
export interface PlanSignal {
  id: string
  kind: string
  matched: boolean
  title: string
  unavailable: boolean
}
export interface WorkTopic {
  managedPaused?: boolean
  managedGoal?: string
  milestonesPlanned?: boolean
  context?: {
    area?: string
    responsibility?: string
    state: string
  }
  archived: boolean
  blocker?: string
  budget?: Budget
  completedCount?: number
  goal?: string
  id: string
  lastReply?: number
  limits?: ProjectLimits
  memoryVersion?: number
  nextStep?: string
  pinned: boolean
  referenceMatches?: string[]
  rev: number
  scenarioMatches?: string[]
  status: string
  taskCount?: number
  title: string
}
export interface Budget {
  end?: string
  items: Expense[]
  people: number
  rev: number
  start?: string
  totals?: CostTotal[]
}
export interface Expense {
  amount: string
  boardId?: string
  chargedFor?: number
  currency: string
  id: string
  optionId?: string
  payment?: Payment
  quantity: number
  scope: string
  stage: string
  title: string
  total?: string
}
export interface CostTotal {
  actual: string
  ceiling?: string
  committed: string
  currency: string
  estimated: string
  forecast: string
  perPerson: string
  remaining?: string
  selected: string
}
export interface ProjectLimits {
  airlines?: string
  basis?: string
  budget?: string
  currency?: string
  end?: string
  lodging?: string
  preferences?: string
  required?: string
  search?: boolean
  start?: string
}
export interface Routine {
  assess?: string
  days?: string
  guards?: string[]
  match?: string
  transition?: string
  unless?: string[]
  window?: string
}
/**
 * Sent instead of workspace when the request named its tag. The snapshot the client has stays, with this version and these connections.
 */
export interface WorkspaceUpdate {
  version: number
  connections: Connection[]
}
/**
 * Everything the owner approves. Without exact, or with a field this client cannot show, turn Approve off.
 */
export interface PromptDetails1 {
  /**
   * Plain text. Hidden direction characters are already written out, such as \u202e.
   */
  fields: {
    label: string
    value: string
  }[]
  effect: string
  /**
   * The one text the owner may change. It is not in fields. Send the new wording as text with approve.
   */
  edit?: {
    label: string
    value: string
  }
  exact: {
    account: string
    tool: string
    /**
     * JSON
     */
    arguments: string
  }
  approve: PromptButton
  decline: PromptButton
}
export interface Prompts1 {
  items: Prompt[]
  /**
   * The gateway did not answer, so approvals are missing. Keep the ones you have, without actions.
   */
  partial?: boolean
}
export interface PromptOutcomes {
  outcomes: {
    id: Identifier
    /**
     * running, done, declined, expired, changed or unknown
     */
    state: string
    result?: string
    /**
     * The new pending approval after again. Without it there is none, and result says why.
     */
    next?: string
  }[]
}
export interface Adjustment {
  brief?: string
  id: string
}
export interface CostUpdate {
  costs?: Cost[]
  people?: number
}
export interface Constraints {
  airlines?: string
  basis?: string
  budget?: string
  currency?: string
  end?: string
  lodging?: string
  preferences?: string
  required?: string
  start?: string
}
export interface Comparison {
  basis: string
  category: string
  options: Option[]
  title: string
}
/**
 * Lets a browser on this server's web address load Apple's map.
 */
export interface MapAccess {
  token: string
  expires: string
}
export interface BrowserMessageReceipt {
  state: 'sent'
}
export interface BrowserFormResult {
  /**
   * sent, unsure, changed, gone or problem. Only problem leaves the form open for another try. Never repeat a request after unsure.
   */
  state: string
  /**
   * What to correct, only for problem.
   */
  message?: string
}
export interface CallReceipt {
  id: string
}
export interface CallPicture {
  id: string
  startMs: number
  reason: string
  /**
   * expected until the upload arrives, stored until it is described, then described or undescribed. Show an unknown state as a picture without a description.
   */
  state: string
  bytes?: number
  description?: string
}
export interface CallPictures {
  pictures: CallPicture[]
  /**
   * Descriptions so far. Each fits one session.thinking.append.
   */
  notes: string[]
}
export interface PictureReceipt {
  id: string
  /**
   * deleted means the server will not store this picture again.
   */
  state: string
}
export interface PictureData {
  id: string
  data: string
}
export interface CallTranscript {
  id: string
  chatId: string
  topicId?: string
  seconds: number
  videoSeconds?: number
  turns: {
    owner: boolean
    startMs: number
    text: string
  }[]
  pictures?: CallPicture[]
}
export interface BrowserRun {
  /**
   * What the job and the owner told each other. It is not part of the conversation.
   */
  messages: {
    author: 'pip' | 'you'
    body: string
    at: string
    /**
     * Set if these words settled a question or a form. It has the form as it stood on the page and never what the owner entered.
     */
    decision?: {
      /**
       * answer, signIn, approve, decline or site, which allowed another site. Show an unknown one as its line.
       */
      kind: string
      line?: string
      question?: string
      site?: string
      button?: string
      details?: {
        label: string
        value: string
      }[]
      summary?: string[]
      /**
       * Nobody knows whether the form was sent.
       */
      unsure?: boolean
    }
  }[]
  id: Identifier
  title: string
  /**
   * queued, running, waiting, done, stopped or failed.
   */
  state: string
  steps: {
    n: number
    /**
     * As in BrowserStep of websocket.schema.json.
     */
    kind: string
    state: 'done' | 'failed'
    label: string
    site: string
    /**
     * The tab of the job, such as t2. Name the site with a step if a job used several.
     */
    tab?: string
    /**
     * What the step acted on, in pixels of its picture.
     */
    box?: {
      x: number
      y: number
      width: number
      height: number
    }
    /**
     * Pictures are deleted after seven days.
     */
    picture: boolean
    at: string
  }[]
}
export interface BrowserPicture {
  n: number
  /**
   * A JPEG. Fields for passwords and codes are covered.
   */
  data: string
}
export interface BrowserStatus {
  enabled: boolean
}
export interface VoiceStatus {
  /**
   * Published provider prices per minute. Video is added to voice while the caller shares it.
   */
  rates?: {
    currency: string
    voice: number
    video: number
  }
  samples?: string[]
  enabled: boolean
  revision?: number
  created?: string
  pending?: boolean
  options?: {
    language?: string
    accent?: string
    pace?: string
    timing?: string
    delivery?: string
    expression?: string
    interruptions?: string
    length?: string
    questions?: string
    greeting?: string
    voice: string
    instructions?: string
  }
  fields?: {
    key: string
    label: string
    choices: string[]
  }[]
  voices?: {
    id: string
    name: string
    group: string
  }[]
}
export interface VoiceClip {
  /**
   * Base64 encoded 24 kHz mono WAV.
   */
  audio: string
}
export interface VoiceAnswer {
  /**
   * The server passes requests on and returns results. The client must not.
   */
  managed?: true
  greeting?: string
  sdp: string
}
export interface Error {
  error: string
}
export interface Preview {
  event: 'chat.preview'
  replyTo: Identifier
  text: ''
  /**
   * Currently starting, model, reading, preparing, writing, retrying or finishing.
   */
  phase?: string
  /**
   * What the running turn looks at. It stays until the turn looks at something else. Currently mail, calendar, contacts, files, home, weather, routes, tasks, messages, work, news, notes, history, web or app. Show an unknown one like app. It never names an account, a query or any content.
   */
  activity?: string
}
export interface Clear {
  event: 'chat.preview.clear'
}
export interface Success {
  id: Identifier
  result: Page
}
export interface Failure {
  id: Identifier
  error: string
}
/**
 * In page pixels of the watched window.
 */
export interface BrowserBox {
  x: number
  y: number
  width: number
  height: number
}
export interface BrowserWindow {
  id: string
  title: string
  /**
   * Empty for a window without a web page.
   */
  url: string
  /**
   * The browser job that opened it.
   */
  run?: string
  /**
   * The assistant never sees a window of the owner unless it was shared.
   */
  owner: 'you' | 'pip'
  /**
   * Who controls it now.
   */
  driver: 'you' | 'pip'
  loading: boolean
  /**
   * Set on the tab where a job works now. A job can have five. Follow it while the owner looks at the job, unless they chose another tab.
   */
  current?: boolean
}
/**
 * One action of the assistant, written by the server from what happened and never by a model.
 */
export interface BrowserStep {
  window: string
  /**
   * A later message with the same number replaces this one.
   */
  n: number
  /**
   * open, read, look, click, type, choose, scroll, back, share, which names a detail about the owner that the site got, form, which prepared a form for the owner, send, which sent it, switch or close, which name the site of a tab, or block, which stopped something, such as a page of another site after a sign-in. Show the label alone for an unknown one.
   */
  kind: string
  state: 'doing' | 'done' | 'failed'
  label: string
  box?: BrowserBox
  /**
   * The tab of the job, such as t2. A name is never used again.
   */
  tab?: string
  at: string
}
export interface ChatHistoryRequest {
  id: Identifier
  method: 'chat.history'
  params: HistoryQuery
}
export interface ChatSendRequest {
  id: Identifier
  method: 'chat.send'
  params: SocketSend
}
export interface WorkChangeRequest {
  id: Identifier
  method: 'work.change'
  params: WorkChange
}
export interface MemoryChangeRequest {
  id: Identifier
  method: 'memory.change'
  params: MemoryChange
}
export interface PlanTodayRequest {
  id: Identifier
  method: 'plan.today'
  params: Empty
}
export interface PromptGetRequest {
  id: Identifier
  method: 'prompt.get'
  params: ById
}
export interface RecordsListRequest {
  id: Identifier
  method: 'records.list'
  params: RecordQuery
}
export interface DocumentGetRequest {
  id: Identifier
  method: 'document.get'
  params: EditionQuery
}
export interface InvestigationGetRequest {
  id: Identifier
  method: 'investigation.get'
  params: ById
}
export interface WorkGetRequest {
  id: Identifier
  method: 'work.get'
  params: ById
}
export interface SourcesListRequest {
  id: Identifier
  method: 'sources.list'
  params: ById
}
export interface TraceGetRequest {
  id: Identifier
  method: 'trace.get'
  params: ById
}
export interface UsageSummaryRequest {
  id: Identifier
  method: 'usage.summary'
  params: UsageQuery
}
export interface AppsListRequest {
  id: Identifier
  method: 'apps.list'
  params: Empty
}
export interface ActivityListRequest {
  id: Identifier
  method: 'activity.list'
  params: Empty
}
export interface LabReviewRequest {
  id: Identifier
  method: 'lab.review'
  params: LabQuery
}
export interface FilePutRequest {
  id: Identifier
  method: 'file.put'
  params: PartUpload
}
export interface FileGetRequest {
  id: Identifier
  method: 'file.get'
  params: PartDownload
}
export interface PushRegisterRequest {
  id: Identifier
  method: 'push.register'
  params: PushRegistration
}
