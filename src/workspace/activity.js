import { http } from '../api/wire'
import { savedLinks } from '../settings/links'
import { drawPace } from '../settings/pace'
import { tools } from '../settings/services'
import { dialog, editor } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty, when } from '../ui/format'
import { documentView } from './documents'
import { act, disclosure, div, item, show } from './parts'
import { pending, requestView } from './requests'
import { reviewRoutine, scheduleView } from './schedules'
import { store } from './store'
import { draw, work } from './sync'
import { commitmentRows, taskRows } from './tasks'
import { topicName } from './topics'

let preferenceLoad = 0
export function preferences(key) {
  store.preference = key
  const request = ++preferenceLoad
  const pane = $('#utility'),
    actions = $('#pane-tools')
  pane.replaceChildren()
  actions.replaceChildren()
  if (key === 'links') return savedLinks()
  if (!key) return
  if (!store.page) {
    pane.append(el('p', '', 'Loading…'))
    return
  }
  if (key === 'day') drawPace()
  if (key === 'day')
    actions.append(
      act(store.ws.paused ? 'Resume background work' : 'Pause background work', async () => {
        if (confirm(store.ws.paused ? 'Resume background work?' : 'Pause background work across devices?'))
          await work(store.ws.paused ? 'resume' : 'pause')
      }),
    )
  if (key === 'activity') {
    pane.append(el('p', '', 'Loading activity…'))
    Promise.all([store.api.request('activity.list', {}, '/activity'), http('/usage?days=7')])
      .then(([log, report]) => {
        if (preferenceLoad !== request) return
        pane.replaceChildren()
        activityView(pane, actions, log.activity, report.usage)
      })
      .catch(() => {
        if (preferenceLoad === request)
          pane.replaceChildren(el('p', '', 'Couldn’t load activity. Try Refresh.'))
      })
  }
}

function activityInsights(group) {
  const ideas = list(store.ws.routineIdeas)
  if (ideas.length) group('Suggested routines', ideas.length, rows => {
    for (const idea of ideas) item(rows, idea.detail, [pretty(idea.cadence), topicName(idea.topicId), 'Review'].join(' · '), () => reviewRoutine(idea))
  })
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

const activityOpen = new Set(['In progress','Needs you','Suggested routines'])
function activityView(content, toolbar, activity, usage) {
  toolbar.append(act('Outcomes', async () => {
    const {lab} = await store.api.request('lab.review', {days:7}, '/lab?days=7')
    if (!toolbar.isConnected) return
    show('Outcomes over time', 'Last 7 days compared with the previous 7 days across active conversations.')
    const trends = list(lab.feedback?.trends)
    for (const trend of trends) item(editor, trend.kind, trend.current + ' · previously ' + trend.previous)
    if (!trends.length) editor.append(el('p', '', 'No feedback or workflow outcomes in either period yet.'))
    editor.append(el('small', '', 'Undoing feedback or removing evidence can change these counts.'))
  }, 'inline-link'))
  const toggle = el('label', 'debug-choice', 'Debug messages')
  const box = el('input')
  box.type = 'checkbox'
  box.checked = store.debug
  box.onchange = () => {
    store.debug = box.checked
    try {
      localStorage.setItem('waddleby.debugMessages', String(store.debug))
    } catch { /* Keep the current tab's choice. */ }
    draw()
  }
  toggle.prepend(box)
  toolbar.append(toggle)
  toolbar.append(act(store.ws.paused ? 'Resume' : 'Pause', () => {
    if (confirm((store.ws.paused ? 'Resume' : 'Pause') + ' background work across devices?')) return work(store.ws.paused ? 'resume' : 'pause')
  }))
  function group(title, count, build) {
    const fold = el('details','activity-section')
    fold.open = activityOpen.has(title)
    fold.ontoggle = () => {
      if (fold.isConnected) activityOpen[fold.open ? 'add' : 'delete'](title)
    }
    const rows = div('activity-rows')
    fold.append(el('summary','',title + ' · ' + count),rows)
    build(rows)
    content.append(fold)
  }
  const jobs = list(store.ws.schedules)
  const active = jobs.filter(v => v.running || v.kind === 'research')
  const later = jobs.filter(v => !active.includes(v))
  const tasks = store.ws.tasks.filter(t => ['queued','running'].includes(t.state))
  const briefs = list(store.ws.activeBriefs)
  const plans = list(store.ws.briefPlans)
  const changes = list(store.ws.attention?.learned)
  const waiting = list(store.ws.commitments).filter(c => ['waiting','due'].includes(c.state))
  const ratings = list(store.ws.researchRatings)
  if (ratings.length) group('Research feedback',ratings.length,rows=>{
    for(const r of ratings) {
      const row = item(rows,r.detail,topicName(r.topicId) + (r.brief ? ' · One focused check. Routine results go to your brief.' : ''))
      const rate = status => work('rate_research',{target:r.id,rev:r.rev,status})
      if (r.rating) row.append(act('Undo '+pretty(r.rating),()=>rate('reset')))
      else row.append(act('Helpful',()=>rate('helpful')),act('Not useful',()=>rate('dismissed')))
    }
  })
  const runs = activity.items || []
  const progress = runs.filter(a => a.state === 'running' && !['task','research','morning','meeting'].includes(a.kind))
  function runRow(parent,a) {
    const fields = a.details || {}
    const detail = [topicName(a.topicId),when(a.startedAt),fields.reason && pretty(fields.reason),...list(fields.actions).map(pretty)].filter(Boolean)
    item(parent, pretty(a.kind) + ' · ' + pretty(a.state),detail.join(' · '),() => {
      show(pretty(a.kind),detail.join(' · '))
      editor.append(disclosure('Run details',fields))
    })
  }
  const count = active.length + tasks.length + briefs.length + progress.length
  group('In progress',count,rows => {
    if (!count) rows.append(el('small','','Nothing running'))
    for (const b of briefs) item(rows, b.kind === 'morning' ? 'Morning brief' : 'Meeting preparation',topicName(b.topicId))
    for (const job of active) item(rows,job.detail,topicName(job.topicId) + (job.running ? ' · Running' : ' · Queued'),()=>scheduleView(job))
    taskRows(rows,tasks)
    for (const a of progress) runRow(rows,a)
  })
  const programs = list(store.ws.programs)
  if (programs.length) group('Background tools',programs.length, rows=>{
    for (const doc of programs) {
      const p=doc.program
      item(rows,doc.title,[topicName(doc.topicId),pretty(p.status),p.next && when(p.next)].filter(Boolean).join(' · '),()=>documentView(doc))
    }
  })
  activityInsights(group)
  group('Scheduled',plans.length+later.length,rows=>{
    if (!plans.length && !later.length) rows.append(el('small','','No schedules yet'))
    for (const plan of plans) {
      const row=item(rows,plan.title,topicName(plan.topicId)+' · '+(plan.nextAt ? when(plan.nextAt) : 'Paused'),()=> {
        show(plan.title)
        editor.append(disclosure('Routine details',plan))
      })
      row.append(act(plan.nextAt ? 'Pause' : 'Resume',()=>work('brief_status',{target:plan.id,rev:plan.rev,status:plan.nextAt?'pause':'resume'})))
    }
    for (const job of later) item(rows,job.detail,topicName(job.topicId)+' · '+when(job.dueAt),()=>scheduleView(job))
  })
  if (waiting.length) group('Commitments',waiting.length,rows=>commitmentRows(rows,waiting))
  const requests=pending(), reviews=tools.reviews()
  if (requests.length || reviews.length) group('Needs you',requests.length+reviews.length,rows=>{
    rows.append(...reviews)
    for (const r of requests) item(rows,r.presentation?.prompt || r.proposal.detail || pretty(r.proposal.tool),topicName(r.topicId),()=>requestView(r))
  })
  if (changes.length) group('Learned preferences',changes.length,rows=>{
    for(const change of changes) item(rows,change.text,pretty(change.kind)).append(act('Undo',()=>work('undo_adaptation',{target:change.id})))
  })
  const total=usage?.total
  if (total) {
    const costs = list(usage.agents).map(agent => {
      const {model,tier,totals:r} = agent
      const rate = {'gpt-6.3-astra':8,'gpt-6.2-astra':8,'gpt-6.2-sol':2}[model]
      const factor = {default:1,standard:1,fast:2,priority:2,ultrafast:model === 'gpt-6.3-astra' ? null : agent.promotional ? 3 : 6}[tier||'default']
      if (!rate || !factor || !r.detailed || r.calls !== r.detailed) return null
      return rate*factor*(r.uncached+r.cached/20+5*r.output)/1000000
    })
    const cost = costs.length && costs.every(Number.isFinite) ? ' · ≈ US$'+costs.reduce((a,b)=>a+b,0).toFixed(2) : ''
    item(content, 'Usage · Last 7 days', total.calls+(total.calls===1?' call · ':' calls · ')+total.tokens.toLocaleString()+' tokens'+cost,()=>{
      show('Usage','Estimated at published API rates. Plan spending may differ.')
      for(const [i,a] of list(usage.agents).entries()) item(editor,a.model+' · '+a.tier,a.totals.tokens.toLocaleString()+' tokens · '+(costs[i]==null?'Cost unavailable':'≈ US$'+costs[i].toFixed(4)))
      if (!usage.agents?.length) for (const row of list(usage.models)) item(editor,row.name,row.calls+' calls · '+row.tokens.toLocaleString()+' tokens')
    })
  }
  const decisions=runs.filter(a=>['connector_event','connector_write','ask_permission','ask_feedback','booking_draft','decision','approval'].includes(a.kind)||a.details?.actions?.length)
  if (decisions.length) group('Decisions and actions',decisions.length,rows=>decisions.forEach(a=>runRow(rows,a)))
  group('Recent activity',runs.length,rows=>runs.forEach(a=>runRow(rows,a)))
}
