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
/** Deals as a table with six columns, the way a model writes it. */
export const dealsTable = [
  '|Product and direct link | Deal (CHF) | Comparison (CHF) | Discount | Stock left | Time left |',
  '|---|---:|---:|---:|---:|---|',
  '|[Furber Festa raclette table grill, 2 people](https://deals.example/festa-2) | 24.90 | 39 | 36% | 89% | 4h 54m |',
  '|[Furber Festa, 4 people](https://deals.example/festa-4) | 35.90 | 49 | 27% | 88% | 4h 54m |',
  '|[LG OLED evo C6 4K smart TV, 55"](https://deals.example/c6-55) | 999 | 1,999 | 50% | 51% | 4h 54m |',
  '|[Dyson V16 Piston Animal 900 W cordless vacuum](https://deals.example/v16) | 529 | 850 | 38% | 82% | 1 day |',
  '|[Veuve Clicquot Brut Yellow Label champagne, 0.75 l](https://deals.example/brut) (18+) | 41.90 | 53.90 | 22% | 42% | 2 days |',
  '|**OSRAM** `DV-2` wifi radiator thermostat, single | 34.90 | 49.90 | 30% | 73% | 4h 54m |',
].join('\n')
const deals = 'DayDeal showed seven active deals on Monday, 28 December 2026. All seven had stock remaining.\n\n' + dealsTable + '\n\nPrices include VAT.'
export const dealsReply = { ...history, messages: [history.messages[0]!, { ...history.messages[1]!, body: deals, documents: undefined }] }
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
  rev: 'h1', devices: { 'light.desk': 'control', 'sensor.old_meter': 'read' }, access: {}, unattended: [], admin: false,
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
// Drawn for these tests. The server sends its own copy of a picture in parts, like any other file.
export const drawings: Record<string, string> = {
  [id(100)]: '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',
  [id(101)]: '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',
}
const drawing = (n: number, name: string, size: number, digest: string) => ({ id: id(n), topicId: chatId, name, kind: 'image', size, digest, rev: 1, thumbnailSize: size })
export const television = drawing(100, 'television.jpg', 7224, '2c63c5cde83b57affd4dc36a15b49476e531ccf122575d135168cbf2bd239e20')
export const bookingPage = drawing(101, 'page.jpg', 10017, 'e50d1fb9b1e8b003051327205475786b331edbb18b8240e46fbfe45dfed19509')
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
/** Images the owner sent before. */
export const savedWidget = {
  key: 'pictures:Rail trip', symbol: 'image', title: 'Images from Rail trip', summary: '2 images from Rail trip',
  blocks: [{ type: 'pictures', items: [{ file: television, caption: 'Sent 3 May 2031, 10:00' }, { file: bookingPage, caption: 'Sent 2 May 2031, 18:30' }] }],
  text: ['Image 1: Sent 3 May 2031, 10:00', 'Image 2: Sent 2 May 2031, 18:30'],
}
export const picturesReply = reply(savedWidget, 'Here they are.')
checked.push(['HistoryPage', picturesReply])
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
export const browserWork = (state: string, step: string) => ({ id: id(110), title: 'Reserve a table at Trattoria Lago', state, step, link: 'https://lago.example/reserve', shot: 2, updated: checkedAt })
export const browserReply = {
  ...history, messages: [history.messages[0]!, { ...history.messages[1]!, body: 'The table is free.', documents: undefined, jobs: [browserWork('waiting', 'Friday at 19:00 for two is free. Check the details before I reserve it.')] }],
}
export const browserRun = {
  id: id(110), title: 'Reserve a table at Trattoria Lago', state: 'done',
  messages: [{ author: 'pip', body: 'Inside or on the terrace?', at: '2031-05-03T08:51:00Z' }, { author: 'you', body: 'On the terrace', at: '2031-05-03T08:51:30Z' }, { author: 'pip', body: 'Trattoria Lago has a table for two on the terrace on Friday at 19:00.\n\n- Cancelling is free until noon.\n- The kitchen closes at 22:00.', at: '2031-05-03T09:10:00Z' }],
  steps: [
    { n: 1, kind: 'open', state: 'done', label: 'lago.example', site: 'lago.example', picture: true, at: checkedAt },
    { n: 2, kind: 'click', state: 'done', label: '19:00', site: 'lago.example', box: { x: 57, y: 99, width: 38, height: 20 }, picture: true, at: checkedAt },
    { n: 3, kind: 'share', state: 'done', label: '2 people with lago.example', site: 'lago.example', picture: false, at: checkedAt },
  ],
}
export const reservation = {
  id: id(112), site: 'lago.example', secure: true, button: 'Reserve now', signIn: false,
  fields: [{ id: 'f1', label: 'First and last name', kind: 'text', required: true, autocomplete: 'name' }, { id: 'f2', label: 'Phone', kind: 'tel', required: true }, { id: 'f3', label: 'Occasion', kind: 'choice', required: false, options: ['Birthday', 'Anniversary'] }, { id: 'f4', label: 'I accept the house rules', kind: 'check', required: true }],
  details: [{ label: 'Date', value: '2031-05-09' }, { label: 'Guests', value: '2' }, { label: 'Time', value: '19:00' }], summary: ['Table for 2 on Friday 9 May at 19:00. Free of charge.'],
}
export const signInForm = { id: id(113), site: 'lago.example', secure: false, button: 'Sign in', signIn: true, details: [], fields: [{ id: 'f1', label: 'Email', kind: 'email', required: true }, { id: 'f2', label: 'Password', kind: 'password', required: true }] }
checked.push(['BrowserRun', browserRun], ['BrowserForm', reservation], ['BrowserForm', signInForm])
checked.push(['HistoryPage', browserReply], ['HistoryPage', dealsReply])
