import { dialog, editor, notice } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty, uuid, when } from '../ui/format'
import { composer } from './composer'
import { documentView } from './documents'
import { closeInspector, positionInspector } from './inspector'
import { compact, inspector } from './layout'
import { act, disclosure, div, show, symbol } from './parts'
import { appDrafts, store } from './store'
import { work } from './sync'
import { draft } from './topics'

export function renderProgram(doc) {
  const app = doc.program
  const box = div('program-view')
  const busy = ['queued','running'].includes(app.status)
  const status = div('program-status')
  status.append(el('strong','',app.language === 'python' ? 'Python' : 'JavaScript'),el('small','',pretty(app.status)))
  box.append(status)
  if (app.status === 'invalid') {
    box.append(el('p','','Check the program header and code in the source below.'))
    return box
  }
  if (app.reason) box.append(el('p','',app.reason))
  if (app.next && !busy) box.append(el('small','','Next refresh · '+when(app.next)))
  for (const label of app.access) box.append(el('code','',label))
  let sending = false, timer, refreshID=0, edited=false, held=false
  const refresh = async () => {
    if (!box.isConnected || (!dialog.open && !inspector.contains(box)) || sending) return
    const id=++refreshID
    try {
      const {document: latest} = await store.api.request('document.get',{id:doc.id},'/documents/'+doc.id)
      if (id!==refreshID || !box.isConnected || (!dialog.open && !inspector.contains(box)) || sending) return
      box.removeAttribute('aria-busy')
      if (latest.rev !== doc.rev) {
        if(inspector.contains(box)&&latest.program) dockApp(latest)
        else box.replaceChildren(act('Version changed · Open latest',()=>documentView(doc)))
        return
      }
      if (JSON.stringify(app)!==JSON.stringify(latest.program)) {
        if (!edited || latest.program?.digest!==app.digest || !latest.program?.html) {
          box.replaceWith(renderProgram(latest))
          return
        }
        if (!held) {
          held=true
          const message=div('app-refresh-prompt','New result available. Copy any unsaved inputs before reloading.')
          message.setAttribute('role','status')
          message.append(act('Load new result',()=>{
            if (!confirm('Replace your inputs with the latest result?')) return
            edited=false
            clearTimeout(timer)
            return refresh()
          },'secondary'))
          status.after(message)
        }
      }
    } catch {
      if (id!==refreshID || !box.isConnected) return
      box.removeAttribute('aria-busy')
      box.replaceChildren(act('Reconnect to the app',()=>documentView(doc)))
      return
    }
    timer=setTimeout(refresh, busy ? 900 : 20000)
  }
  const submit = async (status,values={})=>{
    if (sending || !box.isConnected) return
    if (held) return notice('Copy your unsaved inputs and load the latest result first.')
    if (edited && !['interact','clear'].includes(status) && !confirm('Discard your unsaved inputs?')) return
    clearTimeout(timer)
    refreshID++
    sending=true
    box.setAttribute('aria-busy','true')
    try {
      const digest = ['stop','clear'].includes(status) ? undefined : app.digest
      await work('run_program',{status,target:doc.id,rev:doc.rev,runId:app.id,digest,...values})
      edited=false
      sending=false
      await refresh()
    } catch(e) {
      notice(e.message)
      sending=false
      box.removeAttribute('aria-busy')
      timer=setTimeout(refresh,900)
    }
  }
  if (app.history?.length) box.append(disclosure('Run history',app.history.map(r=>when(r.at)+' · '+pretty(r.status)+' · '+r.ms+' ms').join('\n')))
  if (app.log?.length) box.append(disclosure('Run log',app.log.join('\n')))
  if (app.download && ['pdf','docx','xlsx','pptx'].includes(app.download.format)) {
    const file = app.download
    box.append(act('Save ' + file.format.toUpperCase(),()=>{
      const a = el('a')
      const bytes = Uint8Array.from(atob(file.data),c=>c.charCodeAt(0))
      a.href = URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}))
      a.download = 'Waddleby.' + file.format
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    },'secondary'))
  }
  if (app.html) {
    const frame=el('iframe','program-frame')
    frame.title=doc.title
    // The frame permits DOM access from this trusted parent only. No scripts
    // or user-supplied URLs are permitted in its own document.
    frame.setAttribute('sandbox','allow-same-origin')
    frame.onload=()=>{
      const document=frame.contentDocument
      if (!document || !document.getElementById('surface')) return
      const surface=document.getElementById('surface')
      surface.innerHTML=app.html
      surface.addEventListener('input',e=>{if(e.isTrusted) edited=true})
      document.addEventListener('click',e=>{
        const b=e.target.closest('button[data-action]')
        if(!b||!e.isTrusted||busy||(!dialog.open&&!inspector.contains(box)))return
        const data=Object.create(null)
        for(const field of surface.querySelectorAll('input[name],textarea[name],select[name]')){
          if(field.type==='radio'&&!field.checked)continue
          data[field.name]=field.type==='checkbox'?String(field.checked):field.value
        }
        submit('interact',{title:b.dataset.action,answer:JSON.stringify(data)})
      })
    }
    frame.src='/artifact.html'
    box.append(frame)
  }
  const controls=div('row-actions')
  if (!busy && app.digest) {
    const cadence=el('select')
    cadence.setAttribute('aria-label','Refresh interval')
    for(const value of ['once','quarter_hour','hourly','daily'])cadence.append(new Option(value==='quarter_hour'?'Every 15 minutes':pretty(value),value))
    cadence.value=app.cadence||'once'
    controls.append(cadence,act('Run',()=>{
      const access=app.access.join('\n')
      if ((access || cadence.value!=='once') && !confirm('Run this version '+cadence.selectedOptions[0].text.toLowerCase()+' on your server?\n'+access+'\nScheduled refreshes continue until stopped or access changes.'))return
      return submit(cadence.value)
    },'primary'))
  }
  if (busy||app.next)controls.append(act('Stop',()=>submit('stop')))
  if (app.id&&!busy) controls.append(act('Clear result',()=>{
    if(confirm('Stop refreshes and clear saved inputs and results?'))return submit('clear')
  }))
  box.append(controls,el('small','','Runs on your server. Only enter information you want saved with this tool.'))
  if (busy||app.next||app.html) timer=setTimeout(refresh,busy?900:20000)
  return box
}

export function appStudio(doc) {
  const original=doc.editableBody||doc.body
  const draft=appDrafts.get(doc.id)
  show(doc.title,'Preview uses empty inputs. Saving a new version clears saved app data, alerts and approved access.')
  const studio=div('app-studio')
  const input=el('textarea')
  input.value=draft?.text??original
  input.maxLength=16000
  input.setAttribute('aria-label','App source')
  input.spellcheck=false
  const result=div('app-preview')
  const status=el('small')
  status.setAttribute('role','status')
  const actions=div('row-actions')
  let ticket=0,timer
  const preview=async id=>{
    if (!studio.isConnected || !dialog.open || id!==ticket) return
    try {
      const page=await store.api.request('work.change',{chatId:store.owner.chatId,mode:'codex',action:'preview_program',target:doc.id,rev:doc.rev,commandId:uuid(),answer:input.value},'/work',true)
      if (id!==ticket||!studio.isConnected||!dialog.open) return
      const frame=el('iframe','program-frame')
      frame.title='Live preview with empty data'
      frame.setAttribute('sandbox','allow-same-origin')
      frame.onload=()=>{
        const surface=frame.contentDocument?.getElementById('surface')
        if (!surface) return
        surface.innerHTML=page.appPreview
        for (const control of surface.querySelectorAll('input,textarea,select,button')) control.disabled=true
      }
      frame.src='/artifact.html'
      result.replaceChildren(frame)
      result.removeAttribute('aria-busy')
    } catch (error) {
      if (id===ticket) {
        result.textContent='Preview unavailable. '+error.message+' Check that your code handles empty data.'
        result.append(act('Retry preview',()=>preview(++ticket),'secondary'))
        result.removeAttribute('aria-busy')
      }
    }
  }
  const base=draft?.rev??doc.rev
  const save=act('Save version',async()=>{
    if (input.value===original) return
    if (base!==doc.rev && !confirm('Your draft started from version '+base+'. Save it over version '+doc.rev+'?')) return
    input.readOnly=true
    try {
      await work('edit_document',{target:doc.id,rev:doc.rev,title:doc.title,answer:input.value})
      if (appDrafts.get(doc.id)?.text===input.value) appDrafts.delete(doc.id)
      if (studio.isConnected&&dialog.open) await documentView(doc)
    } catch (e) {
      status.textContent='Draft kept in this tab. Check the latest version before retrying.'
      throw e
    } finally { input.readOnly=false }
  },'primary')
  const discard=act('Discard draft',()=>{
    if (input.readOnly || !confirm('Discard your unsaved changes?')) return
    appDrafts.delete(doc.id)
    appStudio(doc)
  })
  const update=()=>{
    const changed=input.value!==original
    discard.hidden=!changed
    save.disabled=!changed||!input.value.trim()
    if (changed) appDrafts.set(doc.id,{text:input.value,rev:base})
    else appDrafts.delete(doc.id)
    status.textContent=changed?'Unsaved changes from version '+base+' · Kept in this tab only':'Editing version '+doc.rev
    clearTimeout(timer)
    result.setAttribute('aria-busy','true')
    const id=++ticket
    timer=setTimeout(()=>preview(id),550)
  }
  input.oninput=update
  const source=div('app-source')
  source.append(el('strong','','Source'),input)
  const output=div('app-output')
  output.append(el('strong','','Preview · Read only'),result)
  studio.append(source,output)
  actions.append(status,discard,save)
  editor.append(studio,actions)
  update()
  input.focus()
}

export function dockApp(doc) {
  if ((store.topic||store.page.chatId)!==doc.topicId || store.section!=='chat') return
  const first=inspector.hidden
  store.appDock=doc
  inspector.hidden=false
  inspector.classList.add('app-dock')
  inspector.setAttribute('aria-label','App · '+doc.title)
  const bar=div('dock-bar')
  const close=symbol('close','Close app',closeInspector)
  bar.append(el('strong','',doc.title),act('Edit',()=>appStudio(doc)),close)
  const body=div('inspector-body')
  body.append(renderProgram(doc))
  const revise=act('Ask '+store.ws.identity.name+' to revise',()=>{
    const d=draft()
    if (d.text || d.sending || d.quote || d.file) return notice('Finish your existing chat draft first.')
    d.text='Update the app '+JSON.stringify(doc.title)+' (version '+doc.rev+'). Here’s what I’d like to change.\n'
    if (compact.matches) closeInspector()
    composer()
    $('#compose-text')?.focus()
  },'secondary')
  revise.disabled=!!store.ws.topics.find(t=>t.id===store.topic)?.archived
  inspector.replaceChildren(bar,body,revise)
  positionInspector()
  if (first) close.focus()
}

export async function syncDock() {
  const current=store.appDock
  const meta=list(store.ws.documents).find(d=>d.id===current.id&&d.topicId===(store.topic||store.page.chatId))
  if (!meta?.interactive) return closeInspector()
  if (current.rev===meta.rev && !!meta.pinnedApp===!!current.pinnedApp && !!meta.appAlerts===!!current.appAlerts && !inspector.hidden) return
  try {
    const {document: latest}=await store.api.request('document.get',{id:current.id},'/documents/'+current.id)
    if (store.appDock!==current) return
    if (!latest.program) return closeInspector()
    dockApp(latest)
  } catch {
    if (store.appDock===current) { closeInspector(); notice('Couldn’t load the updated app. Reopen it from Artifacts.') }
  }
}
