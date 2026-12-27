import type { SocketSend } from '../api/contract'
import { isImage, upload } from '../api/files'
import { chatComposer } from '../ui/chat'
import { notice } from '../ui/dialog'
import { $, el, reason } from '../ui/dom'
import { uuid } from '../ui/format'
import { icon } from '../ui/icons'
import { foot, phone, root, scroller } from './layout'
import { act, div, symbol } from './parts'
import { askAside, sideQuestion } from './side'
import { type Draft, drafts, store } from './store'
import { draw, reload, work } from './sync'
import { waiting } from './threads'
import { draft } from './topics'

const most = 6, largest = 8388608
/** An older server accepts one file per message. */
const several = () => !!store.page.capabilities?.features?.includes('multipleImages')

/** Adds images to those already chosen. Any other file goes alone. */
function choose(d: Draft, added: File[]) {
  const fits = added.filter((f) => f.size <= largest)
  if (fits.length < added.length) notice('Choose files up to 8 MB.')
  if (!fits.length) return false
  const together = several() && [...d.files.map((f) => f.file), ...fits].every((f) => isImage(f.name))
  if (!together && (fits.length > 1 || d.files.length > 1)) {
    notice(several() ? 'Only images can be sent together.' : 'This server accepts one file per message.')
    return false
  }
  if (!together) clearFiles(d)
  const room = most - d.files.length
  if (fits.length > room) notice(`You can send up to ${most} images at once.`)
  for (const file of fits.slice(0, room)) d.files.push({ file, url: URL.createObjectURL(file) })
  return room > 0
}
function clearFiles(d: Draft) {
  for (const { url } of d.files.splice(0)) URL.revokeObjectURL(url)
}

// Copied files bring their names as text, and a copied image its address. A copied message has
// its text and images in the HTML. Spreadsheets and documents add a picture of their own text.
function pasted(data: DataTransfer): 'text' | 'files' | 'both' {
  const text = data.getData('text/plain').trim()
  if (!data.files.length) return 'text'
  const names = [...data.files].map((f) => f.name)
  if (!text || text.split(/\r?\n/).every((line) => names.includes(line))) return 'files'
  const { body } = new DOMParser().parseFromString(data.getData('text/html'), 'text/html')
  if (body.querySelector('img')) return body.textContent.trim() ? 'both' : 'files'
  return /^(https?|data|blob):\S*$/i.test(text) ? 'files' : 'text'
}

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
  d.files.forEach((entry, i) => {
    const { file, url } = entry
    const remove = () => {
      if (d.sending) return
      URL.revokeObjectURL(url)
      d.files = d.files.filter((f) => f !== entry)
      composer()
      $('#compose-text').focus()
    }
    if (!file.type.startsWith('image/')) return tray.append(act(file.name + ' ×', remove))
    const box = div('attached-image'), img = el('img')
    img.src = url
    img.alt = file.name
    box.append(img, symbol('close', d.files.length > 1 ? `Remove image ${i + 1}, ${file.name}` : 'Remove ' + file.name, remove))
    tray.append(box)
  })
  const { input, send } = chatComposer(el, form, 'Message ' + store.ws.identity.name + (thread && !phone.matches ? ' about ' + thread.title : ''))
  input.value = d.text
  input.id = 'compose-text'
  const pick = el('input')
  pick.type = 'file'
  pick.hidden = true
  pick.accept = 'image/*,.pdf,.txt,.csv,.md,.docx,.json,.log,.tsv,.ics,.xml,.eml'
  pick.multiple = several()
  const attach = (files?: ArrayLike<File> | null) => {
    if (!files?.length || d.sending || !choose(d, Array.from(files))) return
    composer()
    $('#compose-text').focus()
  }
  pick.onchange = () => {
    attach(pick.files)
    pick.value = ''
  }
  input.onpaste = (e) => {
    const data = e.clipboardData, kind = data ? pasted(data) : 'text'
    if (!data || kind === 'text') return
    e.preventDefault()
    if (kind === 'files') return attach(data.files)
    input.setRangeText(data.getData('text/plain'), input.selectionStart, input.selectionEnd, 'end')
    sync()
    const caret = input.selectionEnd
    attach([...data.files].filter((f) => f.type.startsWith('image/')))
    $<HTMLTextAreaElement>('#compose-text').setSelectionRange(caret, caret)
  }
  input.ondragover = (e) => e.preventDefault()
  input.ondrop = (e) => {
    if (e.dataTransfer?.files.length) {
      e.preventDefault()
      attach(e.dataTransfer.files)
    }
  }
  const sync = () => {
    d.text = input.value
    const nothing = !d.text.trim() && !d.files.length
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
    symbol('aside', 'Ask on the side', () => askAside()),
    box,
  )
  foot.append(waiting, tray, form)
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (send.disabled || d.sending) return
    const aside = sideQuestion(d.text)
    if (aside !== null) {
      if (d.files.length || d.quote) return notice('Side questions can’t include files or quotes.')
      drafts.delete(key)
      composer()
      return askAside(aside)
    }
    const snapshot: Omit<SocketSend, 'commandId'> = {
      chatId: store.page.chatId,
      mode: store.page.mode,
      body: d.text.trim() || (d.files.length > 1 ? 'What’s in these images?' : 'What’s in this file?'),
      topicId: key || undefined,
      quoteId: d.quote?.id,
      correctionFor: d.quote?.correction,
    }
    const signature = JSON.stringify(snapshot)
    const files = d.files.map((f) => f.file)
    if (!d.attempt || d.attempt.signature !== signature || d.attempt.files.length !== files.length || d.attempt.files.some((f, i) => f !== files[i]))
      d.attempt = { signature, id: uuid(), files, more: files.slice(1).map(() => uuid()) }
    const { id: commandId, more } = d.attempt
    d.sending = true
    sync()
    draw()
    scroller.scrollTop = scroller.scrollHeight
    try {
      for (const [i, file] of files.entries()) {
        const id = i ? more[i - 1]! : commandId
        const sent = await upload(
          store.api,
          file,
          { chatId: snapshot.chatId, id, topicId: key || snapshot.chatId },
          (pct) => {
            send.textContent = Math.floor((i * 100 + pct) / files.length) + '%'
          },
        )
        if (i) (snapshot.moreImages ??= []).push({ ...sent, id, kind: 'image' })
        else snapshot.file = sent
      }
      await store.api.request('chat.send', { ...snapshot, commandId }, '', true)
      clearFiles(d)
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
