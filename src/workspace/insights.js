// Who and what the assistant connected, with the evidence and a way to correct it.
import { dialog, editor } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty, when } from '../ui/format'
import { act, div, item, show } from './parts'
import { store } from './store'
import { work } from './sync'
import { topicName } from './topics'

const unfolded = new Set()
let drawn = ''
/** People, relationships and grouped updates. Drawn again only when they changed, so a search keeps its text. */
export function insights() {
  const box = $('#insights')
  if (!box || !store.ws) return
  const { people, knowledge, matterNodes, reports: seen } = store.ws, state = JSON.stringify([people, knowledge, matterNodes, seen])
  if (box.childElementCount && state === drawn) return
  drawn = state
  box.replaceChildren()
  function group(title, count, build) {
    const fold = el('details', 'activity-section'), rows = div('activity-rows')
    fold.open = unfolded.has(title)
    fold.ontoggle = () => {
      if (fold.isConnected) unfolded[fold.open ? 'add' : 'delete'](title)
    }
    fold.append(el('summary', '', title + ' · ' + count), rows)
    build(rows)
    box.append(fold)
  }
  const contacts = list(store.ws.people)
  if (contacts.length) group('People', contacts.length, rows => {
    const search=el('input')
    search.type='search'
    search.placeholder='Search names, organizations or accounts'
    const results=div('relationship-list')
    const open=p=>{
      show(p.name, p.organization || 'Linked contact')
      item(editor,'Accounts',p.identities.join(' · '))
      const field=el('input')
      field.placeholder='Preferences or context for Pip'
      field.maxLength=320
      field.value=p.note||''
      const save=act('Save note',async()=>{
        await work('contact_note',{target:p.id,rev:p.rev,answer:field.value.trim() || undefined})
        dialog.close()
      },'secondary')
      const bar=div('source-controls')
      bar.append(field,save)
      editor.append(el('strong','','Private note'),bar)
      for(const kind of ['You owe','Waiting for','Follow-up','Invitation','Invited · recap','Conversation']){
        const facts=p.activity.filter(x=>x.kind===kind)
        if (!facts.length) continue
        editor.append(el('strong','',kind))
        for (const fact of facts) item(editor,fact.detail,'')
      }
    }
    const render=()=>{
      results.replaceChildren()
      for(const p of contacts.filter(p=>[p.name,p.organization,...p.identities].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())))
        item(results,p.name,[p.organization,p.identities[0]].filter(Boolean).join(' · '),()=>open(p))
    }
    rows.append(search,results)
    search.oninput=render
    render()
  })
  const edges = list(store.ws.knowledge)
  if (edges.length) group('Relationships',edges.length, rows => {
    const label = edge => [edge.subject,edge.relation,edge.object].join(' · ')
    const browse = (edge) => {
      show(edge.correction || label(edge), topicName(edge.topicId) + ' · ' + pretty(edge.certainty) + ' · ' + when(edge.observed))
      if (edge.correction) item(editor,'Original',label(edge))
      item(editor,'Evidence',edge.proof)
      const input = el('input')
      input.maxLength = 240
      input.placeholder = 'Describe the correct relationship'
      input.value = edge.correction || ''
      const change = async status => {
        await work('relationship_feedback',{target:edge.id,rev:edge.rev,status,answer:status==='correct' ? input.value.trim() : undefined})
        dialog.close()
      }
      const controls = div('row-actions')
      controls.append(act('Save correction',()=>change('correct'),'primary'))
      if (edge.correction || edge.hidden) controls.append(act('Undo',()=>change('undo')))
      else controls.append(act('Hide',()=>change('hide')))
      editor.append(input,controls)
      const adjacent = edges.filter(x=>x.id!==edge.id && !x.hidden && [x.src,x.dst].some(k=>k===edge.src || k===edge.dst))
      if (adjacent.length) editor.append(el('strong','','Related'))
      for (const other of adjacent) item(editor,other.correction||label(other),topicName(other.topicId),()=>browse(other))
    }
    const search=el('input')
    search.type='search'
    search.placeholder='Search people, projects and evidence'
    const results=div('relationship-list')
    const render=()=>{
      results.replaceChildren()
      for(const e of edges.filter(e=>[label(e),e.proof,e.correction,topicName(e.topicId)].join(' ').toLowerCase().includes(search.value.toLowerCase())))
        item(results,e.correction||label(e),[topicName(e.topicId),e.hidden?'Hidden':pretty(e.certainty),when(e.observed)].join(' · '),()=>browse(e))
    }
    search.oninput=render
    rows.append(search,results)
    render()
  })
  const nodes = list(store.ws.matterNodes), reports = list(store.ws.reports)
  const origin = n => n.source + ' · ' + n.ref
  const title = n => n.label || n.ref
  function inspect(members, history, heading) {
    const first = members[0]
    show(heading, topicName(first.topicId) + ' · ' + history.length + (history.length === 1 ? ' report' : ' reports'))
    if (first.kind === 'person') {
      const projects = nodes.filter(n => history.some(r => r.issue === n.id)).map(title)
      const detail = (label, values) => {
        if (values.length) item(editor, label, [...new Set(values)].join(' · '))
      }
      detail('Relationship', [members.some(n => n.priority) && 'Priority contact', members.some(n => n.linked) && 'Linked through Contacts'].filter(Boolean))
      detail('Shared work', projects)
      detail('Also involved', members.flatMap(n => list(n.related)))
      detail('Open commitments', members.flatMap(n => list(n.promises)))
    }
    for (const n of members) {
      const change = async (status, extra = {}) => {
        await work('matter_node', {target:n.id, rev:n.rev, status, ...extra})
        dialog.close()
      }
      const fold = el('details', 'source-edit')
      fold.append(el('summary', '', origin(n)))
      const label = el('input')
      label.value = n.label
      label.maxLength = 100
      label.placeholder = n.kind === 'issue' ? 'Project or issue name' : 'Name or role'
      label.setAttribute('aria-label', label.placeholder)
      const controls = div('source-controls')
      controls.append(label, act('Save', () => change('label', {title:label.value.trim()})))
      fold.append(controls)
      const peers = nodes.filter(p => p.topicId === n.topicId && p.kind === n.kind && p.cluster !== n.cluster)
      if (peers.length) {
        const select = el('select')
        select.setAttribute('aria-label','Link with')
        select.append(new Option('Link with…',''))
        for (const p of peers) select.append(new Option((p.label ? p.label + ' · ' : '') + origin(p), p.id))
        const link = act('Link', () => {
          const p = peers.find(p => p.id === select.value)
          if (p && confirm('Show reports for ' + origin(n) + ' and ' + origin(p) + ' together? You can separate them later.')) return change('link', {answer:p.id})
        })
        link.disabled = true
        select.onchange = () => { link.disabled = !select.value }
        const row = div('source-controls')
        row.append(select,link)
        fold.append(row)
      }
      if (members.length > 1 || !n.independent) fold.append(act(members.length > 1 ? 'Separate' : 'Keep separate', () => change('separate')))
      editor.append(fold)
    }
    for (const r of history) {
      const refs = nodes.filter(n => n.id === r.issue || n.id === r.person)
      item(editor, r.summary, [when(r.at), pretty(r.phase), refs[0]?.source, ...refs.map(title), r.duplicate && 'Repeat'].filter(Boolean).join(' · '))
    }
  }
  for (const [kind, label] of [['issue','Ongoing matters'],['person','People by topic']]) {
    const clusters = new Map()
    for (const r of reports) {
      const n = nodes.find(n => n.id === r[kind])
      if (!n) continue
      if (!clusters.has(n.cluster)) clusters.set(n.cluster, [])
      clusters.get(n.cluster).push(r)
    }
    if (!clusters.size) continue
    group(label, clusters.size, rows => {
      for (const [key, history] of clusters) {
        const members = nodes.filter(n => n.cluster === key)
        const first = members[0], latest = history[0]
        const heading = title(members.find(n => n.label) || first)
        const detail = [topicName(first.topicId), pretty(latest.phase), latest.summary].join(' · ')
        item(rows, heading, detail, () => inspect(members,history,heading))
      }
    })
  }
}
