import { http } from '../api/wire'
import { savedLinks } from '../settings/links'
import { openLab } from '../settings/navigation'
import { drawPace } from '../settings/pace'
import { editor } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty, when, workOf } from '../ui/format'
import { insights } from './insights'
import { decisionLab } from './lab'
import { act, disclosure, div, item, show } from './parts'
import { basis, costLabel, estimate } from './prices'
import { store } from './store'
import { draw, work } from './sync'
import { topicName } from './topics'

let preferenceLoad = 0
export function preferences(key) {
  store.preference = key
  const request = ++preferenceLoad
  const pane = $('#utility'),
    actions = $('#pane-tools')
  if (key === 'decisions' && store.page) return decisionLab(pane, actions)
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
  item(content, 'Decision Lab', 'Compare what screening voted with what was decided', openLab)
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
  // Older runs keep the names that these had before they became prompts.
  const kinds = { connector_write: 'Approval', ask_permission: 'Permission', booking_draft: 'Booking draft', approval: 'Approval', ask_feedback: 'Question' }
  const name = a => kinds[a.kind] ?? pretty(a.kind)
  const progress = runs.filter(a => a.state === 'running' && !['task','research','morning','meeting'].includes(a.kind))
  function runRow(parent,a) {
    const fields = a.details || {}
    const detail = [topicName(a.topicId),when(a.startedAt),fields.reason && pretty(fields.reason),...list(fields.actions).map(pretty)].filter(Boolean)
    item(parent, name(a) + ' · ' + pretty(a.state),detail.join(' · '),() => {
      show(name(a),detail.join(' · '))
      editor.append(disclosure('Run details',fields.role ? {...fields,role:workOf(fields.role)} : fields))
    })
  }
  const count = briefs.length + progress.length
  group('In progress',count,rows => {
    if (!count) rows.append(el('small','','Nothing running'))
    for (const b of briefs) item(rows, b.kind === 'morning' ? 'Morning brief' : 'Meeting preparation',topicName(b.topicId))
    for (const a of progress) runRow(rows,a)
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
    const agents = list(usage.agents), sum = estimate(agents), cost = costLabel(sum, 2)
    item(content, 'Usage · Last 7 days', [total.calls+(total.calls===1?' call':' calls'), total.tokens.toLocaleString()+' tokens', cost].filter(Boolean).join(' · '),()=>{
      show('Usage',cost ? basis+(sum.priced<sum.calls?' Calls without a price aren’t included.':'') : '')
      for(const a of agents) item(editor,a.model+' · '+a.tier,a.totals.tokens.toLocaleString()+' tokens · '+(costLabel(estimate([a]),4)||'No price'))
      if (!usage.agents?.length) for (const row of list(usage.models)) item(editor,row.name,row.calls+' calls · '+row.tokens.toLocaleString()+' tokens')
    })
  }
  const decisions=runs.filter(a=>['connector_event','connector_write','ask_permission','ask_feedback','booking_draft','decision','approval'].includes(a.kind)||a.details?.actions?.length)
  if (decisions.length) group('Decisions and actions',decisions.length,rows=>decisions.forEach(a=>runRow(rows,a)))
  group('Recent activity',runs.length,rows=>runs.forEach(a=>runRow(rows,a)))
}
