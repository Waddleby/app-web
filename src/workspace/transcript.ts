import type { CallRecord, Message } from '../api/contract'
import { http } from '../api/wire'
import { $, el } from '../ui/dom'
import { duration, when } from '../ui/format'
import { closeInspector, positionInspector } from './inspector'
import { inspector, root } from './layout'
import { act, div } from './parts'
import { store } from './store'

export async function transcript(m: Message & Required<Pick<Message, 'call'>>) {
  if (store.openCall || store.appDock) closeInspector()
  store.openCall = m.id
  inspector.hidden = false
  inspector.classList.add('transcript-panel')
  inspector.setAttribute('aria-label', 'Call transcript')
  inspector.replaceChildren($<HTMLTemplateElement>('#call-transcript').content.cloneNode(true))
  const target = inspector.querySelector('.transcript-body')!
  const button = document.getElementById('message-' + m.id)?.querySelector('.call-entry')
  button?.setAttribute('aria-expanded', 'true')
  inspector.querySelector('.transcript-meta')!.textContent = duration(m.call.seconds) + ' · Call ended'
  inspector.querySelector('.transcript-foot > span:last-child')!.textContent = when(m.createdAt)
  const expand = $('#expandTranscriptBtn')
  expand.onclick = () => {
    const on = root.classList.toggle('is-expanded')
    expand.setAttribute('aria-pressed', String(on))
    expand.title = on ? 'Restore chat' : 'Expand transcript'
    expand.setAttribute('aria-label', expand.title)
    positionInspector()
  }
  positionInspector()
  $('#closeTranscriptBtn').onclick = closeInspector
  $('#closeTranscriptBtn').focus()
  target.textContent = 'Loading transcript…'
  try {
    const record = await http('/calls/' + encodeURIComponent(m.id)) as CallRecord
    if (!target.isConnected) return
    if (record.id !== m.id || record.chatId !== store.page.chatId || (record.topicId || '') !== store.topic) throw Error()
    target.textContent = record.turns.length ? '' : 'No speech captured.'
    for (const line of record.turns) {
      const turn = div('t-turn ' + (line.owner ? 'is-user' : 'is-pip'))
      const speaker = div('t-speaker-row', line.owner ? 'You' : store.ws.identity.name)
      speaker.append(el('span', 't-time', duration(Math.floor(line.startMs / 1000))))
      turn.append(speaker, div('t-bubble', line.text))
      target.append(turn)
    }
  } catch {
    target.replaceChildren(div('', 'Couldn’t load the transcript.'), act('Try again', () => transcript(m)))
  }
}
