import { tools } from '../settings/services'
import { companion } from '../ui/bird'
import { chatBubble } from '../ui/chat'
import { editor, notice } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty } from '../ui/format'
import { icon } from '../ui/icons'
import { journeysCard, placesCard, routeCard, weatherCard } from './cards'
import { browserCard, picturesCard, resultsCard } from './found'
import { face, showChips } from './chips'
import { codeCard } from './code'
import { composer } from './composer'
import { documentView } from './documents'
import { fileRow, imageChip, pictures } from './files'
import { content, scroller } from './layout'
import { notes } from './memory'
import { act, div, item, show, words } from './parts'
import { birdState, showActivity } from './presence'
import { ask, requestView } from './requests'
import { scheduleView } from './schedules'
import { loaded, ordered, spoken } from './spoken'
import { drafts, store, unsavedCalls, voiceRetries } from './store'
import { draw, historyPage, work } from './sync'
import { briefAction } from './today'
import { threadCard, watchQuestions } from './threads'
import { draft, goto, topicName } from './topics'
import { messageMenu, messageTrace } from './trace'
import { callEntry, transcript, unsavedEntry } from './transcript'
import { saveCall, sendVoice } from './voice'
import { cards, workItem, workView } from './work'

/** The topics and scheduled work that came out of a message. Work that has a card is not listed again. */
function outcomes(m, placed) {
  const found = list(m.topicLinks).map((id) => ({ label: topicName(id), note: 'Topic', open: () => goto(id) }))
  for (const s of list(m.scheduleLinks)) {
    if (placed.some((w) => w.id === s.id)) continue
    const active = !s.delivery && store.ws.schedules.find(job => job.id === s.id)
    const run = active ? { ...active, outcome: active.running ? 'running' : 'scheduled' } :
      store.ws.scheduleActivity?.find((r) => r.scheduleId === s.id && (!s.delivery || r.scheduledFor === s.when))
    if (s.kind === 'followup' && (run?.outcome || s.outcome) === 'delivered' && s.delivery) continue
    found.push({ label: pretty(s.kind), note: pretty(run?.outcome || s.outcome), open: () => scheduleView(run || s), kind: true })
  }
  return found
}
const unique = (rows) => [...new Map(rows.map((v) => [v.id ?? v, v])).values()]
/** A call shows what it led to and what still runs. Its questions and answers are in the transcript. */
function callResults(box, messages, place) {
  const all = (key) => unique(messages.flatMap((m) => list(m[key])))
  const made = div(''), placed = messages.flatMap((m) => place(made, m))
  for (const { label, note, open } of [
    ...all('documents').map((d) => ({ label: d.title, note: 'Document', open: () => documentView(d) })),
    ...outcomes({ topicLinks: all('topicLinks'), scheduleLinks: all('scheduleLinks') }, placed),
  ]) {
    const row = act('', open, 'call-row')
    row.append(el('strong', '', label), el('small', '', note), el('span', '', '›'))
    box.append(row)
  }
  box.append(...made.children)
  for (const m of messages) {
    if (!['running', 'queued'].includes(m.state)) continue
    const row = div('call-working')
    row.append(el('span', '', 'Working on “' + m.body + '”'), act('Stop', () => work('stop_reply', { target: m.id, rev: m.rev })))
    box.append(row)
  }
}
export function message(m, receipt, place = () => [], spokenHere = []) {
  const mine = m.author === 'owner'
  const { box, bubble } = chatBubble(el, mine)
  box.id = 'message-' + m.id
  if (m.call) {
    box.classList.remove('mine')
    const group = div('call-group')
    group.append(callEntry(m))
    callResults(group, spokenHere, place)
    box.append(group)
    return box
  }
  if (m.quote)
    bubble.append(act(m.quote.text || 'Earlier message', () => scrollMessage(m.quote.id), 'quote'))
  if (m.brief) {
    bubble.append(el('strong', '', m.brief.title))
    for (const group of m.brief.sections) {
      bubble.append(el('h3', '', group.title))
      for (const v of group.items) {
        const task = store.ws.tasks.find((x) => x.id === v.id),
          request = store.ws.requests.find((x) => x.id === v.id)
        const promise = list(store.ws.commitments).find(c => c.id === v.id)
        if (promise || task || request || v.topicId)
          bubble.append(
            act(
              v.text,
              () => (workItem(v.id) ? workView(v.id) : request ? requestView(request) : goto(v.topicId || (task ?? promise).topicId)),
              'inline-link',
            ),
          )
        else bubble.append(words(div(''), v.text))
        briefAction(bubble, m.brief, v, task, promise)
      }
    }
  } else if (!m.requests?.some((r) => r.presentation?.prompt === m.body)) {
    words(bubble, m.body)
    const sent = mine && m.file?.kind === 'image' ? [m.file, ...list(m.moreImages)] : []
    showChips(bubble, sent.length, (number) => imageChip(sent, number))
  }
  if (bubble.childNodes.length) box.append(bubble)
  if (m.file && m.moreImages?.length) pictures(box, [m.file, ...m.moreImages])
  else if (m.file) fileRow(box, m.file)
  for (const d of list(m.documents)) item(box, d.title, 'Open document', () => documentView(d))
  const placed = place(box, m)
  for (const r of list(m.requests)) if (!placed.some((w) => w.id === r.id || w.requestId === r.id)) box.append(ask(r))
  const code = m.loginCode && codeCard(m.loginCode)
  if (code) box.append(code)
  if (m.panel?.weather) box.append(weatherCard(m.panel.weather))
  else if (m.panel?.route) box.append(routeCard(m.panel.route))
  else if (m.panel?.thread) box.append(threadCard(m.panel.thread))
  else if (m.panel?.journeys) box.append(journeysCard(m.panel.journeys))
  else if (m.panel?.results) box.append(resultsCard(m.panel.title, m.panel.results))
  else if (m.panel?.pictures) box.append(picturesCard(m.panel.title, m.panel.pictures))
  else if (m.panel?.browser) box.append(browserCard(m.panel.title, m.panel.browser))
  else if (m.panel?.kind === 'map') box.append(placesCard(m.panel.title, m.panel.rows))
  else if (m.panel) {
    const table = div('inline-panel')
    table.append(el('strong', '', m.panel.title))
    for (const v of m.panel.rows)
      item(
        table,
        v.label,
        [
          v.detail,
          v.value == null ? '' : v.value + ' ' + (m.panel.unit || ''),
          v.latitude != null ? [v.latitude, v.longitude].join(', ') : '',
        ]
          .filter(Boolean)
          .join(' · '),
      )
    box.append(table)
  }
  for (const { label, note, open, kind } of outcomes(m, placed)) box.append(act((kind ? label + ' · ' + note : label) + ' ›', open, 'inline-link'))
  if (m.memoriesSaved || m.memoriesSuggested)
    box.append(
      act(
        (m.memoriesSaved || m.memoriesSuggested) +
          ((m.memoriesSaved || m.memoriesSuggested) === 1 ? ' memory ' : ' memories ') +
          (m.memoriesSaved ? 'saved' : 'suggested') +
          ' ›',
        () => {
          show('Memories from this reply')
          notes(editor, m.id)
        },
        'inline-link',
      ),
    )
  if (m.hasSources)
    box.append(
      act(
        'Sources ›',
        async () => {
          const { evidence } = await store.api.request('sources.list', { id: m.id }, '/sources/' + m.id)
          show('Sources')
          for (const e of evidence.items) item(editor, e.title, e.kind + ' · ' + e.excerpt)
        },
        'inline-link',
      ),
    )
  const meta = div('msg-meta')
  const time = el(
    'time',
    '',
    new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  )
  if (mine && ['running', 'queued'].includes(m.state))
    meta.append(act('Stop', () => work('stop_reply', { target: m.id, rev: m.rev })))
  if (m.canRetry) meta.append(act('Retry', () => work('retry_reply', { target: m.id, rev: m.rev })))
  messageMenu(box, {
    copy: () => navigator.clipboard.writeText(m.body).catch(() => notice('Couldn’t copy the message.')),
    reply: () => {
      draft().quote = m
      composer()
      $('#compose-text').focus()
    },
    debug: store.debug && !m.call && (() => messageTrace(
      () => store.api.request('trace.get', { id: m.id }, '/trace/' + m.id), icon, store.ws.identity.name,
    )),
  })
  meta.append(time)
  if (receipt) meta.append(el('span', 'delivery-status', receipt))
  box.append(meta)
  return box
}
export function scrollMessage(id) {
  const msg = document.getElementById('message-' + id)
  if (msg) return msg.scrollIntoView({ block: 'center' })
  // It may be kept with the call it was spoken in.
  const rows = loaded(), kept = [...spoken(rows)].find(([, messages]) => messages.some((m) => m.id === id))
  const call = kept && rows.find((m) => m.id === kept[0] && m.call)
  if (call) transcript(call)
  else notice('Load earlier messages to see this reply.')
}
export function timeline() {
  if (store.more)
    content.append(
      act(
        'Earlier messages',
        async () => {
          const token = store.generation,
            height = scroller.scrollHeight
          const old = await historyPage(store.older[0]?.seq || store.page.messages[0]?.seq)
          if (token !== store.generation) return
          store.older = old.messages.concat(store.older)
          store.more = old.more
          draw()
          scroller.scrollTop += scroller.scrollHeight - height
        },
        'earlier',
      ),
    )
  if (!store.older.length && !store.page.messages.length && (store.topic || !store.ws.setupTurn)) {
    const intro = div('chat-empty')
    intro.append(
      companion(store.ws.identity.color, birdState()),
      el('h2', '', 'Chat with ' + store.ws.identity.name),
      el(
        'p',
        '',
        store.topic
          ? 'With its own tasks, files and memory'
          : 'What would you like to work on?',
      ),
    )
    content.append(intro)
  }
  let last = ''
  const seen = new Set()
  const all = loaded(), calls = spoken(all), inCalls = new Set([...calls.values()].flat())
  const rows = ordered(all.filter((m) => !inCalls.has(m)), calls)
  const approvals = list(store.page.approvals).filter(a => a.topicId === (store.topic || store.page.chatId))
  const attached = new Set()
  const showApproval = item => {
    const key = item.state === "pending" && item.originId || item.id
    if (attached.has(key)) return
    attached.add(key)
    if (item.state === 'pending') {
      content.append(tools.reviewRow(item))
    } else {
      const statuses = {running:'In progress', completed:'Completed', denied:'Not approved', changed:'Event changed', unconfirmed:'Check outcome'}
      content.append(div('review-receipt',item.title + ' · ' + (statuses[item.state] || 'No longer available')))
    }
  }
  // The cards of a spoken request are with its call.
  const place = cards(all)
  const lastRead = rows.findLast(
    (m) => m.author === 'owner' && ['completed', 'running'].includes(m.state),
  )
  const lastSent = rows.findLast((m) => m.author === 'owner' && m.state === 'queued')
  for (const m of rows) {
    if (seen.has(m.id)) continue
    seen.add(m.id)
    const date = new Date(m.createdAt).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      weekday: 'short',
    })
    if (last !== date) {
      content.append(div('chat-date', date))
      last = date
    }
    const receipt =
      m.author !== 'owner'
        ? ''
        : m.state === 'failed'
          ? 'Failed'
          : m === lastRead
            ? 'Read'
            : m === lastSent
              ? 'Sent'
              : ''
    content.append(message(m, receipt, place, calls.get(m.id)))
    if (m.author === 'assistant' && m.replyTo) {
      for (const item of approvals) if (item.originId === m.replyTo) showApproval(item)
    }
  }
  for (const item of approvals) if (item.state === 'pending') showApproval(item)
  for (const request of voiceRetries.values()) {
    if (request.chatId !== store.page.chatId || (request.topicId || '') !== store.topic) continue
    const box = div('message mine')
    box.append(words(div('bubble'), request.body), act('Retry voice request', () => sendVoice(request)))
    content.append(box)
  }
  for (const { record, saving } of unsavedCalls.values()) {
    if (record.chatId !== store.page.chatId || (record.topicId || '') !== store.topic || seen.has(record.id)) continue
    const box = div('message'), group = div('call-group')
    group.append(unsavedEntry(record, saving, () => saveCall(record)))
    callResults(group, calls.get(record.id) ?? [], place)
    box.append(group)
    content.append(box)
  }
  const pending = drafts.get(store.topic)
  if (pending?.sending && !seen.has(pending.attempt.id)) {
    const sent = div('message mine')
    const chip = (number) => {
      const box = el('span', 'image-chip')
      box.append(...face(number, pending.files[number - 1].url))
      return box
    }
    sent.append(
      showChips(div('bubble', pending.text || pending.files.map((f) => f.file.name).join(', ')), pending.files.length, chip),
      el('span', 'delivery-status', 'Sending…'),
    )
    content.append(sent)
  }
  showActivity()
  watchQuestions()
}
