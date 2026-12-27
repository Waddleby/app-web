import type { CallRecord, CallTranscript, Message } from '../api/contract'
import { http } from '../api/wire'
import { el } from '../ui/dom'
import { duration, when } from '../ui/format'
import { icon } from '../ui/icons'
import { message } from './messages'
import { act, div } from './parts'
import { loaded, spoken } from './spoken'
import { closeStage, present } from './stage'
import { store } from './store'
import { topicName } from './topics'

type Call = Message & Required<Pick<Message, 'call'>>
const key = (m: Call) => 'call:' + m.id

/** A finished call in the conversation. It opens its transcript. */
export function callEntry(m: Call) {
  const entry = act('', () => (store.stage?.key === key(m) ? closeStage(true) : transcript(m)), 'call-entry')
  const words = div('call-words'), time = el('time', '', new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
  time.dateTime = m.createdAt
  time.title = when(m.createdAt)
  words.append(time, el('strong', '', duration(m.call.seconds) + ' · Call ended'))
  if (m.call.summary) words.append(el('small', '', m.call.summary))
  entry.append(icon('phone'), words, el('span', '', '›'))
  entry.setAttribute('aria-expanded', String(store.stage?.key === key(m)))
  return entry
}
/** A finished call that the server does not have yet. It stays one card, in the same place. */
export function unsavedEntry(record: CallRecord, saving: boolean, retry: () => unknown) {
  const entry = div('call-entry is-unsaved'), words = div('call-words')
  words.append(el('strong', '', duration(record.seconds) + ' · Call ended'), el('small', '', saving ? 'Saving transcript…' : 'The transcript isn’t saved yet'))
  entry.append(icon('phone'), words)
  if (!saving) entry.append(act('Retry saving transcript', retry, 'secondary'))
  return entry
}
export async function transcript(m: Call) {
  const topic = store.topic
  const mark = (open: boolean) => document.getElementById('message-' + m.id)?.querySelector('.call-entry')?.setAttribute('aria-expanded', String(open))
  const sheet = present({ key: key(m), label: 'Voice call', title: 'Call transcript', closed: () => mark(false) })
  if (!sheet) return
  mark(true)
  const turns = div('call-turns', 'Loading transcript…')
  sheet.body.append(el('small', '', [topicName(topic), when(m.createdAt), duration(m.call.seconds)].join(' · ')))
  const silent = 'No speech captured.'
  if (m.call.summary && m.call.summary !== silent) sheet.body.append(el('p', 'call-recap', m.call.summary))
  const answers = (spoken(loaded()).get(m.id) ?? []).filter((v) => v.author === 'assistant')
  if (answers.length) {
    // A forecast or a long text must not push away what was said.
    const found = el('details', 'call-answers')
    found.append(el('summary', '', answers.length === 1 ? 'Answer in full' : answers.length + ' answers in full'), ...answers.map((v) => message(v)))
    sheet.body.append(found)
  }
  sheet.body.append(turns)
  try {
    const record = await http('/calls/' + encodeURIComponent(m.id)) as CallTranscript
    if (!turns.isConnected) return
    if (record.id !== m.id || record.chatId !== store.owner.chatId || (record.topicId || '') !== topic) throw Error()
    turns.textContent = record.turns.length ? '' : silent
    for (const line of record.turns) {
      const turn = div('call-turn'), speaker = div('call-speaker')
      speaker.append(el('strong', '', line.owner ? 'You' : store.ws.identity.name), el('small', '', duration(Math.floor(line.startMs / 1000))))
      turn.append(speaker, el('p', '', line.text.trim()))
      turns.append(turn)
    }
  } catch {
    if (turns.isConnected) turns.replaceChildren(el('p', '', 'Couldn’t load the transcript.'), act('Try again', () => transcript(m), 'secondary'))
  }
}
