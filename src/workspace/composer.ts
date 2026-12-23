import type { SocketSend } from '../api/contract'
import { upload } from '../api/files'
import { chatComposer } from '../ui/chat'
import { notice } from '../ui/dialog'
import { $, el, reason } from '../ui/dom'
import { uuid } from '../ui/format'
import { icon } from '../ui/icons'
import { foot, phone, root, scroller } from './layout'
import { act, div, symbol } from './parts'
import { askAside, sideQuestion, sideSupported } from './side'
import { drafts, store } from './store'
import { draw, reload, work } from './sync'
import { draft } from './topics'

export function composer() {
  const key = store.topic,
    d = draft(key),
    thread = store.ws.topics.find((t) => t.id === key)
  foot.dataset.locked = String(!!thread?.archived)
  foot.replaceChildren()
  if (thread?.archived) {
    foot.append(act('Restore this topic', () => work('restore', { target: key, rev: thread.rev })))
    return
  }
  const form = el('form', 'compose')
  const tray = div('attachment-tray')
  if (d.quote)
    tray.append(
      act('↩ ' + d.quote.body.slice(0, 100) + ' ×', () => {
        delete d.quote
        composer()
      }),
    )
  if (d.file) {
    if (d.file.type.startsWith('image/')) {
      const img = el('img')
      img.src = d.url!
      img.alt = d.file.name
      tray.append(img)
    }
    tray.append(
      act(d.file.name + ' ×', () => {
        URL.revokeObjectURL(d.url!)
        delete d.file
        delete d.url
        composer()
      }),
    )
  }
  const { input, send } = chatComposer(el, form, 'Message ' + store.ws.identity.name + (thread && !phone.matches ? ' about ' + thread.title : ''))
  input.value = d.text
  input.id = 'compose-text'
  const pick = el('input')
  pick.type = 'file'
  pick.hidden = true
  pick.accept = 'image/*,.pdf,.txt,.csv,.md,.docx,.json,.log,.tsv,.ics,.xml,.eml'
  const attach = (f?: File) => {
    if (!f || d.sending) return
    if (f.size > 8388608) {
      notice('Choose a file up to 8 MB.')
      return
    }
    if (d.url) URL.revokeObjectURL(d.url)
    d.file = f
    d.url = URL.createObjectURL(f)
    composer()
    $('#compose-text').focus()
  }
  pick.onchange = () => attach(pick.files?.[0])
  input.onpaste = (e) => {
    if (e.clipboardData?.files.length) {
      e.preventDefault()
      attach(e.clipboardData.files[0])
    }
  }
  input.ondragover = (e) => e.preventDefault()
  input.ondrop = (e) => {
    if (e.dataTransfer?.files.length) {
      e.preventDefault()
      attach(e.dataTransfer.files[0])
    }
  }
  const sync = () => {
    d.text = input.value
    const nothing = !d.text.trim() && !d.file
    send.hidden = nothing
    send.disabled = !!d.sending || nothing
    input.disabled = !!d.sending
  }
  input.oninput = sync
  sync()
  const box = div('compose-field')
  box.append(input, send)
  form.append(
    pick,
    symbol('plus', 'Attach a file', () => pick.click()),
    ...(sideSupported() ? [symbol('aside', 'Ask on the side', () => askAside())] : []),
    box,
  )
  foot.append(tray, form)
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (send.disabled || d.sending) return
    const aside = sideQuestion(d.text)
    if (aside !== null) {
      if (!sideSupported()) return notice('Side questions need a newer server.')
      if (d.file || d.quote) return notice('A side question can’t include a file or a quoted message.')
      drafts.delete(key)
      composer()
      return askAside(aside)
    }
    const snapshot: Omit<SocketSend, 'commandId'> = {
      chatId: store.page.chatId,
      mode: store.page.mode,
      body: d.text.trim() || 'What’s in this file?',
      topicId: key || undefined,
      quoteId: d.quote?.id,
      correctionFor: d.quote?.correction,
    }
    const signature = JSON.stringify(snapshot)
    if (!d.attempt || d.attempt.signature !== signature || d.attempt.file !== d.file)
      d.attempt = { signature, id: uuid(), file: d.file }
    const commandId = d.attempt.id
    d.sending = true
    sync()
    draw()
    scroller.scrollTop = scroller.scrollHeight
    try {
      if (d.file)
        snapshot.file = await upload(
          store.api,
          d.file,
          { chatId: store.page.chatId, id: commandId, topicId: key || store.page.chatId },
          (pct) => {
            send.textContent = pct + '%'
          },
        )
      await store.api.request('chat.send', { ...snapshot, commandId }, '', true)
      if (d.url) URL.revokeObjectURL(d.url)
      drafts.delete(key)
      if (!root.hidden && key === store.topic) {
        composer()
        document.getElementById('compose-text')?.focus()
        await reload(true)
      }
    } catch (err) {
      d.sending = false
      if (store.page && key === store.topic) draw()
      sync()
      send.replaceChildren(icon('send'))
      notice(reason(err))
    }
  }
}
