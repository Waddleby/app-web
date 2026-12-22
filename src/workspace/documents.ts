import { download } from '../api/files'
import type { Document, DoAppOption } from '../api/contract'
import { dialog, editor } from '../ui/dialog'
import { list } from '../ui/format'
import { closeInspector } from './inspector'
import { act, disclosure, div, entry, show, words } from './parts'
import { appStudio, dockApp, renderProgram } from './programs'
import { appDrafts, store } from './store'
import { work } from './sync'
import { exploreTable } from './tables'
import { goto, topicName } from './topics'

export async function documentView(doc: Pick<Document, 'id'>, rev?: number) {
  const result = await store.api.request(
    'document.get',
    { id: doc.id, rev },
    '/documents/' + doc.id + (rev ? '?rev=' + rev : ''),
  )
  const d = result.document, current = d.current ?? d.rev
  show(d.title, 'Version ' + d.rev + ' · ' + topicName(d.topicId))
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
    bar.append(act(appDrafts.has(d.id)?'Resume draft':'Edit & preview',()=>appStudio(d)),act(d.pinnedApp?'Unpin':'Pin to sidebar',()=>change(d.pinnedApp?'unpin':'pin')),
      act(d.appAlerts?'Turn off alerts':'Enable app alerts',()=>change(d.appAlerts?'silent':'notify')))
    bar.append(act('Open with chat',()=>{
      closeInspector()
      if (store.section==='chat' && (store.topic||store.page.chatId)===d.topicId) {
        dialog.close()
        dockApp(d)
      } else {
        store.appDock=d
        goto(d.topicId)
      }
    }))
  } else if (d.body && d.rev === current)
    bar.append(
      act('Edit', () =>
        entry(
          d.title,
          d.editableBody || d.body,
          (body) => work('edit_document', { target: d.id, rev: d.rev, title: d.title, answer: body }),
          true,
        ),
      ),
    )
  editor.append(bar)
  if (d.program) {
    editor.append(renderProgram(d),disclosure('Source code', d.editableBody || d.body))
    return
  }
  if (d.rev===current) for (const sheet of list(d.tables))
    editor.append(act('Explore table · '+sheet.header.slice(0,3).join(' / '),()=>exploreTable(d,sheet)))
  editor.append(words(div('reading'), d.body))
}
