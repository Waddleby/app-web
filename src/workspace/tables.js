import { dialog, editor, notice } from '../ui/dialog'
import { button, el } from '../ui/dom'
import { documentView } from './documents'
import { act, div, show } from './parts'
import { work } from './sync'

export function exploreTable(doc, sheet) {
  const rows = sheet.rows.map(row => row.slice())
  const original = doc.editableBody || doc.body
  const changed = new Set()
  show(doc.title, 'Version ' + doc.rev + ' · Sorting and filtering only change this view.')
  const search = el('input')
  search.type = 'search'
  search.placeholder = 'Filter rows'
  search.setAttribute('aria-label', 'Filter rows')
  const viewport = div('sheet-window')
  const grid = el('table', 'artifact-table')
  const header = grid.createTHead().insertRow()
  const body = grid.createTBody(), totals = grid.createTFoot().insertRow()
  const feedback = el('small')
  const close = editor.querySelector('.detail-close')
  const leave = e => {
    if (changed.size && !confirm('Discard unsaved table changes?')) { e.preventDefault(); e.stopImmediatePropagation() }
  }
  close.addEventListener('click', leave, true)
  dialog.addEventListener('cancel',leave)
  dialog.addEventListener('close',()=>dialog.removeEventListener('cancel',leave),{once:true})
  const save = act('Save version',async () => {
    const lines = original.split('\n')
    for (const r of changed) {
      if (rows[r].some(cell => /[|\\\r\n]/.test(cell))) throw Error('Use the Markdown editor for pipes and backslashes.')
      lines[sheet.first + r] = '| ' + rows[r].join(' | ') + ' |'
    }
    await work('edit_document',{target:doc.id,rev:doc.rev,title:doc.title,answer:lines.join('\n')})
    changed.clear()
    await documentView(doc)
  },'primary')
  let sort = -1, direction = 1
  const number = v => /^-?\d{1,12}(?:\.\d{1,6})?$/.test(v)
  function recalc(ids) {
    save.disabled = !changed.size
    feedback.textContent = ids.length + ' visible rows' + (changed.size ? ' · ' + changed.size + ' edited' : '')
    totals.replaceChildren()
    for (let c=0; c<sheet.header.length; c++) {
      const cell = totals.insertCell()
      const values = ids.map(r=>rows[r][c])
      if (!ids.length || !values.every(number) || /^(latitude|longitude)$/i.test(sheet.header[c])) continue
      const scale = Math.max(...values.map(v=>(v.split('.')[1]||'').length))
      const sum = values.reduce((n,v) => n + BigInt(v.replace('.','') + '0'.repeat(scale - (v.split('.')[1]||'').length)),0n)
      const decimal = (sum<0n?-sum:sum).toString().padStart(scale+1,'0')
      cell.textContent = 'Σ ' + (sum<0n?'-':'') + (scale ? decimal.slice(0,-scale)+'.'+decimal.slice(-scale) : decimal)
    }
  }
  function render() {
    const ids = rows.map((_,i)=>i).filter(i=>rows[i].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
    if (sort >= 0) ids.sort((a,b)=>{
      const x=rows[a][sort], y=rows[b][sort]
      return direction*(number(x)&&number(y)?Number(x)-Number(y):x.localeCompare(y,undefined,{numeric:true}))
    })
    body.replaceChildren()
    for (const i of ids) {
      const row = body.insertRow()
      sheet.header.forEach((label,c)=>{
        const cell = row.insertCell(), field = el('input')
        field.value = rows[i][c]
        field.setAttribute('aria-label', label+' · Row '+(i+1))
        field.oninput = () => {
          rows[i][c] = field.value
          if (rows[i].some((x,k)=>x!==sheet.rows[i][k])) changed.add(i)
          else changed.delete(i)
          recalc(ids)
        }
        cell.append(field)
        if (/^(place|location|address)$/i.test(label)) cell.append(act('Maps',()=>{
          if (field.value.trim()) window.open('https://maps.apple.com/?q='+encodeURIComponent(field.value.trim()),'_blank','noopener,noreferrer')
        }))
      })
    }
    recalc(ids)
    const place = sheet.header.findIndex(label=>/^(place|location|address)$/i.test(label))
    route.hidden = place < 0 || ids.length < 2
    if (!route.hidden) route.onclick = () => {
      const stops = ids.map(i=>rows[i][place].trim()).filter(Boolean)
      if (stops.length < 2) return notice('Add two places to see directions.')
      const url = new URL('https://maps.apple.com/directions')
      url.searchParams.set('source',stops[0])
      for (const stop of stops.slice(1,-1)) url.searchParams.append('waypoint',stop)
      url.searchParams.set('destination',stops.at(-1))
      window.open(url.href,'_blank','noopener,noreferrer')
    }
  }
  const route = button('Open route in Maps',()=>{})
  sheet.header.forEach((name,c)=>{
    const th = el('th')
    th.append(act(name,()=>{
      direction=sort===c?-direction:1
      sort=c
      for (const h of header.cells) h.removeAttribute('aria-sort')
      th.setAttribute('aria-sort',direction===1?'ascending':'descending')
      render()
    }))
    header.append(th)
  })
  search.oninput=render
  viewport.append(grid)
  const actions = div('actions')
  actions.append(feedback,route,save)
  editor.append(search,viewport,actions)
  render()
}
