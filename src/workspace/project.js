// Project goals and multi-step workflows in the conversation inspector.
import { dialog, editor, notice } from '../ui/dialog'
import { el } from '../ui/dom'
import { list, pretty, when } from '../ui/format'
import { act, div, entry, item, show } from './parts'
import { store } from './store'
import { work } from './sync'

export function projectPanel(panel, project) {
  const id = project.id
  const heading = (label) => panel.append(el('h2', '', label))
  const hint = (text) => panel.append(el('p', 'inspector-hint', text))
  heading('Workflow')
  workflow(panel, project, hint)
  heading('Project goal')
  const goal = project.managedGoal
  const review = list(store.ws.reviews).find(r => r.topicId === id && !r.dismissed && !r.stale)
  const edit = () => {
    entry('What should ' + store.ws.identity.name + ' work toward?',goal || project.goal || '',title =>
      work('manage_project',{target:id,rev:project.rev,title,status:'start'}))
    editor.querySelector('input').maxLength = 240
    editor.querySelector('.primary').textContent = 'Start managing'
    editor.querySelector('.primary').before(el('small','','Prepare milestones and private drafts as the project changes. External actions still require approval.'))
  }
  if (goal) {
    item(panel,goal,project.managedPaused || store.ws.paused || store.ws.initiative === 'Quiet' ? 'Paused' : [project.blocker, (project.completedCount || 0) + ' of ' + (project.taskCount || 0) + ' tasks complete'].filter(Boolean).join(' · '),edit)
    if (review?.preparation) item(panel,'Prepared for review',review.preparation,()=>show('Prepared for review',review.preparation))
    panel.append(act(project.managedPaused ? 'Resume' : 'Pause',()=>work('manage_project',{target:id,rev:project.rev,status:project.managedPaused?'resume':'pause'}),'inline-link'))
    if (!project.managedPaused) {
      if (review?.next) hint('Next review · '+when(review.next))
      panel.append(act('Delegate research…',()=>{
        entry('Public research question','',title=>work('manage_project',{target:id,rev:project.rev,title,status:'research'}))
        editor.querySelector('input').maxLength=240
        editor.querySelector('.primary').textContent='Research once'
        editor.querySelector('.primary').before(el('small','','This question may be sent to search providers. Leave out private details and confidential project information.'))
      },'inline-link'))
    }
    panel.append(act('Stop managing',()=>work('manage_project',{target:id,rev:project.rev,status:'stop'}),'inline-link'))
  } else panel.append(act('Set a goal',edit,'inline-link'))
}

function workflow(panel, project, hint) {
  const id = project.id
  const chain=list(store.ws.workflows).find(w=>w.topicId===id)
  const proposed=chain?.state==='draft'
  const activeChain=chain && ['paused','preparing','review','needs input','interrupted'].includes(chain.state)
  if(chain) {
    chain.steps.forEach((step,index)=>{
      const state=chain.state==='completed'||index<chain.current?'Completed':index===chain.current?pretty(chain.state):'Waiting'
      item(panel,(index+1)+'. '+step.detail,[state,step.label,pretty(step.tool),step.taskId&&'Completes a task'].filter(Boolean).join(' · '))
    })
  }
  if(proposed) panel.append(act('Discard draft',()=>work('workflow',{target:chain.id,rev:chain.rev,status:'stop'}),'inline-link'))
  if (activeChain) {
    if (['needs input','interrupted'].includes(chain.state) && chain.steps[chain.current]) {
      panel.append(act('Revise step…',()=>{
        entry('Revise step '+(chain.current+1),chain.steps[chain.current].detail,answer=>
          work('workflow',{target:chain.id,rev:chain.rev,status:'revise',answer}))
        editor.querySelector('input').maxLength=320
        editor.querySelector('.primary').textContent='Prepare again'
        editor.querySelector('.primary').before(el('small','',chain.steps[chain.current].label+' · Up to 320 characters. A new review is required.'))
      },'inline-link'))
    }
    if(['review','paused'].includes(chain.state)) {
      panel.append(act(chain.state==='paused'?'Resume':'Pause',()=>work('workflow',{target:chain.id,rev:chain.rev,status:chain.state==='paused'?'resume':'pause'}),'inline-link'))
      hint('Pausing withdraws this review. Resuming prepares a new one.')
    }
    panel.append(act('Stop workflow',()=>work('workflow',{target:chain.id,rev:chain.rev,status:'stop'}),'inline-link'))
    hint('Stopping prevents further approvals. Actions already submitted may still complete.')
  } else panel.append(act(proposed ? 'Review plan…' : 'New workflow…', () => editWorkflow(project, proposed ? chain : null), 'inline-link'))
}

// `draft` is a plan Pip proposed. Without one the owner starts a new workflow.
async function editWorkflow(project, draft) {
  const id = project.id
  const {apps}=await store.api.request('apps.list',{},'/apps')
  const options=apps.items.flatMap(a=>list(a.actions).map(tool=>({account:a.id,revision:a.revision,tool,write:list(a.writes).includes(tool),label:[a.title,a.label,pretty(tool)].join(' · ')})))
  show(draft?'Review workflow':'New workflow','Each step waits for your approval and confirmation from the app. Later steps can use earlier results.')
  if(!options.length){editor.append(el('p','','Allow an app action in Settings → Connectors.'));return}
  const tasks=store.ws.tasks.filter(t=>t.topicId===id&&t.state==='open')
  const steps=draft?draft.steps.map(s=>{
    const at=options.findIndex(o=>o.account===s.account && o.tool===s.tool && o.revision===s.revision)
    return {detail:s.detail,choice:at<0?'':String(at)}
  }):tasks.length>1?tasks.slice(0,6).map(t=>({task:t,detail:t.title})):[{},{}]
  if(draft && steps.some(s=>s.choice==='')) editor.append(el('p','','An account or action changed. Select it again before starting.'))
  const form=div('workflow-steps')
  const add=act('Add step',()=>{if(steps.length<6)steps.push({});render()},'inline-link')
  const start=act('Start workflow',async()=>{
    const answer=JSON.stringify(steps.map(s=>{
      const {account,revision,tool,write}=options[s.choice]
      const binding = write && s.complete && s.task ? {taskId:s.task.id,taskRev:s.task.rev} : {}
      return {account,revision,tool,detail:s.detail.trim(),...binding}
    }))
    if(new TextEncoder().encode(answer).length>4096)return notice('Shorten the steps before starting.')
    await work('workflow',draft?{status:'accept',target:draft.id,rev:draft.rev,answer}:{status:'start',target:id,rev:project.rev,answer})
    dialog.close()
  },'primary')
  const validate=()=>{
    add.disabled=steps.length>=6
    start.disabled=steps.some(s=>!s.detail?.trim()||!options[s.choice]||Array.from(s.detail).length>320)
  }
  const render=()=>{
    form.replaceChildren()
    steps.forEach((s,i)=>{
      const choice=el('select')
      choice.setAttribute('aria-label','Action for step '+(i+1))
      choice.append(new Option('Choose an account and action',''))
      options.forEach((o,n)=>choice.append(new Option(o.label,n)))
      choice.value=s.choice??''
      const task=el('select')
      task.setAttribute('aria-label','Task for step '+(i+1))
      task.append(new Option('No linked task',''))
      for(const t of tasks) task.append(new Option(t.title,t.id))
      task.value=s.task?.id??''
      task.hidden=!tasks.length||!options[s.choice]?.write
      const link=el('label','workflow-complete')
      const mark=el('input')
      mark.type='checkbox'
      mark.checked=!!s.complete
      mark.onchange=()=>{s.complete=mark.checked}
      link.append(mark,document.createTextNode('Mark task complete after the app confirms this change'))
      link.hidden=!s.task||task.hidden
      task.onchange=()=>{
        s.task=tasks.find(t=>t.id===task.value)
        s.complete=mark.checked=false
        link.hidden=!s.task||task.hidden
      }
      choice.onchange=()=>{
        s.choice=choice.value
        s.complete=mark.checked=false
        task.hidden=!tasks.length||!options[s.choice]?.write
        link.hidden=!s.task||task.hidden
        validate()
      }
      const detail=el('input')
      detail.placeholder='What should happen?'
      detail.setAttribute('aria-label','Instructions for step '+(i+1))
      detail.maxLength=320
      detail.value=s.detail||''
      detail.oninput=()=>{s.detail=detail.value;validate()}
      const header=div('row-actions')
      header.append(el('strong','','Step '+(i+1)))
      if(i>0)header.append(act('Move up',()=>{[steps[i-1],steps[i]]=[steps[i],steps[i-1]];render()},'inline-link'))
      if(steps.length>2)header.append(act('Remove',()=>{steps.splice(i,1);render()},'inline-link'))
      form.append(header,choice,detail,task,link)
    })
    validate()
  }
  render()
  const actions = div('row-actions')
  actions.append(add,start)
  editor.append(form,actions)
}
