import type { CallTranscript, Message } from '../api/contract'
import { http } from '../api/wire'
import { el } from '../ui/dom'
import { duration, when } from '../ui/format'
import { icon } from '../ui/icons'
import { act, div } from './parts'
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
async function transcript(m: Call) {
  const topic = store.topic
  const mark = (open: boolean) => document.getElementById('message-' + m.id)?.querySelector('.call-entry')?.setAttribute('aria-expanded', String(open))
  const sheet = present({ key: key(m), label: 'Voice call', title: 'Call transcript', closed: () => mark(false) })
  if (!sheet) return
  mark(true)
  const turns = div('call-turns', 'Loading transcript…')
  sheet.body.append(el('small', '', [topicName(topic), when(m.createdAt), duration(m.call.seconds)].join(' · ')))
  if (m.call.summary) sheet.body.append(el('p', 'call-recap', m.call.summary))
  sheet.body.append(turns)
  try {
    const record = await http('/calls/' + encodeURIComponent(m.id)) as CallTranscript
    if (!turns.isConnected) return
    if (record.id !== m.id || record.chatId !== store.owner.chatId || (record.topicId || '') !== topic) throw Error()
    turns.textContent = record.turns.length ? '' : 'No speech captured.'
    for (const line of record.turns) {
      const turn = div('call-turn'), speaker = div('call-speaker')
      speaker.append(el('strong', '', line.owner ? 'You' : store.ws.identity.name), el('small', '', duration(Math.floor(line.startMs / 1000))))
      turn.append(speaker, el('p', '', line.text))
      turns.append(turn)
    }
  } catch {
    if (turns.isConnected) turns.replaceChildren(el('p', '', 'Couldn’t load the transcript.'), act('Try again', () => transcript(m), 'secondary'))
  }
}
