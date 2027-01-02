// Fictional workspace. tests/fixtures.test.ts checks every value against the
// pinned contract, so a schema change cannot leave the browser tests behind.
export const id = (n: number) => `${String(n).padStart(8, '0')}-1111-4111-8111-${String(n).padStart(12, '0')}`
export const now = '2031-05-03T09:00:00Z'
export const chatId = id(1)
export const railTopic = id(2)
const taskId = id(10)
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
/** What prompt.get adds while a prompt waits. */
export const details: Record<string, object> = {
  [approval.id]: {
    fields: [{ label: 'From', value: 'lea@studio.example' }, { label: 'To', value: 'lake.hotel@example.org' }, { label: 'Subject', value: 'Garden room on Friday' }],
    edit: { label: 'Message', value: 'Is the garden room free on Friday from 14:00? We are six people.' }, effect: 'Sends one message.',
    exact: { account: 'google_0123456789abcdef.gmail', tool: 'send_message', arguments: '{"to":"lake.hotel@example.org","subject":"Garden room on Friday","body":"Is the garden room free on Friday from 14:00? We are six people."}' },
    approve: { label: 'Send' }, decline: { label: 'Don’t send' },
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
  contract: '1.16.0', features: ['callRequests', 'sideQuestions'], prompts: { question: 1, approval: 1, elsewhere: 1 },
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
const tool = (name: string, mode: string, read = true) => ({ name, description: 'Fictional tool', read, mode, fingerprint: hex('c'), schema: null })
export const gatewaySettings = {
  accounts: [{
    id: 'home.weather', name: 'Bern', service: 'weather', rev: 'g1', automation: true, poll: true,
    tools: [tool('get_forecast', 'allow'), tool('get_warnings', 'ask')],
    pollStatus: { reason: 'catch_up', failures: 2, nextCheck: '2031-05-03T09:15:00Z', lastSuccess: '2031-05-03T08:30:00Z' },
  }],
}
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
const thing = (id: string, name: string, areaId: string, more: object = {}) => ({ id, name, areaId, access: 'control', ...more })
/** A connection that shares everything but two devices. */
export const wholeHome = {
  rev: 'h1', mode: 'all', seen: 9, devices: { 'light.desk': 'control' }, access: {}, unattended: [], admin: false,
  except: [{ kind: 'device', id: 'd-cam', access: 'none' }, { kind: 'entity', id: 'lock.garage', access: 'read' }],
  areas: [{ id: 'bedroom', name: 'Bedroom' }, { id: 'garage', name: 'Garage' }, { id: 'hallway', name: 'Hallway' }, { id: 'study', name: 'Study' }],
  choices: [
    thing('light.desk', 'Desk lamp', 'study', { actions: true }),
    thing('climate.study', 'Radiator', 'study', { device: 'd-radiator', deviceName: 'Radiator', actions: true }),
    thing('sensor.study_battery', 'Radiator battery', 'study', { device: 'd-radiator', deviceName: 'Radiator', diagnostic: true }),
    thing('camera.bedroom', 'Bedroom camera', 'bedroom', { device: 'd-cam', deviceName: 'Bedroom camera', actions: true, access: 'none' }),
    thing('binary_sensor.bedroom_motion', 'Bedroom motion', 'bedroom', { device: 'd-cam', deviceName: 'Bedroom camera', class: 'motion', access: 'none' }),
    thing('light.bed', 'Bed light', 'bedroom', { actions: true }),
    thing('lock.front_door', 'Front door', 'hallway', { device: 'd-lock', deviceName: 'Front door', actions: true }),
    thing('alarm_control_panel.home', 'Home alarm', 'hallway', { actions: true }),
    thing('lock.garage', 'Garage lock', 'garage', { actions: true, access: 'read' }),
    thing('person.robin', 'Robin', ''),
    thing('script.good_night', 'Good night', '', { actions: true }),
  ],
}
export const codingAccount = { ...gatewaySettings.accounts[0]!, id: 't3code_0123456789abcdef', name: 'Studio Mac', service: 't3code', poll: false, pollStatus: undefined, fixed: true, projects: 0, expires: '2031-06-02T09:00:00Z', tools: [tool('list_threads', 'allow'), tool('read_thread', 'allow')] }
export const codingProjects = {
  rev: 'c1', projects: ['mcp:p1'], expires: '2031-06-02T09:00:00Z',
  choices: [{ id: 'mcp:p2', title: 'club-site' }, { id: 'mcp:p1', title: 'north-app' }, { id: 'mcp:p3', title: 'dotfiles' }],
}
export const devices = [{ id: hex('d'), platform: 'macOS', created: '2031-04-01T08:00:00Z' }]
export const enrollment = { create: false, hatched: true, passkey: '', contract: '1.16.0', oldestClient: '1.11.0' }
export const session = { session: 'fixture-session' }
export const voice = { enabled: false }

// Pairs each fixture with the contract definition it stands in for.
export const serverSettings = {
  groups: [
    { id: 'google', section: 'apps', title: 'Google apps', several: true, rev: '', address: 'https://pip.example.org/oauth/google/callback', guide: 'google',
      description: 'In Personal mode, create one app with each Google account.', fields: [{ key: 'client', type: 'file', label: 'Client file', required: true }], entries: [] },
    { id: 'models', section: 'models', title: 'Models for each kind of work', fixed: true, rev: 'm1', fields: [], entries: [
      { id: 'pip', name: 'Main Chat', note: 'Recommended: example-large, low', values: { model: '', effort: '' }, fields: [
        { key: 'model', type: 'select', label: 'Model', options: [{ value: '', label: 'Recommended' }, { value: 'example-small', label: 'example-small' }] }] }] },
    { id: 'calls', section: 'models', title: 'Calls', test: true, rev: 'c1',
      fields: [{ key: 'key', type: 'secret', label: 'API key', required: true }, { key: 'url', type: 'url', label: 'API address', advanced: true }],
      entries: [{ id: 'setup_1', name: 'Calls', values: { url: 'https://voice.example.org/v1' }, kept: ['key'] }] },
    { id: 'screening', section: 'models', title: 'Quick check of updates', rev: 's1', fields: [
      { key: 'provider', type: 'select', label: 'Provider', required: true, options: [{ value: 'openai', label: 'OpenAI Decisions' }, { value: 'compatible', label: 'Another provider' }] },
      { key: 'url', type: 'url', label: 'API address', only: { key: 'provider', value: 'compatible' } }, { key: 'key', type: 'secret', label: 'API key' }],
      entries: [{ id: 'setup_2', name: 'Quick check of updates', values: { provider: 'compatible', url: 'https://models.example.org/v1' }, kept: ['key'] }] },
  ],
}
export const checked: [string, unknown][] = [
  ['ServerSettings', serverSettings],
  ['HistoryPage', history], ['HistoryPage', topicHistory], ['TodayPage', plan], ['DocumentPage', documentPage],
  ['ActivityPage', activity], ['UsagePage', usage], ['SettingsPanel', settings], ['SettingsPanel', loginSettings], ['GatewaySettings', gatewaySettings], ['HomeDevices', homeDevices], ['HomeDevices', wholeHome], ['CodingProjects', codingProjects], ['GatewaySettings', { accounts: [codingAccount] }],
  ...Object.values(items).map((item): [string, unknown] => ['WorkDetailPage', workPage(item)]),
  ['DeviceList', devices],
  ['SettingsEnrollment', enrollment], ['SettingsSession', session], ['VoiceStatus', voice],
]
const reply = (widget: object, body: string) => ({ ...history, messages: [history.messages[0]!, { ...history.messages[1]!, body, documents: undefined, widget }] })
/** Filled by the server, so the numbers here never pass through a model. */
export const weatherReply = reply({
  key: 'weather_0123456789abcdef/weather:Lucerne', symbol: 'weather', title: 'Weather in Lucerne', summary: '8° in Lucerne', zone: 'Europe/Zurich',
  blocks: [{
    type: 'forecast',
    place: 'Lucerne', latitude: 47.05, longitude: 8.31, zone: 'Europe/Zurich', provider: 'apple',
    now: { at: '2031-05-03T10:30:00+02:00', celsius: 7.6, sky: 'cloudy', rainPercent: 20, windKmh: 18 },
    alerts: [{ title: 'Strong wind', until: '2031-05-03T22:00:00+02:00', link: 'https://weatherkit.apple.com/alertDetails/example' }, { title: 'Copied alert', link: 'https://apple.com.example.org/' }],
  }],
}, 'Take an umbrella until about two.')

checked.push(['PromptPage', { ...base, messages: [], prompt: { ...approval, details: details[approval.id] } }], ['PromptPage', { ...base, messages: [], prompt: question }])
export const browserWork = (state: string, step: string) => ({ id: id(110), title: 'Reserve a table at Trattoria Lago', state, step, link: 'https://lago.example/reserve', shot: 2, updated: now })
export const browserReply = {
  ...history, messages: [history.messages[0]!, { ...history.messages[1]!, body: 'The table is free.', documents: undefined, jobs: [browserWork('waiting', 'Friday at 19:00 for two is free. Check the details before I reserve it.')] }],
}
export const reservation = {
  id: id(112), site: 'lago.example', secure: true, button: 'Reserve now', signIn: false,
  fields: [{ id: 'f1', label: 'First and last name', kind: 'text', required: true, autocomplete: 'name' }, { id: 'f2', label: 'Phone', kind: 'tel', required: true }, { id: 'f3', label: 'Occasion', kind: 'choice', required: false, options: ['Birthday', 'Anniversary'] }, { id: 'f4', label: 'I accept the house rules', kind: 'check', required: true }],
  details: [{ label: 'Date', value: '2031-05-09' }, { label: 'Guests', value: '2' }, { label: 'Time', value: '19:00' }], summary: ['Table for 2 on Friday 9 May at 19:00. Free of charge.'],
}
checked.push(['BrowserForm', reservation])
checked.push(['HistoryPage', browserReply], ['HistoryPage', dealsReply])
const labEvent = (n: number, state: string, reason: string, vote: string, more = {}) => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, source: 'github', resource: '', at: `2031-05-02T10:${10 + n}:00Z`, state, reason, pattern: '', examples: 0, vote,
  critical: false, priority: false, marked: false, canMark: state === 'silent', group: 0, elapsedMs: 82_000, instructionBytes: 0, contextBytes: 0, toolBytes: 0, ...more,
})
const missed = labEvent(3, 'silent', 'no_update', 'digest', { marked: true }), told = labEvent(2, 'delivered', 'timely', 'ignore')
/** What the server answers to the example in its TestDecisionLabDatabase. */
export const labPage = { ...base, messages: [], lab: {
  days: 7, since: '2031-04-26T09:00:00Z', observations: 10, replaced: 1, direct: 0, flagged: 1, compared: 7, scored: 6, calls: 0, reported: 0, tokens: 0, screening: 0,
  baseline: { kept: 7, groups: 3, risks: 0, unverified: 0 }, adaptive: { kept: 6, groups: 2, risks: 0, unverified: 1 }, scorer: { kept: 2, groups: 2, risks: 2, unverified: 1 },
  modes: [{ mode: 'shadow', requests: 2, first: '2031-05-02T09:00:00Z', last: '2031-05-02T10:00:00Z' }, { mode: 'filter', requests: 1, first: '2031-05-02T11:00:00Z', last: '2031-05-02T11:00:00Z' }],
  misses: [missed, told], recent: [labEvent(4, 'delivered', 'timely', 'wake'), missed, told, labEvent(1, 'silent', 'no_update', 'ignore')],
  feedback: { helpful: 0, dismissed: 0, usefulSkills: 0, pausedSkills: 0, replies: 0, tokens: 0, reported: 0 }, evaluation: { version: 1, passed: 0, cases: [] },
} }
checked.push(['LabPage', labPage])
