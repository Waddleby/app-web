// Fictional workspace. tests/fixtures.test.ts checks every value against the
// pinned contract, so a schema change cannot leave the browser tests behind.
export const id = (n: number) => `${String(n).padStart(8, '0')}-1111-4111-8111-${String(n).padStart(12, '0')}`
export const now = '2031-05-03T09:00:00Z'
export const chatId = id(1)
export const railTopic = id(2)
export const taskId = id(10)
const hex = (c: string, n = 32) => c.repeat(n)

const identity = { rev: 2, name: 'Pip', color: 'Lake' }
const attention = { quietStart: '22:00', quietEnd: '07:00', loginCodes: 'hide', researchTeam: true,
  rev: 1, hoursSet: true, days: ['mon', 'tue', 'wed', 'thu', 'fri'], start: '09:00', end: '17:00',
  areas: { work: { mode: 'work' }, open_source: { mode: 'personal', digest: 'Evening' } },
  learned: [{ id: id(60), text: 'Prepare client meetings 20 minutes ahead', kind: 'meeting' }],
}
export const question = {
  id: id(5), version: 1, kind: 'question', state: 'pending', topicId: chatId, messageId: id(23), title: 'Which rooms work?',
  question: { mode: 'multiple', options: [{ id: '1', label: 'Garden' }, { id: '2', label: 'Studio' }, { id: '3', label: 'Loft' }] },
}
/** In the list, without the content of the email. */
export const approval = {
  id: id(6), version: 1, kind: 'approval', state: 'pending', topicId: chatId, groupId: id(22), expiresAt: '2031-05-03T10:00:00Z',
  symbol: 'mail', title: 'Send email', line: 'To lake.hotel@example.org', account: 'Gmail · Studio',
}
const cancelled = { ...approval, id: id(7), expiresAt: '2031-05-03T09:50:00Z', symbol: 'calendar', title: 'Delete event', line: 'Paint samples, today 15:00', account: 'Google Calendar · Studio' }
/** What prompt.get adds while a prompt waits. */
export const details: Record<string, object> = {
  [approval.id]: {
    fields: [{ label: 'From', value: 'lea@studio.example' }, { label: 'To', value: 'lake.hotel@example.org' }, { label: 'Subject', value: 'Garden room on Friday' }],
    edit: { label: 'Message', value: 'Is the garden room free on Friday from 14:00? We are six people.' }, effect: 'Sends one message.',
    exact: { account: 'google_0123456789abcdef.gmail', tool: 'send_message', arguments: '{"to":"lake.hotel@example.org","subject":"Garden room on Friday","body":"Is the garden room free on Friday from 14:00? We are six people."}' },
    approve: { label: 'Send' }, decline: { label: 'Don’t send' },
  },
  [cancelled.id]: {
    fields: [{ label: 'Event', value: 'Paint samples' }, { label: 'When', value: 'Sat, 3 May, 15:00 to 15:30' }, { label: 'Guests', value: 'mara@lake.example\nanja@studio.example' }],
    effect: 'Deletes this event and sends a cancellation to both guests.',
    exact: { account: 'google_0123456789abcdef.calendar', tool: 'delete_event', arguments: '{"eventId":"paint-samples","sendUpdates":"all"}' },
    approve: { label: 'Delete event', destructive: true }, decline: { label: 'Keep event' },
  },
}
const document = { id: id(30), topicId: chatId, title: 'Packing list', rev: 2, current: 2, following: false }

const command = (action: string, target: string, rev: number) => ({ action, target, rev })
/** What the server derives from the records below, in its order. */
export const items = {
  question: { id: question.id, kind: 'prompt', topicId: chatId, title: 'Which rooms work?', group: 'needs', phase: 'decide', line: 'Has a question for you', promptId: question.id, messageId: id(23) },
  ready: {
    id: id(12), kind: 'task', topicId: chatId, title: 'Collect the travel receipts', group: 'needs', phase: 'ready', line: '11 ready, 1 missing',
    actions: { done: command('accept_task', id(12), 2), reopen: command('reopen', id(12), 2) },
  },
  running: { id: id(11), kind: 'task', topicId: chatId, title: 'Summarize the lease', group: 'progress', phase: 'working', line: 'Reading page 12 of 20', actions: { stop: command('cancel', id(11), 1) } },
  reply: {
    id: id(40), kind: 'commitment', topicId: chatId, title: 'Studio Nord sends the plans', group: 'progress', phase: 'waiting', line: 'No reply yet', nextAt: '2031-05-06T07:00:00Z', messageId: id(20),
    actions: { stop: command('cancel_commitment', id(40), 1), done: command('complete_commitment', id(40), 1) },
  },
  plants: {
    id: id(50), kind: 'schedule', topicId: chatId, title: 'Water the plants', group: 'progress', phase: 'waiting', line: 'Nothing new last time', nextAt: '2031-05-03T16:00:00Z', repeat: 'daily',
    actions: { stop: command('cancel_schedule', id(50), 1) },
  },
  seats: { id: taskId, kind: 'task', topicId: railTopic, title: 'Compare seat reservations', group: 'todo', phase: 'todo', actions: { start: command('run', taskId, 3), done: command('complete', taskId, 3), stop: command('cancel', taskId, 3) } },
  seed: { id: id(13), kind: 'task', topicId: chatId, title: 'Order bird seed', group: 'closed', phase: 'done', actions: { reopen: command('reopen', id(13), 2) } },
}
export const workspace = {
  version: 52, snoozes: [], initiative: 'Balanced', paused: false, identity, attention,
  topics: [
    { id: railTopic, title: 'Rail trip', status: '', pinned: true, archived: false, rev: 1, taskCount: 1, completedCount: 0 },
    { id: id(3), title: 'Garden studio', status: '', pinned: false, archived: false, rev: 1 },
    { id: id(4), title: 'Old lease', status: '', pinned: false, archived: true, rev: 4 },
  ],
  tasks: [
    { id: taskId, topicId: railTopic, title: 'Compare seat reservations', status: '', state: 'open', rev: 3 },
    { id: id(11), topicId: chatId, title: 'Summarize the lease', status: '', state: 'running', rev: 1 },
    { id: id(12), topicId: chatId, title: 'Collect the travel receipts', status: '11 ready, 1 missing', state: 'done', rev: 2 },
    { id: id(13), topicId: chatId, title: 'Order bird seed', status: '', state: 'done', rev: 2 },
  ],
  work: Object.values(items),
  commitments: [{
    id: id(40), topicId: chatId, origin: id(20), title: 'Studio Nord sends the plans', dueAt: '2031-05-06T07:00:00Z',
    state: 'waiting', rev: 1, waitingOn: 'other',
  }],
  schedules: [{
    id: id(50), topicId: chatId, kind: 'reminder', detail: 'Water the plants', cadence: 'daily', zone: 'Europe/Zurich',
    rev: 1, running: false, checksLeft: 0, dueAt: '2031-05-03T16:00:00Z',
  }],
  documents: [document],
  files: [{
    id: id(31), topicId: chatId, name: 'lease.pdf', kind: 'pdf', size: 20480, digest: hex('a', 64), rev: 1,
  }],
  hiddenTips: [], scheduleActivity: [], connections: [],
}
const memory = {
  book: chatId, version: 5,
  notes: [{
    id: id(70), ref: 'n1', category: 'general', origin: 'owner', revision: 3, observed: '2031-05-01T08:00:00Z',
    body: 'Prefers window seats on long train journeys', after: 0,
  }, {
    id: id(71), ref: 'n2', category: 'communication', origin: 'owner', revision: 2, observed: '2031-05-01T08:00:00Z',
    body: 'Keep replies short', after: 0, profilePage: 'assistant',
  }],
}
const base = { chatId, mode: 'codex', more: false }
const capabilities = {
  contract: '1.5.0', features: ['callRequests', 'sideQuestions'], prompts: { question: 1, approval: 1, elsewhere: 1 },
}
export const history = {
  ...base, memory, workspace, capabilities, prompts: { items: [question, approval] },
  messages: [{
    id: id(20), seq: 40, rev: 1, author: 'owner', state: 'completed', createdAt: '2031-05-03T08:00:00Z',
    body: 'Can you check the trains to Bern on Friday?',
  }, {
    id: id(21), seq: 41, rev: 1, author: 'assistant', replyTo: id(20), createdAt: '2031-05-03T08:01:00Z',
    body: 'The **08:02** leaves platform 7 and arrives at 08:58. Details at https://example.org/trains and `IC 61`.',
    documents: [document],
  }, {
    id: id(22), seq: 42, rev: 1, author: 'owner', state: 'completed', createdAt: '2031-05-03T08:20:00Z', body: 'Great. Find a room too.',
  }, {
    id: id(23), seq: 43, rev: 1, author: 'assistant', replyTo: id(22), createdAt: '2031-05-03T08:21:00Z', body: 'Which rooms work?',
    prompts: [question],
  }],
}
export const topicHistory = {
  ...base, workspace, capabilities, prompts: history.prompts, memory, topicMemory: { book: railTopic, version: 1, notes: [] }, messages: [],
}
export const plan = {
  ...base, messages: [],
  today: {
    day: '2031-05-03', zone: 'Europe/Zurich', ends: '2031-05-03T22:00:00Z',
    items: [{ id: taskId, topicId: railTopic, kind: 'task', group: 'first', title: 'Compare seat reservations', project: 'Rail trip', rev: 3 }],
    suggestions: [{
      id: id(80), topicId: railTopic, kind: 'opening', rev: 1, title: 'Book the early train', detail: 'You have a free half hour at 11:00.',
      evidence: 'Calendar is clear from 11:00 to 11:30.', source: 'Calendar', reason: 'Prepare the booking.',
    }],
  },
}
const step = (at: string, kind: string, line: string) => ({ at, kind, line })
const progress: Record<string, object> = {
  [items.ready.id]: {
    doneWhen: 'Every receipt on the list has a source', detail: 'It isn’t confirmed that this is complete.', unconfirmed: true, documentIds: [document.id],
    result: 'I found **11 receipts** in two mailboxes. The March train ticket is missing.',
    log: [step('2031-05-03T06:58:00Z', 'result', '11 ready, 1 missing'), step('2031-05-02T16:30:00Z', 'started', 'Started')],
  },
  [items.reply.id]: {
    detail: 'Each new message is checked. If nothing arrives by then, you’re asked.',
    log: [step('2031-05-02T14:22:00Z', 'sent', 'Sent it'), step('2031-05-02T14:21:00Z', 'answered', 'You approved it'), step('2031-05-02T14:18:00Z', 'started', 'Drafted the email')],
  },
}
export const workPage = (item: { id: string }) => ({ ...base, messages: [], work: { item, log: [], ...progress[item.id] } })
export const documentPage = {
  ...base, messages: [],
  document: {
    ...document, body: '| Item | Count |\n| --- | --- |\n| Socks | 4 |\n| Shirts | 3 |\n',
    tables: [{ header: ['Item', 'Count'], first: 2, rows: [['Socks', '4'], ['Shirts', '3']] }],
  },
}
const row = {
  name: 'total', calls: 12, busy: 0, reported: 12, detailed: 12, errors: 0, pending: 0, tokens: 42100, uncached: 32000,
  cached: 8000, output: 2100, grouped: 0,
}
const stage = { attempts: 1, reported: 1, tokens: 900, reads: 2 }
const calls = {
  attempts: 12, returned: 12, failed: 0, uncertain: 0, retries: 0, busy: 0, unknownUsage: 0, recovered: 0, screenings: 3,
  notices: 1, pushAttempts: 0, accepted: 1,
}
export const activity = {
  ...base, messages: [],
  activity: {
    day: '2031-05-03', timeZone: 'Europe/Zurich', routing: stage, investigations: stage, findings: 0, sources: [], calls,
    receivedEvents: 4, screenedOut: 3, directEvents: 1, reported: 1, quiet: false, waitingInputs: 0, pendingWakes: 0,
    triageTokens: 300, scheduleRuns: 1, scheduledAI: true, connectorRuns: 4, connectorChecks: true, backgroundRuns: 2,
    updatesUsed: 1, tokens: 42100,
    items: [{ id: id(90), topicId: chatId, kind: 'research', state: 'completed', startedAt: '2031-05-03T07:00:00Z' }],
  },
}
export const usage = {
  ...base, messages: [],
  usage: {
    days: 7, zone: 'Europe/Zurich', start: '2031-04-27', end: '2031-05-03', total: row, direct: row, daily: [], roles: [],
    models: [row], background: [], sources: [], agents: [],
  },
}
const form = (name: string, icon: string, authorization = 'direct') => ({
  version: 1, name, icon, kind: 'connector', description: name + ' for one account', authorization,
  fields: [
    { key: 'name', type: 'text', label: 'Label', required: true },
    { key: 'point', type: 'text', label: 'Location', placeholder: '46.94,7.44', hint: 'Latitude and longitude' },
    { key: 'apiKey', type: 'secret', label: 'Customer key', advanced: true },
    { key: 'areas', type: 'list', label: 'Areas', advanced: true },
    { key: 'alerts', type: 'toggle', label: 'Official warnings', defaultOn: true },
  ],
})
const group = (name: string, icon: string, entries: object[]) => ({
  form: form(name, icon), formRev: hex('b'), rev: 'r1', entries, ready: {}, static: false,
})
export const settings = {
  chatId, timezone: 'Europe/Zurich', identity, attention, version: 5, connections: [],
  notes: [memory.notes[1]],
  morning: { id: id(51), topicId: chatId, title: 'Morning brief', rev: 1, at: '08:00', window: '1h', days: ['mon'], sections: ['today'], nextAt: '2031-05-04T06:00:00Z', morning: true },
  groups: {
    weather: group('Weather', 'weather', [{ id: 'home', name: 'Bern', point: '46.94,7.44', alerts: true }]),
    sbb: group('SBB', 'sbb', []),
  },
}
/** Used only by the sign-in form. Matches the fields the server declares for Discord. */
export const loginSettings = {
  ...settings,
  groups: {
    ...settings.groups,
    discord: {
      ...group('Discord', 'discord', []),
      form: {
        version: 1, name: 'Discord', icon: 'discord', kind: 'connector', authorization: 'login',
        description: 'Follow your Discord notifications. Sign in by scanning a QR code with your phone.',
        warning: 'This connection is unofficial. Discord prohibits automating personal accounts and may suspend or terminate yours. Pip can read messages from the conversations you follow.',
        fields: [
          { key: 'acknowledge', type: 'toggle', required: true, label: 'I understand the risk to my Discord account' },
          { key: 'name', type: 'text', required: true, label: 'Account label', placeholder: 'Work or personal' },
          { key: 'events', type: 'toggle', defaultOn: true, label: 'Follow Discord notifications', hint: 'Pip gets direct and server messages that match your Discord notification settings and skips muted conversations.' },
          { key: 'propose', type: 'toggle', defaultOn: true, label: 'Let Pip propose messages', hint: 'Pip can look up your channels and DMs by name and suggest a message there. It sends one only after you approve it.' },
          { key: 'channels', type: 'list', advanced: true, label: 'Only follow these conversations', placeholder: 'Channel links or DM IDs', hint: 'Separate entries with commas. Leave blank to follow every conversation that would notify you. To include a thread, add its own link.' },
          { key: 'sendTo', type: 'list', advanced: true, label: 'Where Pip can propose messages', placeholder: 'Channel links or DM IDs', hint: 'Separate entries with commas. Leave blank for any channel. If you listed conversations above, choose from those.' },
          { key: 'publish', type: 'toggle', advanced: true, label: 'Let Pip see which conversations you listed', hint: 'Pip can look up their channel IDs, without message history.' },
        ],
      },
    },
  },
}
/** Used only by the links page, so other screens stay as they are. */
export const linkedSettings = {
  ...settings, attention: { ...attention, adaptive: true },
  linked: {
    day: { mode: 'vacation', origin: 'calendar', detail: 'Lake holiday · Studio' },
    accounts: [
      { id: 'studio.calendar', area: 'work', origin: 'owner' }, { id: 'studio.gmail', area: 'work', origin: 'learned' }, { id: 'garden.gmail', area: '', origin: 'none' },
    ],
  },
}
export const linkedHistory = {
  ...history, workspace: {
    ...workspace,
    notificationAreas: [{ id: id(80), source: 'studio', label: 'kim@example.org', area: 'personal' }],
    deliveryRules: [{ id: id(81), connector: 'studio', scope: 'all', delivery: 'sunday', rev: 3 }],
    links: [{ id: id(82), topicId: railTopic, kind: 'person', title: 'Kim', reference: 'kim@example.org', source: 'studio', rev: 2 }],
    matterNodes: [{ id: id(83), topicId: railTopic, cluster: id(84), kind: 'issue', ref: 'RAIL-7', label: '', source: 'linear', rev: 1, independent: false }],
  },
}
const tool = (name: string, mode: string, read = true) => ({ name, description: 'Fictional tool', read, mode, fingerprint: hex('c'), schema: null })
export const gatewaySettings = {
  accounts: [{
    id: 'home.weather', name: 'Bern', service: 'weather', rev: 'g1', automation: true, poll: true,
    tools: [tool('get_forecast', 'allow'), tool('get_warnings', 'ask')],
    pollStatus: { reason: 'catch_up', failures: 2, nextCheck: '2031-05-03T09:15:00Z', lastSuccess: '2031-05-03T08:30:00Z' },
  }],
}
const linkedAccount = (accountId: string, name: string, service: string) => ({ ...gatewaySettings.accounts[0]!, id: accountId, name, service, pollStatus: undefined })
export const linkedAccounts = {
  accounts: [linkedAccount('studio.calendar', 'Studio', 'calendar'), linkedAccount('studio.gmail', 'Studio', 'gmail'), linkedAccount('garden.gmail', 'Garden', 'gmail')],
}
/** A GitHub account whose repositories belong to several areas. */
export const codeSettings = {
  ...linkedSettings, linked: { ...linkedSettings.linked, accounts: [{
    id: 'github_0123456789abcdef', area: 'work', origin: 'owner',
    repositories: [{ name: 'kim/ferry-times', area: 'open_source' }, { name: 'lake-club/*', area: 'personal' }],
  }] },
}
export const codeAccounts = { accounts: [linkedAccount('github_0123456789abcdef', 'Kim', 'github')] }
/** An SBB profile and two mailboxes. Only Studio may be read. */
export const ticketSettings = {
  ...settings, groups: {
    ...settings.groups,
    sbb: {
      ...settings.groups.sbb,
      form: { ...settings.groups.sbb.form, fields: [
        { key: 'name', type: 'text', label: 'Label', required: true }, { key: 'origin', type: 'text', label: 'Preferred departure stop' },
        { key: 'gmail', type: 'text', label: 'Import SBB receipts from Gmail' },
      ] },
      entries: [{ id: 'commute.sbb', name: 'Commute', origin: 'Bern', gmail: 'garden.gmail' }],
    },
  },
}
const mailTools = (mode: string) => [tool('search_threads', mode), tool('get_message', mode)]
export const ticketAccounts = {
  accounts: [
    { ...linkedAccount('studio.gmail', 'Studio', 'gmail'), tools: mailTools('allow') },
    { ...linkedAccount('garden.gmail', 'Garden', 'gmail'), tools: mailTools('ask') },
  ],
}
export const homeAccount = { ...gatewaySettings.accounts[0]!, id: 'homeassistant_0123456789abcdef', name: 'Flat', service: 'homeassistant', poll: false, pollStatus: undefined, fixed: true, devices: 0, tools: [tool('read_device_history', 'allow'), tool('control_device', 'ask', false)] }
export const homeDevices = {
  rev: 'h1', devices: { 'light.desk': 'control', 'sensor.old_meter': 'read' },
  choices: [
    { id: 'light.desk', name: 'Desk lamp', area: 'Study', actions: true },
    { id: 'sensor.study_temperature', name: 'Study temperature', area: 'Study', class: 'temperature' },
    { id: 'binary_sensor.window', name: 'Window', area: 'Study', class: 'window' },
    { id: 'lock.front_door', name: 'Front door', area: 'Hallway', actions: true },
    { id: 'sensor.router_signal', name: 'Router signal', diagnostic: true },
    { id: 'vacuum.rosie', name: 'Rosie', actions: true },
  ],
}
export const codingAccount = { ...gatewaySettings.accounts[0]!, id: 't3code_0123456789abcdef', name: 'Studio Mac', service: 't3code', poll: false, pollStatus: undefined, fixed: true, projects: 0, expires: '2031-06-02T09:00:00Z', tools: [tool('list_threads', 'allow'), tool('read_thread', 'allow')] }
export const codingProjects = {
  rev: 'c1', projects: ['mcp:p1'], expires: '2031-06-02T09:00:00Z',
  choices: [{ id: 'mcp:p2', title: 'club-site' }, { id: 'mcp:p1', title: 'north-app' }, { id: 'mcp:p3', title: 'dotfiles' }],
}
const trip = {
  origin: 'Bern', destination: 'Zürich HB', train: 'IC 61', platform: '7', departure: '2031-05-03T10:02:00Z',
  arrival: '2031-05-03T10:58:00Z', transfers: 0, delayMinutes: 0,
}
export const travelProfiles = {
  profiles: [{ id: 'commute.sbb', name: 'Commute', revision: 'j1', service: 'sbb', poll: true, origin: 'Bern', destination: 'Zürich HB' }],
}
export const travelResult = { ...travelProfiles, result: { source: 'transport.opendata.ch', checked: now, facts: [], trips: [trip] } }
export const skills = {
  personal: [], topics: {}, localUnavailable: false,
  guides: [{ name: 'briefs', description: 'Daily brief', roles: ['pip'], body: 'Prepare a brief.', local: false }],
}
export const devices = [{ id: hex('d'), platform: 'macOS', created: '2031-04-01T08:00:00Z' }]
export const passkeys = [
  { id: hex('a'), name: 'iCloud Keychain', added: '2031-04-01T08:00:00Z' },
  { id: hex('b'), name: 'Passkey' },
]
export const enrollment = { create: false, hatched: true, passkey: '' }
export const session = { session: 'fixture-session' }
export const voice = { enabled: false }

/** The code is beside the message, never in its text. */
export const codeReply = { ...history, messages: [{ ...history.messages[1]!, body: 'Login code from no-reply@example.org. Never share it, even if someone asks.', documents: undefined, loginCode: { code: '482913', expiresAt: '2031-05-03T09:10:00Z' } }] }

// Pairs each fixture with the contract definition it stands in for.
export const checked: [string, unknown][] = [
  ['HistoryPage', history], ['HistoryPage', topicHistory], ['TodayPage', plan], ['DocumentPage', documentPage],
  ['ActivityPage', activity], ['UsagePage', usage], ['SettingsPanel', settings], ['SettingsPanel', linkedSettings], ['SettingsPanel', codeSettings], ['GatewaySettings', codeAccounts], ['SettingsPanel', loginSettings], ['HistoryPage', linkedHistory], ['GatewaySettings', linkedAccounts], ['GatewaySettings', gatewaySettings], ['HomeDevices', homeDevices], ['CodingProjects', codingProjects], ['GatewaySettings', { accounts: [codingAccount] }], ['GatewaySettings', { accounts: [homeAccount] }],
  ...Object.values(items).map((item): [string, unknown] => ['WorkDetailPage', workPage(item)]),
  ['HistoryPage', codeReply], ['TravelPage', travelProfiles], ['TravelPage', travelResult], ['SkillLibrary', skills], ['DeviceList', devices], ['PasskeyList', passkeys],
  ['SettingsEnrollment', enrollment], ['SettingsSession', session], ['VoiceStatus', voice],
]
const reply = (widget: object, body: string) => ({ ...history, messages: [history.messages[0]!, { ...history.messages[1]!, body, documents: undefined, widget }] })
const hourly = ['cloudy', 'rain', 'rain', 'drizzle', 'partly_cloudy', 'clear', 'clear', 'clear', 'clear', 'partly_cloudy', 'cloudy', 'snow']
/** Filled by the server, so the numbers here never pass through a model. */
export const weatherReply = reply({
  key: 'weather_0123456789abcdef/weather:Lucerne', symbol: 'weather', title: 'Weather in Lucerne', summary: '8° in Lucerne', zone: 'Europe/Zurich',
  blocks: [{
    type: 'forecast',
    place: 'Lucerne', latitude: 47.05, longitude: 8.31, zone: 'Europe/Zurich', provider: 'apple',
    now: { at: '2031-05-03T10:30:00+02:00', celsius: 7.6, sky: 'cloudy', rainPercent: 20, windKmh: 18 },
    hours: hourly.map((sky, i) => ({ at: `2031-05-03T${String(10 + i).padStart(2, '0')}:00:00+02:00`, celsius: 7 + Math.round(4 * Math.sin(i / 3)), sky, rainPercent: [20, 80, 70, 30][i] ?? 0, windKmh: 18, night: i > 9 })),
    days: [['rain', 4, 12, 80], ['rain', 6, 11, 90], ['partly_cloudy', 5, 15, 10], ['clear', 7, 19, 0], ['thunderstorm', 9, 18, 60], ['clear', 6, 17, 0], ['snow', -1, 5, 70]]
      .map(([sky, low, high, rainPercent], i) => ({ date: `2031-05-0${3 + i}`, sky, low, high, rainPercent })),
    alerts: [{ title: 'Strong wind', until: '2031-05-03T22:00:00+02:00', link: 'https://weatherkit.apple.com/alertDetails/example' }, { title: 'Copied alert', link: 'https://apple.com.example.org/' }],
  }],
}, 'Take an umbrella until about two.')
const places = { home: { name: 'Home', latitude: 47.05, longitude: 8.3 }, hotel: { name: 'Lake Hotel', latitude: 47.056, longitude: 8.318 } }
export const routeReply = reply({
  key: 'maps_0123456789abcdef/route', symbol: 'route', title: 'Home to Lake Hotel', detail: '1.6 km on foot', summary: '21 min on foot to Lake Hotel', lead: { kind: 'duration', seconds: 1240 },
  blocks: [{ type: 'map', route: {
    mode: 'walking', provider: 'apple', meters: 1640, seconds: 1240, from: places.home, to: places.hotel,
    path: [[47.05, 8.3], [47.0512, 8.3021], [47.0509, 8.3055], [47.0535, 8.3094], [47.0541, 8.3142], [47.056, 8.318]],
  } }],
  links: [{ kind: 'maps', label: 'Open in Maps', from: places.home, to: places.hotel, mode: 'walking' }], source: { name: 'Apple Maps' },
}, 'About 20 minutes along the lake.')

const thread = {
  account: codingAccount.id, environment: 'studio', id: 'mcp:1', title: 'Speed up booking search', project: 'north-app', state: 'question', model: 'Claude Opus 5.6',
  said: 'Added a covering index. The two test runs need a build.', since: '2031-05-03T08:40:00Z', pullRequest: { number: 214, state: 'open', url: 'https://github.com/north/north-app/pull/214' },
}
export const codingPrompt = {
  id: id(777), version: 1, kind: 'elsewhere', state: 'pending', topicId: chatId, messageId: history.messages[1]!.id, symbol: 'terminal', title: thread.title, line: thread.project, thread,
  questions: [{ prompt: 'Which build should the two test runs use?', options: [
    { label: 'Atlas', detail: 'The current release branch. Both runs can start now.' }, { label: 'Birch', detail: 'Has the new index, but needs a fresh build first.' }] }],
}
/** The card is older than the workspace, which knows the thread's newest state. */
const threadWidget = {
  key: thread.account + '/' + thread.id, symbol: 'terminal', title: thread.title, detail: 'north-app · Claude Opus 5.6', summary: thread.title + ': Needs your answer', status: { text: 'Needs your answer', tone: 'attention' },
  blocks: [{ type: 'text', text: thread.said }],
  links: [{ kind: 't3code', label: 'Answer', environment: thread.environment, thread: thread.id }, { kind: 'web', label: 'PR #214 · Open', url: thread.pullRequest.url, own: true }],
}
export const threadReply = {
  ...reply({ ...threadWidget, status: { text: 'Working', tone: 'info', since: '2031-05-03T08:40:00Z' }, blocks: [] }, 'The index is in and there’s a draft PR.'),
  workspace: { ...history.workspace, widgets: [threadWidget] },
}
export const codingItem = {
  id: codingPrompt.id, kind: 'prompt', topicId: chatId, title: thread.title, group: 'needs', phase: 'decide', line: 'Has a question for you in T3 Code',
  promptId: codingPrompt.id, messageId: codingPrompt.messageId,
}
export const questionReply = {
  ...history, messages: [history.messages[0]!, { ...history.messages[1]!, body: '“Speed up booking search” in north-app has a question for you.', documents: undefined, prompts: [codingPrompt] }],
  prompts: { items: [codingPrompt] }, workspace: { ...history.workspace, work: [codingItem] },
}
checked.push(['WorkDetailPage', workPage(codingItem)], ['HistoryPage', threadReply], ['HistoryPage', questionReply])

const at = (time: string) => `2031-05-03T${time}:00+02:00`
export const tripsReply = reply({
  key: 'sbb_0123456789abcdef/trips', symbol: 'train', title: 'Lucerne to Bern', summary: 'Lucerne to Bern', zone: 'Europe/Zurich',
  blocks: [{
    type: 'trips', from: 'Lucerne', to: 'Bern', zone: 'Europe/Zurich', provider: 'transport.opendata.ch',
    trips: [
      { departure: at('10:30'), arrival: at('11:36'), line: 'IR 15', platform: '5', transfers: 0 },
      { departure: at('11:06'), arrival: at('12:12'), expected: at('12:16'), line: 'IC 21 → IC 8', platform: '7', transfers: 1, delayMinutes: 4 },
      { departure: at('11:30'), arrival: at('12:36'), line: 'IR 15', platform: '5', transfers: 0, cancelled: true },
      { departure: at('12:00'), arrival: at('13:00'), line: 'IC 61', platform: '3', transfers: 0 },
    ],
  }],
}, 'The next one has one change and is running a little late.')
const spots = [
  { name: 'Lido', detail: 'Lidostrasse 6a, Lucerne', latitude: 47.0525, longitude: 8.3372 },
  { name: 'Ufschötti', detail: 'Alpenquai, Lucerne', latitude: 47.0421, longitude: 8.3186 },
  { name: 'Seebad', detail: 'Nationalquai, Lucerne', latitude: 47.0545, longitude: 8.3163 },
]
export const placesReply = reply({
  key: 'maps_0123456789abcdef/map', symbol: 'map', title: 'Swimming spots', summary: 'Swimming spots',
  blocks: [{ type: 'map', places: spots.map(({ name, latitude, longitude }) => ({ name, latitude, longitude })) },
    { type: 'list', style: 'numbered', items: spots.map(({ detail, ...to }) => ({ title: to.name, detail, link: { kind: 'maps', to } })) }],
}, 'Three are close by. Ufschötti is free.')

const checkedAt = at('10:59'), own = (url: string) => ({ kind: 'web', url, own: true })
export const agendaWidget = {
  key: 'calendar_0123456789abcdef/today', symbol: 'calendar', title: 'Today', detail: 'Saturday, 3 May', zone: 'Europe/Zurich', summary: '4 events. Next: Site visit at 14:00',
  blocks: [{ type: 'list', style: 'agenda', items: [
    { title: 'Planning', detail: 'Studio 2', start: at('09:30'), end: at('10:15'), link: own('https://calendar.google.com/a') },
    { title: 'Call with Lake Hotel', detail: 'Google Meet', start: at('10:45'), end: at('11:15'), link: own('https://calendar.google.com/b') },
    { title: 'Site visit', detail: 'Pier 1, Lucerne', start: at('14:00'), end: at('15:30'), badge: { text: 'Overlaps', tone: 'warning' } },
    { title: 'Paint samples', detail: 'Studio Nord', start: at('15:00'), end: at('15:30'), badge: { text: 'Overlaps', tone: 'warning' } },
  ] }],
  source: { name: 'Google Calendar', account: 'Studio', checkedAt },
}
const tasksWidget = {
  key: 'tasks_0123456789abcdef/tasks', symbol: 'tasks', title: 'Tasks', detail: '9 open', summary: '9 open tasks, 1 overdue',
  blocks: [{ type: 'list', omitted: 2, items: [
    { title: 'Send the revised quote', detail: 'Studio orders', value: { kind: 'date', date: '2031-05-02' }, badge: { text: 'Overdue', tone: 'warning' } },
    { title: 'Buy tram tickets', detail: 'Lucerne day trip', value: { kind: 'date', date: '2031-05-03' } },
    { title: 'Order hellebores', detail: 'Winter garden', value: { kind: 'date', date: '2031-05-06' } },
    ...['Renew the library card', 'Call the framer', 'Water the ferns', 'Return the drill'].map((title) => ({ title })),
  ] }],
  links: [{ kind: 'web', label: 'Open Tasks', url: 'https://tasks.google.com/', own: true }], source: { name: 'Google Tasks', account: 'Personal', checkedAt },
}
const hoursAgo = (h: number) => new Date(Date.parse(at('11:00')) - h * 3_600_000).toISOString()
const readings = [21.2, 22.4, 23.1, 22.6, 21.4, 20.2, null, null, 17.9, 17.6, 18.8, 20.6, 21.4]
const climateWidget = {
  key: 'homeassistant/sensor.studio', symbol: 'thermometer', title: 'Studio temperature', detail: 'Last 24 hours', zone: 'Europe/Zurich', summary: '21.4 °C now', lead: { kind: 'number', number: 21.4, unit: '°C', digits: 1 },
  blocks: [{ type: 'chart', style: 'line', unit: '°C', digits: 1, points: readings.map((value, i) => ({ at: hoursAgo(24 - 2 * i), ...(value == null ? {} : { value }) })) }],
  source: { name: 'Home Assistant', checkedAt },
}
const doorWidget = {
  key: 'homeassistant/binary_sensor.terrace', symbol: 'door', title: 'Terrace door', detail: 'Opened 2 times today', zone: 'Europe/Zurich', summary: 'Open since 10:35', status: { text: 'Open', tone: 'warning', since: at('10:35') },
  blocks: [{ type: 'chart', style: 'spans', from: at('06:00'), to: at('11:00'), rest: 'Closed', spans: [
    { from: at('07:10'), to: at('07:35'), label: 'Open', tone: 'warning' }, { from: at('10:35'), to: at('11:00'), label: 'Open', tone: 'warning' }] }],
  source: { name: 'Home Assistant', checkedAt },
}
const budgetWidget = {
  key: 'pip/budget:Trip', symbol: 'chart', title: 'Lucerne day trip', summary: 'Lucerne day trip, CHF 612.50', lead: { kind: 'money', amount: '612.50', currency: 'CHF' },
  blocks: [{ type: 'chart', style: 'bars', bars: [['Lunch', '312.50'], ['Ferry', '204'], ['Tram', '54'], ['Coffee', '42']].map(([label, amount]) => ({ label, value: { kind: 'money', amount, currency: 'CHF' } })) }],
}
const newsWidget = {
  key: 'feeds_0123456789abcdef/news', symbol: 'news', title: 'From your feeds', summary: '1 article', zone: 'Europe/Zurich',
  blocks: [{ type: 'list', items: [{ title: 'Swimming area opens two weeks early', detail: 'Stadtnotizen', value: { kind: 'time', at: '2031-05-02T17:20:00+02:00' }, link: { kind: 'web', url: 'https://stadtnotizen.example/swim' } }] }],
  source: { name: 'News feeds', checkedAt },
}
const several = (widgets: object[], body: string) => ({
  ...history, messages: [history.messages[0]!, ...widgets.map((widget, i) => ({ ...history.messages[1]!, id: id(600 + i), seq: history.messages[1]!.seq + i, body: i ? 'And this.' : body, documents: undefined, widget }))],
})
export const agendaReply = several([tasksWidget, agendaWidget], 'Two things overlap this afternoon.')
export const homeReply = several([climateWidget, doorWidget], 'It’s warming up again.')
export const viewsReply = several([newsWidget, budgetWidget], 'About CHF 100 for each of you.')
/** From a server that knows more than this client. */
export const newerReply = reply({
  key: 'x/air', symbol: 'air', title: 'Air quality', summary: 'The index is 31, which is good for being outside.', status: { text: 'Good', tone: 'splendid' }, lead: { kind: 'rating', number: 4 },
  blocks: [{ type: 'gauge', value: 31 }], links: [{ kind: 'web', label: 'Open the station', url: 'https://air.example/' }, { kind: 'command', label: 'Run' }],
}, 'It’s good.')
checked.push(...[tripsReply, placesReply, agendaReply, homeReply, viewsReply].map((v): [string, unknown] => ['HistoryPage', v]))

const answerTo = history.messages[3]!
const which = { ...question, title: 'Which rooms work for you?' }
/** Two actions from one message, and a question with one answer. */
export const promptsReply = {
  ...history, prompts: { items: [which, { ...approval }, cancelled, { ...cancelled, id: id(8), groupId: id(20), title: 'Turn off heating', symbol: 'home', line: 'Studio, until Monday 07:00', account: 'Home Assistant · Flat' },
    { ...question, id: id(9), messageId: id(24), title: 'Which day is better?', question: { mode: 'single', options: [{ id: '1', label: 'Friday' }, { id: '2', label: 'Saturday' }] } }] },
  messages: [...history.messages.slice(0, 3), { ...answerTo, body: which.title, prompts: [which] }, { ...answerTo, id: id(24), seq: 44, body: 'Which day is better?', prompts: undefined }],
  workspace: { ...workspace, work: [] },
}
const { expiresAt: _, ...settled } = approval, { expiresAt: __, ...event } = cancelled
/** What became of six approvals, and a kind that this page does not know. */
export const settledReply = {
  ...history, workspace: { ...workspace, work: [] }, messages: history.messages.slice(0, 3),
  prompts: { items: [
    { ...settled, id: id(101), state: 'running', result: 'Sending…' }, { ...settled, id: id(102), state: 'done', line: 'To mara@lake.example', result: 'Sent at 10:31' },
    { ...settled, id: id(103), state: 'declined', result: 'Not sent' },
    { ...event, id: id(104), state: 'unknown', title: 'Add event', line: 'Ferry to Weggis, Fri 09:10', result: 'It may be in the calendar already. Check before you ask again.', links: [{ kind: 'web', label: 'Open calendar', url: 'https://calendar.google.com/', own: true }] },
    { ...event, id: id(105), state: 'changed', line: 'Paint samples', result: 'The event changed. Ask again to review the new version.' }, { ...settled, id: id(106), state: 'expired', result: 'Expired at 10:20. Nothing was sent.' },
    { id: id(107), version: 2, kind: 'signature', state: 'pending', topicId: chatId, title: 'Sign the rental contract', line: 'Lake Hotel, 4 pages' },
  ] },
}
checked.push(['HistoryPage', promptsReply], ['HistoryPage', settledReply], ...history.prompts.items.map((prompt): [string, unknown] => ['PromptPage', { ...base, messages: [], prompt: { ...prompt, details: details[prompt.id] } }]),
  ['PromptPage', { ...base, messages: [], prompt: { ...cancelled, details: details[cancelled.id] } }])
