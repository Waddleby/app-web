import { download } from '../api/files'
import type { Document, DoAppOption } from '../api/contract'
import { notice } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list } from '../ui/format'
import { act, disclosure, div, prose } from './parts'
import { appStudio, renderProgram } from './programs'
import { markChanged, present } from './stage'
import { appDrafts, store } from './store'
import { work } from './sync'
import { exploreTable } from './tables'
import { draft, goto, topicName } from './topics'

const version = (d: Pick<Document, 'rev' | 'current'>) => d.current ?? d.rev
/** The versions on screen, beside the chat or in a dialog over Settings. Newer ones are offered, never swapped in. */
const open = new Set<{ id: string; seen: number; heading: HTMLElement }>()
function opened(d: Document, label: string, seen: number) {
  const entry = { id: d.id, seen, heading: el('h1') as HTMLElement }
  const sheet = present({ key: 'document:' + d.id, label, title: d.title, closed: () => open.delete(entry) })
  if (!sheet) return
  entry.heading = sheet.heading
  open.add(entry)
  return sheet
}

export async function documentView(doc: Pick<Document, 'id'>, rev?: number) {
  const result = await store.api.request(
    'document.get',
    { id: doc.id, rev },
    '/documents/' + doc.id + (rev ? '?rev=' + rev : ''),
  )
  const d = result.document, current = version(d)
  const sheet = opened(d, (d.program ? 'App' : 'Document') + ' · Version ' + d.rev, current)
  if (!sheet) return
  sheet.body.append(act('In ' + topicName(d.topicId) + ' ›', () => goto(d.topicId), 'inline-link'))
  const bar = div('row-actions')
  if (d.rev > 1) bar.append(act('← Older', () => documentView(doc, d.rev - 1)))
  if (d.rev < current) bar.append(act('Newer →', () => documentView(doc, d.rev + 1)))
  bar.append(act('Download', () => download(new Blob([d.body ?? '']), d.title + '.md')))
  if (!d.program && d.rev === current && d.topicId !== store.page.chatId && store.ws.topics.some(t => t.id===d.topicId && !t.archived)) {
    const change = async (action: 'freeze_document' | 'follow_document' | 'refresh_document') => {
      await work(action,{target:d.id,rev:d.rev})
      await documentView(doc)
    }
    bar.append(act(d.following ? 'Freeze' : 'Follow updates',()=>change(d.following?'freeze_document':'follow_document')))
    if (d.following && !d.research && !d.updating && new TextEncoder().encode(JSON.stringify(d.body)).length<=20480)
      bar.append(act('Refresh',()=>change('refresh_document')))
  }
  if (d.rev < current) bar.append(act('Restore version',async()=>{
    if (!confirm('Restore this edition as a new version?')) return
    await work('restore_document',{target:d.id,rev:current,restore:d.rev})
    await documentView(doc)
  }))
  if (d.program && d.rev===current) {
    const change = async (status: NonNullable<DoAppOption['status']>) => {await work('app_option',{status,target:d.id,rev:d.rev});await documentView(doc)}
    bar.append(act(d.pinnedApp?'Unpin':'Pin to sidebar',()=>change(d.pinnedApp?'unpin':'pin')),
      act(d.appAlerts?'Turn off alerts':'Enable app alerts',()=>change(d.appAlerts?'silent':'notify')))
    const revise = act('Ask ' + store.ws.identity.name + ' to revise', () => askToRevise(d))
    revise.disabled = !!store.ws.topics.find(t => t.id === d.topicId)?.archived
    bar.append(revise, act(appDrafts.has(d.id)?'Resume draft':'Edit & preview',()=>appStudio(d),'secondary'))
  } else if (d.body && d.rev === current)
    bar.append(act(appDrafts.has(d.id) ? 'Resume draft' : 'Edit', () => editText(d), 'secondary'))
  if (d.program) sheet.body.append(renderProgram(d),disclosure('Source code', d.editableBody || d.body))
  else {
    if (d.rev===current) for (const table of list(d.tables))
      sheet.body.append(act('Explore table · '+table.header.slice(0,3).join(' / '),()=>exploreTable(d,table),'secondary'))
    sheet.body.append(prose(div('reading'), d.body))
  }
  sheet.foot.append(bar)
  syncDocument()
}
function askToRevise(d: Document) {
  const topic = d.topicId === store.page.chatId ? '' : d.topicId
  const next = draft(topic)
  if (next.text || next.sending || next.quote || next.file) return notice('Finish your existing chat draft first.')
  next.text = 'Update the app ' + JSON.stringify(d.title) + ' (version ' + d.rev + '). Here’s what I’d like to change.\n'
  goto(d.topicId)
  if (store.topic === topic) $('#compose-text').focus()
}
/** Edits the text where it is read. The draft stays in this tab until it is saved or discarded. */
function editText(d: Document) {
  const original = d.editableBody || d.body || ''
  const kept = appDrafts.get(d.id), base = kept?.rev ?? d.rev
  const sheet = opened(d, 'Editing · Version ' + d.rev, d.rev)
  if (!sheet) return
  const input = el('textarea', 'stage-text')
  input.value = kept?.text ?? original
  input.setAttribute('aria-label', 'Text of ' + d.title)
  const status = el('small')
  status.setAttribute('role', 'status')
  const save = act('Save version', async () => {
    if (base !== d.rev && !confirm('Your draft started from version ' + base + '. Save it over version ' + d.rev + '?')) return
    const text = input.value
    input.readOnly = true
    try {
      await work('edit_document', { target: d.id, rev: d.rev, title: d.title, answer: text.trim() })
      if (appDrafts.get(d.id)?.text === text) appDrafts.delete(d.id)
      if (sheet.live()) await documentView(d)
    } catch (e) {
      status.textContent = 'Draft kept in this tab. Check the latest version before retrying.'
      throw e
    } finally {
      input.readOnly = false
    }
  }, 'primary')
  const discard = act('Discard draft', () => {
    if (input.readOnly || !confirm('Discard your unsaved changes?')) return
    appDrafts.delete(d.id)
    return documentView(d)
  })
  const update = () => {
    const changed = input.value !== original
    if (changed) appDrafts.set(d.id, { text: input.value, rev: base })
    else appDrafts.delete(d.id)
    discard.hidden = !changed
    save.disabled = !changed || !input.value.trim()
    status.textContent = changed ? 'Unsaved changes · Kept in this tab only' : ''
  }
  input.oninput = update
  update()
  const bar = div('row-actions')
  bar.append(status, act('Back to reading', () => documentView(d)), discard, save)
  sheet.body.append(input)
  sheet.foot.append(bar)
  syncDocument()
  input.focus({ preventScroll: true })
}
export function markNewVersion(doc: Pick<Document, 'id'>, latest: number) {
  for (const { id, seen, heading } of open)
    if (id === doc.id && latest > seen && heading.isConnected)
      markChanged(heading, 'Version ' + latest + ' is ready.', act('Show it', () => documentView(doc), 'secondary'))
}
/** Called after each refresh, because the assistant can revise a document while it is open. */
export function syncDocument() {
  for (const d of list(store.ws.documents)) markNewVersion(d, version(d))
}
