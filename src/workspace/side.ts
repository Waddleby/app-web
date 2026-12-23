import type { SidePanel } from '../api/contract'
import { forget, http } from '../api/wire'
import { chatBubble, chatComposer } from '../ui/chat'
import { notice } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'
import { list, uuid } from '../ui/format'
import { root } from './layout'
import { act, div, symbol, words } from './parts'
import { store } from './store'
import { topicName } from './topics'

type Question = SidePanel['questions'][number]
interface Open { id: string; topic: string; questions: Question[]; text: string; box: HTMLElement; log: HTMLElement; input: HTMLTextAreaElement; send: HTMLButtonElement }
let open: Open | null = null

const pending = (q?: Question) => q?.state === 'queued' || q?.state === 'running'
export const sideSupported = () => list(store.page?.capabilities?.features).includes('sideQuestions')
/** The question after /btw, empty for the command alone, or null for an ordinary message. */
export const sideQuestion = (text: string) => /^\s*\/btw(?:\s+([\s\S]*))?$/i.exec(text)?.[1]?.trim() ?? (/^\s*\/btw\s*$/i.test(text) ? '' : null)

/** Opens a panel for the current conversation and asks `text` if there is any. */
export function askAside(text = '') {
  if (open && open.topic !== store.topic) closeSide()
  if (!open) {
    const box = el('aside', 'side-chat'), head = div('side-chat-head'), log = div('side-chat-log')
    box.setAttribute('aria-label', 'Side question')
    log.setAttribute('aria-live', 'polite')
    const form = el('form', 'compose')
    const { input, send } = chatComposer(el, form, 'Ask on the side')
    const panel = open = { id: uuid(), topic: store.topic, questions: [], text: '', box, log, input, send }
    head.append(
      el('strong', '', 'By the way'),
      el('small', '', store.topic ? topicName(store.topic) : store.ws.identity.name),
      symbol('close', 'Close side question', closeSide),
    )
    input.maxLength = 4000
    input.oninput = () => (send.disabled = !input.value.trim() || pending(panel.questions.at(-1)))
    const typed = div('compose-field')
    typed.append(input, send)
    form.append(typed)
    form.onsubmit = (e) => {
      e.preventDefault()
      if (!send.disabled) void ask(panel, input.value.trim())
    }
    box.onkeydown = (e) => {
      if (e.key !== 'Escape' || e.isComposing) return
      e.stopPropagation()
      closeSide()
    }
    box.append(head, log, form, el('small', 'side-chat-note', 'Gone when you close it. ' + store.ws.identity.name + ' can look things up but not change or save anything. Questions still go to OpenAI.'))
    root.append(box)
    draw(panel)
  }
  if (text) void ask(open, text)
  open.input.focus()
}
export function closeSide() {
  if (!open) return
  const { id, box, questions } = open
  open = null
  box.remove()
  if (questions.length) forget('/side/' + id)
  document.getElementById('compose-text')?.focus()
}
window.addEventListener('pagehide', () => {
  if (open?.questions.length) forget('/side/' + open.id)
})

async function ask(panel: Open, body: string) {
  if (pending(panel.questions.at(-1))) return void (panel.input.value ||= body)
  const question: Question = { id: uuid(), body, state: 'queued' }
  panel.questions = [...panel.questions, question]
  panel.input.value = ''
  draw(panel)
  try {
    panel.questions = (await http(`/side/${panel.id}` as '/side/{panel}', { id: question.id, body, topicId: panel.topic || undefined })).questions
  } catch (e) {
    if (open !== panel) return
    // The answer to a lost request may still be on its way, so ask before giving up.
    const saved = await http(`/side/${panel.id}` as '/side/{panel}').catch(() => null)
    if (saved?.questions.some((q) => q.id === question.id)) panel.questions = saved.questions
    else {
      panel.questions = panel.questions.filter((q) => q.id !== question.id)
      panel.input.value ||= body
      notice(reason(e))
    }
  }
  while (open === panel && pending(panel.questions.at(-1))) {
    draw(panel)
    await new Promise((resolve) => setTimeout(resolve, 1000))
    try {
      const { questions } = await http(`/side/${panel.id}` as '/side/{panel}')
      // An empty panel expired or was cleared by a restart.
      panel.questions = questions.length ? questions : panel.questions.map((q) => (pending(q) ? { ...q, state: 'failed' } : q))
    } catch { /* Keep waiting through a reconnect. */ }
  }
  if (open === panel) draw(panel)
}
async function keep(panel: Open, id: string) {
  try {
    panel.questions = (await http(`/side/${panel.id}/keep` as '/side/{panel}/keep', { id })).questions
    draw(panel)
  } catch (e) {
    notice(reason(e))
  }
}

function draw(panel: Open) {
  const { log, questions, input, send } = panel
  log.replaceChildren()
  if (!questions.length) log.append(el('p', 'side-chat-empty', 'Ask something without adding it to this conversation. ' + store.ws.identity.name + ' already knows what you were talking about.'))
  for (const q of questions) {
    const mine = chatBubble(el, true), theirs = chatBubble(el, false)
    words(mine.bubble, q.body)
    mine.box.append(mine.bubble)
    if (pending(q)) {
      theirs.bubble.className = 'typing'
      theirs.bubble.setAttribute('role', 'status')
      theirs.bubble.setAttribute('aria-label', store.ws.identity.name + ' is looking into it')
      theirs.bubble.append(el('i'), el('i'), el('i'))
    } else if (q.state === 'failed') theirs.bubble.append(el('p', '', 'Couldn’t answer this one.'))
    else words(theirs.bubble, q.answer ?? '')
    theirs.box.append(theirs.bubble)
    if (q.state === 'failed' && q === questions.at(-1)) theirs.box.append(act('Try again', () => ask(panel, q.body)))
    if (q.state === 'done') {
      const save = button(q.kept ? 'Added to chat' : 'Keep in chat', () => {
        save.disabled = true
        void keep(panel, q.id).finally(() => (save.disabled = false))
      }, 'quiet')
      save.disabled = !!q.kept
      theirs.box.append(save)
    }
    log.append(mine.box, theirs.box)
  }
  send.disabled = !input.value.trim() || pending(questions.at(-1))
  log.scrollTop = log.scrollHeight
}
