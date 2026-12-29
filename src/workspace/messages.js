import { companion } from '../ui/bird'
import { chatBubble } from '../ui/chat'
import { editor, notice } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty } from '../ui/format'
import { icon } from '../ui/icons'
import { jobCards, placeJobs } from './jobs'
import { face, showChips } from './chips'
import { codeCard } from './code'
import { composer } from './composer'
import { documentView } from './documents'
import { fileRow, imageChip, pictures } from './files'
import { content, scroller } from './layout'
import { notes } from './memory'
import { act, div, item, prose, show, words } from './parts'
import { birdState, showActivity } from './presence'
import { asked, find, openPrompt, promptRow, promptView, rows as promptRows } from './prompts'
import { scheduleView } from './schedules'
import { researchOf, resultLine, resultOf, sessionEntry } from './session'
import { loaded, ordered, spoken } from './spoken'
import { drafts, store, unsavedCalls, voiceRetries } from './store'
import { draw, historyPage, work } from './sync'
import { briefAction } from './today'
import { watchQuestions } from './threads'
import { draft, goto, topicName } from './topics'
import { messageMenu, messageTrace } from './trace'
import { callEntry, transcript, unsavedEntry } from './transcript'
import { saveCall, sendVoice } from './voice'
import { widgetCard } from './widgets'
import { cards, workItem, workView } from './work'

/** The topics and scheduled work that came out of a message. Work that has a card is not listed again. */
function outcomes(m, placed) {
  const found = list(m.topicLinks).map((id) => ({ label: topicName(id), note: 'Topic', open: () => goto(id) }))
  for (const s of list(m.scheduleLinks)) {
    // Delivered research is its own entry.
    if (placed.some((w) => w.id === s.id) || m.author && s === researchOf(m)) continue
    const active = !s.delivery && store.ws.schedules.find(job => job.id === s.id)
    const run = active ? { ...active, outcome: active.running ? 'running' : 'scheduled' } :
      store.ws.scheduleActivity?.find((r) => r.scheduleId === s.id && (!s.delivery || r.scheduledFor === s.when))
    if (s.kind === 'followup' && (run?.outcome || s.outcome) === 'delivered' && s.delivery) continue
    found.push({ label: pretty(s.kind), note: pretty(run?.outcome || s.outcome), open: () => scheduleView(run || s), kind: true })
  }
  return found
}
const unique = (rows) => [...new Map(rows.map((v) => [v.id ?? v, v])).values()]
let places = new Map()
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
export function message(m, receipt, place = () => [], spokenHere = [], about = undefined) {
  const mine = m.author === 'owner'
  const { box, bubble } = chatBubble(el, mine)
  box.id = 'message-' + m.id
  const session = sessionEntry(m)
  if (m.call) {
    // The owner started the call, so it is on their side. What came out of it is Pip's.
    box.append(callEntry(m))
    const group = div('call-group')
    callResults(group, spokenHere, place)
    if (group.childNodes.length) box.append(group)
    return box
  }
  const prompts = asked(m)
  if (about) bubble.append(act(about.body, () => scrollMessage(about.id), 'quote'))
  else if (m.quote)
    bubble.append(act(m.quote.text || 'Earlier message', () => scrollMessage(m.quote.id), 'quote'))
  if (m.brief) {
    bubble.append(el('strong', '', m.brief.title))
    for (const group of m.brief.sections) {
      bubble.append(el('h3', '', group.title))
      for (const v of group.items) {
        const task = store.ws.tasks.find((x) => x.id === v.id),
          prompt = find(v.id)
        const promise = list(store.ws.commitments).find(c => c.id === v.id)
        if (promise || task || prompt || v.topicId)
          bubble.append(
            act(
              v.text,
              () => (workItem(v.id) ? workView(v.id) : prompt ? openPrompt(prompt) : goto(v.topicId || (task ?? promise).topicId)),
              'inline-link',
            ),
          )
        else bubble.append(prose(div(''), v.text))
        briefAction(bubble, m.brief, v, task, promise)
      }
    }
  } else if (session) {
    box.append(session)
  } else if (!prompts.some((p) => p.title === m.body)) {
    // What the owner wrote stays as they typed it.
    if (mine) words(bubble, m.body)
    else prose(bubble, m.body)
    const sent = mine && m.file?.kind === 'image' ? [m.file, ...list(m.moreImages)] : []
    showChips(bubble, sent.length, (number) => imageChip(sent, number))
  }
  if (bubble.childNodes.length) box.append(bubble)
  if (m.file && m.moreImages?.length) pictures(box, [m.file, ...m.moreImages])
  else if (m.file) fileRow(box, m.file)
  for (const d of list(m.documents)) item(box, d.title, 'Open document', () => documentView(d))
  const placed = place(box, m)
  for (const p of prompts) box.append(promptView(p))
  const code = m.loginCode && codeCard(m.loginCode)
  if (code) box.append(code)
  if (m.widget) box.append(widgetCard(m.widget))
  if (m.jobs) box.append(...jobCards(m, places))
  const result = resultOf(m)
  if (result) box.append(resultLine(result, m))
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
  // A long reply is stopped on its own page.
  if (mine && ['running', 'queued'].includes(m.state) && !(m.movedAt && workItem(m.id)))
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
    )
    content.append(intro)
  }
  let last = ''
  const seen = new Set()
  const all = loaded(), calls = spoken(all), inCalls = new Set([...calls.values()].flat())
  const rows = ordered(all.filter((m) => !inCalls.has(m)), calls)
  // With the reply to the message that led to it, or at the end until there is one.
  const approvals = promptRows(store.prompts.filter((p) => p.topicId === (store.topic || store.page.chatId)))
  const attached = new Set()
  const showApproval = (group) => {
    if (attached.has(group)) return
    attached.add(group)
    content.append(promptRow(group))
  }
  // The cards of a spoken request are with its call.
  const place = cards(all)
  places = placeJobs(all)
  const lastRead = rows.findLast(
    (m) => m.author === 'owner' && ['completed', 'running'].includes(m.state),
  )
  const lastSent = rows.findLast((m) => m.author === 'owner' && m.state === 'queued')
  let above
  for (const m of rows) {
    if (seen.has(m.id)) continue
    seen.add(m.id)
    // A long reply can come after other messages. Then it says what it answers.
    const asked = m.author === 'assistant' && m.replyTo && above?.id !== m.replyTo ? all.find((v) => v.id === m.replyTo) : undefined
    above = m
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
    content.append(message(m, receipt, place, calls.get(m.id), asked?.movedAt ? asked : undefined))
    // Pip's work stands on Pip's side, below the question.
    const going = content.lastElementChild.querySelector('.card.is-reply')
    if (going) {
      const row = div('message going-on')
      // Right below the question its words would only repeat it.
      going.classList.toggle('is-below', m === rows.at(-1) && !drafts.get(store.topic)?.sending)
      row.append(going)
      content.append(row)
    }
    if (m.author === 'assistant' && m.replyTo) {
      for (const group of approvals) if (group[0].groupId === m.replyTo) showApproval(group)
    }
  }
  // While a long reply runs, its card asks, if its question is loaded.
  for (const group of approvals) if (!content.querySelector(`.card.is-reply[data-job="${group[0].groupId}"]`)) showApproval(group)
  for (const request of voiceRetries.values()) {
    if (request.chatId !== store.page.chatId || (request.topicId || '') !== store.topic) continue
    const box = div('message mine')
    box.append(words(div('bubble'), request.body), act('Retry voice request', () => sendVoice(request)))
    content.append(box)
  }
  for (const { record, saving } of unsavedCalls.values()) {
    if (record.chatId !== store.page.chatId || (record.topicId || '') !== store.topic || seen.has(record.id)) continue
    const box = div('message mine'), group = div('call-group')
    box.append(unsavedEntry(record, saving, () => saveCall(record)))
    callResults(group, calls.get(record.id) ?? [], place)
    if (group.childNodes.length) box.append(group)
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
