import type { SocketSend } from '../api/contract'
import { isImage, upload } from '../api/files'
import { sendButton } from '../ui/chat'
import { notice } from '../ui/dialog'
import { el, reason } from '../ui/dom'
import { uuid } from '../ui/format'
import { icon } from '../ui/icons'
import { chipField, withMarkers, withoutMarkers } from './chips'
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

const markup = (data: DataTransfer) => new DOMParser().parseFromString(data.getData('text/html'), 'text/html').body

// Copied files bring their names as text, and a copied image its address. A copied message has
// its text and images in the HTML. Spreadsheets and documents add a picture of their own text.
function pasted(data: DataTransfer): 'text' | 'files' | 'both' {
  const text = data.getData('text/plain').trim()
  if (!data.files.length) return 'text'
  const names = [...data.files].map((f) => f.name)
  if (!text || text.split(/\r?\n/).every((line) => names.includes(line))) return 'files'
  const body = markup(data)
  if (body.querySelector('img')) return body.textContent.trim() ? 'both' : 'files'
  return /^(https?|data|blob):\S*$/i.test(text) ? 'files' : 'text'
}

let shown: ReturnType<typeof chipField> | undefined
/** What the field on screen says, or nothing without one. */
export const composerText = () => (shown?.input.isConnected ? shown.value : undefined)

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
  const quote = d.quote && act('↩ ' + d.quote.body.slice(0, 100) + ' ×', () => {
    delete d.quote
    composer()
  })
  const send = sendButton(el)
  const showFiles = () => {
    tray.replaceChildren(...(quote ? [quote] : []))
    d.files.forEach((entry, i) => {
      const { file, url } = entry
      const remove = () => {
        if (d.sending) return
        URL.revokeObjectURL(url)
        d.files = d.files.filter((f) => f !== entry)
        showFiles()
        field.tidy()
        sync()
        input.focus()
      }
      if (!file.type.startsWith('image/')) return tray.append(act(file.name + ' ×', remove))
      const box = div('attached-image'), img = el('img')
      img.src = url
      img.alt = file.name
      box.append(img, symbol('close', d.files.length > 1 ? `Remove image ${i + 1}, ${file.name}` : 'Remove ' + file.name, remove))
      tray.append(box)
    })
  }
  const field = chipField(
    'Message ' + store.ws.identity.name + (thread && !phone.matches ? ' about ' + thread.title : ''),
    () => d.files.filter((f) => isImage(f.file.name)).map((f) => f.url),
    () => form.requestSubmit(),
  )
  const { input } = field
  shown = field
  field.value = d.text
  input.id = 'compose-text'
  const pick = el('input')
  pick.type = 'file'
  pick.hidden = true
  pick.accept = 'image/*,.pdf,.txt,.csv,.md,.docx,.json,.log,.tsv,.ics,.xml,.eml'
  pick.multiple = several()
  /** Returns the numbers of the added images. */
  const attach = (added?: ArrayLike<File> | null) => {
    const before = new Set(d.files)
    if (!added?.length || d.sending || !choose(d, Array.from(added))) return []
    showFiles()
    field.tidy()
    sync()
    input.focus()
    return d.files.flatMap((f, i) => (before.has(f) || !isImage(f.file.name) ? [] : i + 1))
  }
  pick.onchange = () => {
    field.insertImages(attach(pick.files))
    pick.value = ''
  }
  input.onpaste = (e) => {
    const data = e.clipboardData
    if (!data) return
    e.preventDefault()
    const kind = pasted(data), text = data.getData('text/plain').replaceAll('\r\n', '\n')
    if (kind === 'files') return field.insertImages(attach(data.files))
    const images = kind === 'both' ? attach([...data.files].filter((f) => f.type.startsWith('image/'))) : []
    field.insert(images.length ? withMarkers(text, markup(data), images[0]!, images.length) : text)
  }
  input.ondragover = (e) => e.preventDefault()
  input.ondrop = (e) => {
    if (e.dataTransfer?.files.length) {
      e.preventDefault()
      field.insertImages(attach(e.dataTransfer.files))
    }
  }
  const sync = () => {
    d.text = field.value
    const nothing = !d.text.trim() && !d.files.length
    send.hidden = nothing
    send.disabled = !!d.sending || nothing
    field.disabled = !!d.sending
  }
  input.addEventListener('input', sync)
  showFiles()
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
      body: (withoutMarkers(d.text, d.files.length).trim() && d.text.trim()) || (d.files.length > 1 ? 'What’s in these images?' : 'What’s in this file?'),
      topicId: key || undefined,
      quoteId: d.quote?.id,
      correctionFor: d.quote?.correction,
    }
    const signature = JSON.stringify(snapshot)
    const chosen = d.files.map((f) => f.file)
    if (!d.attempt || d.attempt.signature !== signature || d.attempt.files.length !== chosen.length || d.attempt.files.some((f, i) => f !== chosen[i]))
      d.attempt = { signature, id: uuid(), files: chosen, more: chosen.slice(1).map(() => uuid()) }
    const { id: commandId, more } = d.attempt
    d.sending = true
    sync()
    draw()
    scroller.scrollTop = scroller.scrollHeight
    try {
      for (const [i, file] of chosen.entries()) {
        const id = i ? more[i - 1]! : commandId
        const sent = await upload(
          store.api,
          file,
          { chatId: snapshot.chatId, id, topicId: key || snapshot.chatId },
          (pct) => {
            send.textContent = Math.floor((i * 100 + pct) / chosen.length) + '%'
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
