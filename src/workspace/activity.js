import { http } from '../api/wire'
import { savedLinks } from '../settings/links'
import { drawPace } from '../settings/pace'
import { editor } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty, when } from '../ui/format'
import { documentView } from './documents'
import { insights } from './insights'
import { act, disclosure, div, item, show } from './parts'
import { store } from './store'
import { draw, work } from './sync'
import { topicName } from './topics'

let preferenceLoad = 0
export function preferences(key) {
  store.preference = key
  const request = ++preferenceLoad
  const pane = $('#utility'),
    actions = $('#pane-tools')
  pane.replaceChildren()
  actions.replaceChildren()
  if (key === 'links') {
    savedLinks()
    return insights()
  }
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

const activityOpen = new Set(['In progress'])
function activityView(content, toolbar, activity, usage) {
  toolbar.append(act('Outcomes', async () => {
    const {lab} = await store.api.request('lab.review', {days:7}, '/lab?days=7')
    if (!toolbar.isConnected) return
    show('Outcomes over time', 'Last 7 days compared with the 7 before')
    const trends = list(lab.feedback?.trends)
    for (const trend of trends) item(editor, trend.kind, trend.current + ' · previously ' + trend.previous)
    if (!trends.length) editor.append(el('p', '', 'Nothing to compare yet'))
    editor.append(el('small', '', 'Counts change when you undo feedback.'))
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
  const briefs = list(store.ws.activeBriefs)
  const plans = list(store.ws.briefPlans)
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
  const count = briefs.length + progress.length
  group('In progress',count,rows => {
    if (!count) rows.append(el('small','','Nothing running'))
    for (const b of briefs) item(rows, b.kind === 'morning' ? 'Morning brief' : 'Meeting preparation',topicName(b.topicId))
    for (const a of progress) runRow(rows,a)
  })
  const programs = list(store.ws.programs)
  if (programs.length) group('Background tools',programs.length, rows=>{
    for (const doc of programs) {
      const p=doc.program
      item(rows,doc.title,[topicName(doc.topicId),pretty(p.status),p.next && when(p.next)].filter(Boolean).join(' · '),()=>documentView(doc))
    }
  })
  if (plans.length) group('Briefs',plans.length,rows=>{
    for (const plan of plans) {
      const row=item(rows,plan.title,topicName(plan.topicId)+' · '+(plan.nextAt ? when(plan.nextAt) : 'Paused'),()=> {
        show(plan.title)
        editor.append(disclosure('Routine details',plan))
      })
      row.append(act(plan.nextAt ? 'Pause' : 'Resume',()=>work('brief_status',{target:plan.id,rev:plan.rev,status:plan.nextAt?'pause':'resume'})))
    }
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
      show('Usage','Estimated from API prices. Your plan may cost less.')
      for(const [i,a] of list(usage.agents).entries()) item(editor,a.model+' · '+a.tier,a.totals.tokens.toLocaleString()+' tokens · '+(costs[i]==null?'Cost unavailable':'≈ US$'+costs[i].toFixed(4)))
      if (!usage.agents?.length) for (const row of list(usage.models)) item(editor,row.name,row.calls+' calls · '+row.tokens.toLocaleString()+' tokens')
    })
  }
  const decisions=runs.filter(a=>['connector_event','connector_write','ask_permission','ask_feedback','booking_draft','decision','approval'].includes(a.kind)||a.details?.actions?.length)
  if (decisions.length) group('Decisions and actions',decisions.length,rows=>decisions.forEach(a=>runRow(rows,a)))
  group('Recent activity',runs.length,rows=>runs.forEach(a=>runRow(rows,a)))
}
