import { call } from '../api/access'
import type { GatewayAccount, HomeAccess, HomeDevices, HomeSelection } from '../api/contract'
import { dialog, editor, modal } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'
import { type Choice, wholeHome } from './wholeHome'

type Access = '' | 'read' | 'control'
const access: Record<Access, string> = { '': 'Not shared', read: 'View', control: 'Control' }
const noRoom = 'No room', gone = 'No longer in Home Assistant'
// Long homes stay quick to scroll. Search narrows further.
const shown = 200

type Feature = keyof HomeAccess
type Mode = 'read' | 'manage'
// Says what a feature still reveals. The gateway enforces the choice, and `admin` lists what Home Assistant refuses other users.
const features: { id: Feature; name: string; text: string; manage?: string; admin?: Mode[] }[] = [
  { id: 'statistics', name: 'Long-term statistics', text: 'Years of averages, lows, highs and meter readings, only for devices you share below.' },
  { id: 'traces', name: 'Automation runs', admin: ['read'], text: 'What recent runs decided, only for automations and scripts you share below. States and messages about devices you don’t share are left out. Whether a step passed, and the names and texts you wrote, can still hint at them.' },
  { id: 'logs', name: 'Logs', admin: ['read'], text: 'Recent warnings and errors of the whole home. Passwords, keys and the IDs of devices you don’t share are removed where Waddleby recognizes them. Names, addresses and unusual secrets can remain.' },
  { id: 'repairs', name: 'Repairs', manage: 'Manage can also ignore an issue or show it again. You fix issues in Home Assistant.', text: 'Open issues of the whole home. The text can mention devices you don’t share.' },
  { id: 'areas', name: 'Areas and devices', admin: ['manage'], manage: 'Manage can also create, rename and delete areas, and rename or move devices you share. The parts of a device move with it.', text: 'The names of all areas, and where the devices you share are.' },
  { id: 'updates', name: 'Updates', admin: ['manage'], manage: 'Manage can also install one, with a backup first where possible. Apps and many devices then get the newest version at that moment, even if it is newer than the one you approved.', text: 'All available updates with their versions and release notes. This includes the names of devices you don’t share.' },
]

/** Groups devices by room. Technical entities appear once shared or searched for. */
function rooms(choices: Choice[], shared: HomeSelection, query = '') {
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

export function homeEditor(account: Pick<GatewayAccount, 'id' | 'name'> & Partial<Pick<GatewayAccount, 'automation'>>, saved: () => unknown = () => {}) {
  modal('Devices · ' + account.name)
  editor.classList.add('permissions')
  editor.append(el('p', '', 'Pip sees only what you share. With Control or Manage it can suggest changes, and you approve each one.'))
  const status = el('p', 'blank', 'Loading your devices…')
  status.setAttribute('role', 'status')
  const cancel = button('Cancel', () => dialog.close())
  editor.append(status, cancel)
  void load()

  async function load() {
    try {
      const page = await call('/home', 'POST', { action: 'list', id: account.id })
      if (!status.isConnected) return
      if (!page.choices?.length) { status.textContent = 'This Home Assistant user can’t see any devices.'; return }
      render(page, page.choices)
    } catch (e) {
      status.textContent = reason(e)
    }
  }

  function render(page: HomeDevices, choices: Choice[]) {
    const selection: Record<string, Exclude<Access, ''>> = {}
    for (const [id, mode] of Object.entries(page.devices)) if (mode) selection[id] = mode
    const chosen: HomeAccess = { ...page.access }
    // Consent for scheduled tasks belongs to each feature. One that is turned on later starts without it.
    const unattended = new Set(page.unattended)
    // A server without modes only knows the devices picked one by one.
    let mode = page.mode
    const whole = wholeHome(page, choices, (except) => call('/home', 'POST', { action: 'list', id: account.id, mode: 'all', except, seen: page.seen }), summary)
    const state = () => JSON.stringify([mode, mode === 'all' ? whole.except().map((x) => [x.kind, x.id, x.access, !!x.gone]) : Object.entries(selection).sort(), Object.entries(chosen).sort(), consents()])
    const consents = () => [...unattended].filter((id) => id !== 'history' || mode === 'all').sort()
    const before = state()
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
    const save = button('Save access', submit, 'primary')
    const footer = el('div', 'actions')
    footer.append(count, cancel, save)
    status.remove()
    const modes = choose()
    editor.append(...(modes ? [modes] : []), more(), controls, list, error, footer)
    search.oninput = draw
    draw()

    /** Which devices are shared at all. Nothing changes before the owner saves. */
    function choose() {
      if (!mode) return null
      const box = el('fieldset', 'home-mode')
      box.setAttribute('aria-label', 'Shared devices')
      for (const [id, name, text] of [
        ['all', 'All devices', 'Also those you add later. Leave out rooms and devices below.'],
        ['selected', 'Only selected devices', 'Nothing else, also not what you add later.'],
      ] as const) {
        const row = el('label', 'permission-row'), input = el('input'), words = el('span', 'home-device')
        Object.assign(input, { type: 'radio', name: 'home-mode', checked: mode === id })
        input.onchange = () => { mode = id; draw() }
        words.append(el('span', '', name), el('small', '', text))
        row.append(input, words)
        box.append(row)
      }
      return box
    }
    /** An earlier consent for scheduled tasks was for fewer devices, so this needs its own. */
    function history() {
      const row = el('label', 'permission-row home-history'), input = el('input'), words = el('span', 'home-device')
      Object.assign(input, { type: 'checkbox', checked: unattended.has('history') })
      input.onchange = () => { if (input.checked) unattended.add('history'); else unattended.delete('history'); summary() }
      words.append(el('span', '', 'Let scheduled tasks read the history of all these devices'), el('small', '', 'Off unless you choose it here, also if scheduled reads were already allowed.'
        + (account.automation === false ? ' Also turn on “Let scheduled tasks use allowed reads” under Permissions.' : '')))
      row.append(words, input)
      return row
    }

    function pick(id: string, mode: string) {
      if (mode === 'read' || mode === 'control') selection[id] = mode
      else delete selection[id]
    }
    function summary() {
      save.textContent = mode === 'all' && page.mode !== 'all' ? 'Share all devices' : 'Save access'
      save.disabled = state() === before && !(mode === 'all' && page.except?.some((x) => x.unsure)) || mode === 'all' && !whole.ready()
      if (mode === 'all') { count.textContent = whole.count(); return }
      const modes = Object.values(selection)
      const acts = modes.filter((m) => m === 'control').length
      count.textContent = modes.length ? modes.length + ' shared' + (acts ? ' · ' + acts + ' with control' : '') : 'Nothing shared'
    }
    /** Everything beyond devices. Each starts off. */
    function more() {
      const box = el('details', 'home-more'), head = el('summary'), rows = el('div', 'permission-list')
      const consent = el('label', 'permission-row'), alone = el('input'), about = el('small')
      alone.type = 'checkbox'
      const on = () => features.map((f) => f.id).filter((id) => chosen[id])
      const scheduled = () => {
        const all = on(), covered = all.filter((id) => unattended.has(id))
        alone.checked = all.length > 0 && covered.length === all.length
        alone.indeterminate = covered.length > 0 && !alone.checked
        alone.disabled = !all.length
        about.textContent = (alone.indeterminate ? 'Now only ' + features.filter((f) => covered.includes(f.id)).map((f) => f.name).join(', ') + '. ' : '')
          + 'Off unless you choose it here, also if other reads are already allowed.'
          + (account.automation === false ? ' Also turn on “Let scheduled tasks use allowed reads” under Permissions.' : '')
      }
      alone.onchange = () => {
        unattended.clear()
        if (alone.checked) for (const id of on()) unattended.add(id)
        scheduled()
        summary()
      }
      const words = el('span', 'home-device')
      words.append(el('span', '', 'Let scheduled tasks read these too'), about)
      consent.append(words, alone)
      const title = () => {
        const on = Object.keys(chosen).length
        head.textContent = 'More from Home Assistant · ' + (on ? on + ' on' : 'Off')
      }
      for (const f of features) {
        const row = el('div', 'permission-row'), text = el('div', 'home-device'), input = el('select')
        input.setAttribute('aria-label', f.name)
        for (const [mode, label] of [['', 'Off'], ['read', 'View'], ...(f.manage ? [['manage', 'Manage']] : [])]) input.add(new Option(label, mode))
        input.value = chosen[f.id] ?? ''
        const warning = el('small', 'home-warning')
        text.append(el('span', '', f.name), el('small', '', f.text + (f.manage ? ' ' + f.manage : '')), warning)
        const update = () => {
          const mode = chosen[f.id]
          warning.textContent = page.admin === false && mode && f.admin?.includes(mode) ? 'Home Assistant refuses this for your current token. It needs one from an administrator.'
            : page.admin === false && mode && f.id === 'updates' ? 'Full release notes need an administrator’s token.' : ''
          warning.hidden = !warning.textContent
        }
        input.onchange = () => {
          const mode = input.value
          if (mode) Object.assign(chosen, { [f.id]: mode })
          else { delete chosen[f.id]; unattended.delete(f.id) }
          update()
          title()
          scheduled()
          summary()
        }
        update()
        row.append(text, input)
        rows.append(row)
      }
      rows.append(consent)
      title()
      scheduled()
      box.append(head, el('p', '', 'An administrator’s token can do everything in Home Assistant. Only use one if you need it here. What Pip reads goes to its model provider.'), rows)
      return box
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
      if (mode === 'all') {
        whole.search(query)
        if (!whole.node.isConnected) list.replaceChildren(whole.node, history())
        summary()
        return
      }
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
        await call('/home', 'POST', {
          action: 'save', id: account.id, rev: page.rev, ...(mode && { mode }), devices: selection,
          ...(mode === 'all' && { except: whole.except(), seen: page.seen }), access: chosen, unattended: consents(),
        })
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
