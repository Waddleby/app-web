import { call } from '../api/access'
import type { GatewayAccount, HomeDevices, HomeSelection } from '../api/contract'
import { dialog, editor, modal } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'

type Choice = NonNullable<HomeDevices['choices']>[number]
type Access = '' | 'read' | 'control'
const access: Record<Access, string> = { '': 'Not shared', read: 'View', control: 'Control' }
const noRoom = 'No room', gone = 'No longer in Home Assistant'
// Long homes stay quick to scroll. Search narrows further.
const shown = 200

/** Groups devices by room. Technical entities appear once shared or searched for. */
export function rooms(choices: Choice[], shared: HomeSelection, query = '') {
  const known = new Set(choices.map((c) => c.id))
  const missing = Object.keys(shared).filter((id) => !known.has(id)).map((id): Choice => ({ id, area: gone }))
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const groups = new Map<string, Choice[]>()
  let technical = 0
  for (const c of [...choices, ...missing]) {
    const text = [c.name, c.area, c.id, c.id.replaceAll('_', ' '), c.class].join(' ').toLowerCase()
    if (!words.every((w) => text.includes(w))) continue
    if ((c.diagnostic || c.hidden) && !words.length && !shared[c.id]) { technical++; continue }
    const room = c.area || noRoom
    if (!groups.has(room)) groups.set(room, [])
    groups.get(room)!.push(c)
  }
  const last = (room: string) => Number(room === noRoom) + 2 * Number(room === gone)
  const label = (c: Choice) => c.name || c.id
  const sorted = [...groups].sort(([a], [b]) => last(a) - last(b) || a.localeCompare(b))
  for (const [, list] of sorted) list.sort((a, b) => label(a).localeCompare(label(b)))
  return { groups: sorted, technical }
}

export function homeEditor(account: Pick<GatewayAccount, 'id' | 'name'>, saved: () => unknown = () => {}) {
  modal('Devices · ' + account.name)
  editor.classList.add('permissions')
  editor.append(el('p', '', 'Pip only knows the devices you share here. View shares live changes and history. Control also lets Pip propose actions, and you approve each one.'))
  const status = el('p', 'blank', 'Loading your devices…')
  status.setAttribute('role', 'status')
  const cancel = button('Cancel', () => dialog.close())
  editor.append(status, cancel)
  void load()

  async function load() {
    try {
      const page = await call('/home', 'POST', { action: 'list', id: account.id })
      if (!status.isConnected) return
      if (!page.choices?.length) { status.textContent = 'Home Assistant has no devices this user can see.'; return }
      render(page, page.choices)
    } catch (e) {
      status.textContent = reason(e)
    }
  }

  function render(page: HomeDevices, choices: Choice[]) {
    const selection: Record<string, Exclude<Access, ''>> = {}
    for (const [id, mode] of Object.entries(page.devices)) if (mode) selection[id] = mode
    const before = JSON.stringify(Object.entries(selection).sort())
    const open = new Set<string>()
    const controls = el('div', 'permission-controls')
    const search = el('input')
    Object.assign(search, { type: 'search', placeholder: 'Find a device or room' })
    search.setAttribute('aria-label', search.placeholder)
    controls.append(search)
    const list = el('div')
    const count = el('small', 'home-count')
    count.setAttribute('role', 'status')
    const error = el('p', 'error')
    error.setAttribute('role', 'alert')
    error.hidden = true
    const save = button('Save devices', submit, 'primary')
    const footer = el('div', 'actions')
    footer.append(count, cancel, save)
    status.remove()
    editor.append(controls, list, error, footer)
    search.oninput = draw
    draw()

    function pick(id: string, mode: string) {
      if (mode === 'read' || mode === 'control') selection[id] = mode
      else delete selection[id]
    }
    function summary() {
      const modes = Object.values(selection)
      const acts = modes.filter((m) => m === 'control').length
      count.textContent = modes.length ? modes.length + ' shared' + (acts ? ' · ' + acts + ' with control' : '') : 'Nothing shared'
      save.disabled = JSON.stringify(Object.entries(selection).sort()) === before
    }
    function options(name: string, control: boolean, mixed = false) {
      const input = el('select')
      input.setAttribute('aria-label', name)
      if (mixed) { const o = new Option('Mixed', 'mixed'); o.disabled = true; input.add(o) }
      for (const [mode, text] of Object.entries(access)) if (control || mode !== 'control') input.add(new Option(text, mode))
      return input
    }
    function draw() {
      const query = search.value.trim()
      const { groups, technical } = rooms(choices, selection, query)
      list.replaceChildren(...groups.map(([room, devices]) => section(room, devices, !!query)))
      if (!groups.length) list.append(el('p', 'blank', 'No matching devices'))
      if (technical) list.append(el('small', '', (technical === 1 ? 'One technical or hidden entity appears' : technical + ' technical or hidden entities appear') + ' when you search, for example signal strength.'))
      summary()
    }
    function section(room: string, devices: Choice[], searching: boolean) {
      const box = el('section', 'permission-group')
      const head = el('div', 'permission-head')
      const body = el('div', 'permission-list')
      const expanded = searching || open.has(room)
      const mine = devices.filter((d) => selection[d.id]).length
      const fold = button(room + (mine ? ' · ' + mine + ' of ' + devices.length : ' · ' + devices.length), () => {
        if (!open.delete(room)) open.add(room)
        draw()
        const again = [...list.querySelectorAll<HTMLElement>('.permission-head button')].find((b) => b.dataset.room === room)
        again?.focus({ preventScroll: true })
      })
      fold.dataset.room = room
      fold.disabled = searching
      fold.setAttribute('aria-expanded', String(expanded))
      const all = options('All in ' + room, devices.some((d) => d.actions), true)
      const value = (d: Choice): Access => selection[d.id] || ''
      all.value = devices.every((d) => value(d) === value(devices[0]!)) ? value(devices[0]!) : 'mixed'
      all.onchange = () => {
        for (const d of devices) pick(d.id, all.value === 'control' && !d.actions ? 'read' : all.value)
        draw()
      }
      head.append(fold, all)
      body.hidden = !expanded
      if (expanded) {
        for (const d of devices.slice(0, shown)) {
          const row = el('div', 'permission-row')
          const text = el('div', 'home-device')
          text.append(el('span', '', d.name || d.id))
          if (d.name) text.append(el('small', '', d.id))
          const input = options(d.name || d.id, !!d.actions || selection[d.id] === 'control')
          input.value = value(d)
          input.onchange = () => { pick(d.id, input.value); draw(); find(d.id)?.focus({ preventScroll: true }) }
          input.dataset.device = d.id
          row.append(text, input)
          body.append(row)
        }
        if (devices.length > shown) body.append(el('small', '', 'Search to see ' + (devices.length - shown) + ' more.'))
      }
      box.append(head, body)
      return box
    }
    const find = (id: string) => [...list.querySelectorAll<HTMLElement>('select')].find((s) => s.dataset.device === id)

    async function submit() {
      save.disabled = true
      editor.inert = true
      error.hidden = true
      try {
        await call('/home', 'POST', { action: 'save', id: account.id, rev: page.rev, devices: selection })
        dialog.close()
        await saved()
      } catch (e) {
        error.textContent = reason(e)
        error.hidden = false
        error.scrollIntoView({ block: 'nearest' })
        save.disabled = false
      } finally { editor.inert = false }
    }
  }
}
