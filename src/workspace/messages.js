import { tools } from '../settings/services'
import { companion } from '../ui/bird'
import { chatBubble } from '../ui/chat'
import { editor, notice } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { duration, list, pretty, when } from '../ui/format'
import { icon } from '../ui/icons'
import { composer } from './composer'
import { documentView } from './documents'
import { fileRow } from './files'
import { closeInspector } from './inspector'
import { content, scroller } from './layout'
import { notes } from './memory'
import { act, div, item, show, words } from './parts'
import { birdState, showActivity } from './presence'
import { ask, requestView } from './requests'
import { scheduleView } from './schedules'
import { drafts, store, unsavedCalls, voiceRetries } from './store'
import { draw, historyPage, work } from './sync'
import { commitmentLabel, commitmentView, taskView } from './tasks'
import { briefAction } from './today'
import { draft, goto, topicName } from './topics'
import { messageMenu, messageTrace } from './trace'
import { transcript } from './transcript'
import { saveCall, sendVoice } from './voice'

function message(m, receipt) {
  const mine = m.author === 'owner'
  const { box, bubble } = chatBubble(el, mine)
  box.id = 'message-' + m.id
  if (m.call) {
    const card = $('#call-card').content.firstElementChild.cloneNode(true)
    card.querySelector('.call-entry-meta').textContent = duration(m.call.seconds) + ' · Call ended'
    card.querySelector('.call-entry-recap').textContent = m.call.summary
    card.setAttribute('aria-expanded', String(store.openCall === m.id))
    card.onclick = () => store.openCall === m.id ? closeInspector() : transcript(m)
    const stamp = el('time', '', new Date(m.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))
    stamp.dateTime = m.createdAt
    stamp.title = when(m.createdAt)
    box.append(card, stamp)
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
              () => (promise ? commitmentView(promise) : task ? taskView(task) : request ? requestView(request) : goto(v.topicId)),
              'inline-link',
            ),
          )
        else bubble.append(words(div(''), v.text))
        briefAction(bubble, m.brief, v, task, promise)
      }
    }
  } else if (!m.requests?.some((r) => r.presentation?.prompt === m.body)) words(bubble, m.body)
  if (bubble.childNodes.length) box.append(bubble)
  for (const c of list(store.ws.commitments).filter(c => c.origin === m.id || c.notice === m.id))
    box.append(act(c.title + ' · ' + commitmentLabel(c) + ' ›', () => commitmentView(c), 'inline-link'))
  if (m.file) fileRow(box, m.file)
  for (const d of list(m.documents)) item(box, d.title, 'Open document', () => documentView(d))
  for (const r of list(m.requests)) box.append(ask(r))
  if (m.panel) {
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
  for (const id of list(m.topicLinks)) box.append(act(topicName(id) + ' ›', () => goto(id), 'inline-link'))
  for (const s of list(m.scheduleLinks)) {
    const active = !s.delivery && store.ws.schedules.find(job => job.id === s.id)
    const run = active ? { ...active, outcome: active.running ? 'running' : 'scheduled' } :
      store.ws.scheduleActivity?.find((r) => r.scheduleId === s.id && (!s.delivery || r.scheduledFor === s.when))
    if (s.kind === 'followup' && (run?.outcome || s.outcome) === 'delivered' && s.delivery) continue
    box.append(
      act(
        pretty(s.kind) + ' · ' + pretty(run?.outcome || s.outcome) + ' ›',
        () => scheduleView(run || s),
        'inline-link',
      ),
    )
  }
  if (m.memoriesSaved || m.memoriesSuggested)
    box.append(
      act(
        (m.memoriesSaved || m.memoriesSuggested) +
          ' memories ' +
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
  if (msg) msg.scrollIntoView({ block: 'center' })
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
          ? 'This conversation has its own tasks, files and memory.'
          : 'What would you like to work on?',
      ),
    )
    content.append(intro)
  }
  let last = ''
  const seen = new Set()
  const rows = [...store.older, ...store.page.messages]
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
    content.append(message(m, receipt))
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
  for (const record of unsavedCalls.values()) {
    if (record.chatId !== store.page.chatId || (record.topicId || '') !== store.topic || seen.has(record.id)) continue
    const box = div('message mine')
    box.append(div('bubble', duration(record.seconds) + ' · Call ended'), act('Retry saving transcript', () => saveCall(record)))
    content.append(box)
  }
  const pending = drafts.get(store.topic)
  if (pending?.sending && !seen.has(pending.attempt.id)) {
    const sent = div('message mine')
    sent.append(
      div('bubble', pending.text || pending.file?.name),
      el('span', 'delivery-status', 'Sending…'),
    )
    content.append(sent)
  }
  showActivity()
}
