import type { BrowserEvent, BrowserStep, BrowserWindow, BrowserWork } from '../api/contract'
import { type Live, live, type Picture } from '../api/live'
import { notice } from '../ui/dialog'
import { button, el } from '../ui/dom'
import { icon } from '../ui/icons'
import { goingOn, jobOf, jobPanel, stopJob } from './job'
import { act, div, symbol } from './parts'
import { present, type Sheet } from './stage'
import { onPage, readable, siteOf, stepText } from './steps'
import { store } from './store'

let last = '', job = '', refresh = () => {}
/** Called after each refresh of the workspace, which knows when a job ends. */
export const syncBrowser = () => refresh()
/** Opens the shared browser beside the chat, at the window of one job if given. */
export function openBrowser({ run = '' } = {}) {
  let link: Live | undefined
  const sheet = present({ key: 'browser', label: 'Browser', title: 'Browser', close: 'Close browser', closed: () => {
    refresh = () => {}
    link?.close()
  } })
  if (!sheet) return
  job = run
  link = build(sheet)
}

function build(sheet: Sheet): Live {
  const name = store.ws.identity.name
  let windows: BrowserWindow[] = [], current = '', page = { width: 0, height: 0 }, steps: BrowserStep[] = [], message = 'Starting the browser…'
  const shown = () => windows.find((w) => w.id === current)
  const jobAt = (w?: BrowserWindow) => jobOf(w?.run)
  /** All tabs of the job that opened this one. */
  const together = (w?: BrowserWindow) => windows.filter((v) => v === w || !!v.run && v.run === w?.run)
  const working = (run: string) => run ? windows.find((w) => w.run === run && w.current) ?? windows.findLast((w) => w.run === run) : undefined
  // A finished job keeps its window for a while, for a follow-up.
  const ended = (w: BrowserWindow) => !!jobAt(w) && !goingOn(jobAt(w))
  /** Jobs that have no window yet, or not anymore, but still go on. */
  const others = () => (store.ws.browserWork ?? []).filter((v) => goingOn(v) && !windows.some((w) => w.run === v.id))
  // Such a job has a tab as well. It is chosen by the job instead of a window.
  let chosen = ''
  const about = () => chosen ? jobOf(chosen) : jobAt(shown())

  const view = div('browse'), top = div('browse-top'), tabs = div('browse-tabs'), bar = el('form', 'browse-bar'), who = div('browse-who'), room = div('browse-room'), screen = div('browse-screen'), panel = jobPanel((w) => w.title || 'Job')
  sheet.body.append(view)
  room.append(screen, panel.log)
  view.append(top, bar, who, panel.need, room, panel.form)
  tabs.setAttribute('role', 'tablist')
  tabs.setAttribute('aria-label', 'Browser windows')
  top.append(tabs, symbol('plus', 'New window', () => {
    link.send({ type: 'open' })
    address.focus()
  }))
  screen.id = 'browse-screen'
  screen.setAttribute('role', 'tabpanel')
  tabs.onkeydown = (e) => {
    const all = [...tabs.querySelectorAll<HTMLElement>('[role=tab]')], i = all.indexOf(document.activeElement as HTMLElement)
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key]
    if (i < 0 || next === undefined) return
    e.preventDefault()
    all.at(next % all.length)!.focus()
  }

  const back = symbol('back', 'Back', () => link.send({ type: 'back' }))
  const forward = symbol('back', 'Forward', () => link.send({ type: 'forward' }))
  forward.classList.add('is-forward')
  const reload = symbol('repeat', 'Reload', () => link.send({ type: 'reload' }))
  const address = el('input')
  Object.assign(address, { type: 'text', inputMode: 'url', autocapitalize: 'off', spellcheck: false, autocomplete: 'off', placeholder: 'Search or enter an address' })
  address.setAttribute('aria-label', 'Address')
  const keyboard = symbol('text', 'Show keyboard', () => keys.focus({ preventScroll: true }))
  keyboard.classList.add('browse-keyboard')
  const zooms = symbol('expand', 'Enlarge the page', () => zoom.s > 1 ? enlarge(1, 0, 0) : enlarge(2, 0, 0))
  zooms.classList.add('browse-keyboard')
  bar.append(back, forward, reload, address, zooms, keyboard)
  bar.onsubmit = (e) => {
    e.preventDefault()
    const typed = address.value.trim()
    if (!typed) return
    // The page isn't there yet when this opens a new window.
    address.blur()
    const w = shown()
    if (w?.driver === 'you') link.send({ type: 'go', address: typed })
    else link.send({ type: 'open', address: typed })
    keys.focus({ preventScroll: true })
  }

  // The page is a picture. Everything of ours lies above it and is never part of the page.
  const paper = div('browse-page'), canvas = el('canvas'), over = div('browse-over'), target = div('browse-target'), cursor = div('browse-cursor'), keys = el('textarea', 'browse-keys'), note = div('browse-note')
  const caption = el('span')
  target.append(caption)
  cursor.append(icon('pointer'), el('b', '', name))
  over.append(target, cursor)
  over.setAttribute('aria-hidden', 'true')
  canvas.setAttribute('role', 'img')
  Object.assign(keys, { autocapitalize: 'off', spellcheck: false, autocomplete: 'off' })
  keys.setAttribute('aria-label', 'The page. Shift and Escape return to the address.')
  paper.append(canvas, over, keys)
  screen.append(paper, note)

  // Drawing

  function mark(open: HTMLElement, w?: BrowserWork) {
    if (w?.state !== 'waiting' || w.yours) return
    const dot = el('i', 'browse-needs')
    dot.setAttribute('role', 'img')
    dot.setAttribute('aria-label', 'Needs you')
    open.append(dot)
  }
  function tab(id: string, title: string, on: boolean, badge: string, show: () => void) {
    const open = button('', show)
    Object.entries({ role: 'tab', 'aria-selected': String(on), 'aria-controls': screen.id, 'data-id': id }).forEach(([k, v]) => open.setAttribute(k, v))
    open.tabIndex = on ? 0 : -1
    open.append(...(badge ? [el('b', '', badge)] : []), el('span', '', title))
    open.title = title
    return open
  }
  let seen = '', told = '', mode = ''
  function draw() {
    if (chosen && !others().some((v) => v.id === chosen)) {
      // Its window is there now, or it is over.
      const next = working(chosen)
      chosen = ''
      if (next && next.id !== current) return watch(next.id)
    }
    const w = chosen ? undefined : shown()
    // Drawing again must not take the keyboard away from a tab.
    const held = tabs.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.id : undefined
    // The tabs of one job stand next to each other, and the first one says whose they are.
    tabs.replaceChildren(...[...new Set(windows.flatMap(together))].map((v) => {
      const box = div('browse-tab'), on = !chosen && v.id === current, all = together(v), site = siteOf(v.url) || (v.loading ? 'Loading…' : 'New tab')
      const title = jobAt(v)?.title || v.title || siteOf(v.url) || 'New window'
      const open = tab(v.id, all.length > 1 ? site : title, on, v.owner !== 'pip' ? '' : v.driver === 'you' ? 'You' : v === all[0] ? name : '', () => watch(v.id))
      if (all.length > 1) {
        // Two of them can show the same site.
        const about = siteOf(v.url) ? v.title : ''
        if (about) open.querySelector('span')!.append(el('small', '', about))
        open.title = [site, about, title].filter(Boolean).join(', ')
        open.setAttribute('aria-label', open.title)
        box.classList.toggle('is-next', v !== all[0])
      }
      if (v.driver !== 'you' && v === (all.find((w) => w.current) ?? v)) mark(open, jobAt(v))
      box.classList.toggle('is-current', on)
      box.append(open)
      // The window of a finished job can go before its time.
      if (v.id === current && (v.owner === 'you' || ended(v))) box.append(symbol('close', 'Close window', () => link.send({ type: 'take' }, { type: 'close' })))
      return box
    }), ...others().map((v) => {
      const box = div('browse-tab'), on = v.id === chosen
      const open = tab(v.id, v.title || 'Job', on, name, () => {
        chosen = v.id
        draw()
      })
      mark(open, v)
      box.classList.toggle('is-current', on)
      box.append(open)
      return box
    }))
    const all = [...tabs.querySelectorAll<HTMLElement>('[role=tab]')], active = all.find((v) => v.tabIndex === 0)
    if (!active && all[0]) all[0].tabIndex = 0
    if (held) (all.find((v) => v.dataset.id === held) ?? active)?.focus({ preventScroll: true })
    screen.setAttribute('aria-label', active?.title || 'Page')
    if (active && seen !== active.dataset.id) {
      seen = active.dataset.id!
      active.parentElement!.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    const mine = w?.driver === 'you'
    for (const b of [back, forward, reload]) b.disabled = !mine
    keyboard.disabled = !mine
    // While Pip works there is nothing to type here.
    keys.readOnly = !mine
    keys.tabIndex = mine ? 0 : -1
    if (document.activeElement !== address) address.value = readable(w?.url ?? '')
    view.classList.toggle('is-loading', !!w?.loading)
    view.classList.toggle('is-mine', mine)
    const pips = w?.owner === 'pip', take = act('Take over', () => {
      link.send({ type: 'take' })
      keys.focus({ preventScroll: true })
    }, about()?.form || about()?.question ? '' : 'primary')
    // What a job needs comes first and once. The way into the page is next to it then.
    const asks = panel.show(about(), chosen ? [] : steps, pips && !mine ? take : undefined)
    who.hidden = !pips || (asks && !mine)
    const job = about(), stop = job && goingOn(job) ? stopJob(job) : undefined
    if (pips && w) {
      const now = steps.at(-1)
      const doing = about()?.doing, live = now?.state === 'doing' ? stepText(now) : '', other = together(w).find((v) => v.current && v !== w)
      const text = mine ? `You’re in control. ${name} can’t see or use this window.` : other && goingOn(job) ? `${name} works in ${siteOf(other.url) || 'another tab'}` : live || doing ? [doing, live].filter(Boolean).join(' · ') : ended(w) ? 'This window closes soon.' : `${name} works here`
      const next = text + mine + asks
      if (next !== told) {
        const focused = who.contains(document.activeElement), [said] = who.children
        const line = said instanceof HTMLSpanElement ? said : el('span')
        line.setAttribute('role', 'status')
        line.textContent = text
        // Only the words change while Pip works. The button under the owner's finger stays.
        if (mode === `${mine}${asks}` && said) told = next
        else {
          told = next
          mode = `${mine}${asks}`
          who.replaceChildren(line, ...(mine ? [el('kbd', '', 'Shift+Esc leaves the page')] : []), ...(mine ? [act('Hand back to ' + name, () => link.send({ type: 'give' }), 'primary')] : asks ? [] : [take]), ...(!asks && stop ? [stop] : []))
          if (focused) who.querySelector('button')?.focus({ preventScroll: true })
        }
      }
    }
    const text = message || (chosen ? (about()?.state === 'waiting' ? 'No page is open.' : 'Starting…') : !windows.length ? 'No page is open. Enter an address above.' : !page.width ? 'Loading…' : '')
    note.textContent = text
    note.hidden = !text
    paper.hidden = !w || !page.width
    canvas.setAttribute('aria-label', w ? 'Picture of ' + (w.title || siteOf(w.url) || 'an empty window') : '')
    over.classList.toggle('is-idle', mine)
  }
  function point(step?: BrowserStep) {
    const { box } = step ?? {}
    target.hidden = !box || step?.state !== 'doing'
    cursor.hidden = !box
    if (!box || !page.width) return
    const x = (v: number) => (v / page.width) * 100 + '%', y = (v: number) => (v / page.height) * 100 + '%'
    // The outline keeps the same distance at any size of the picture.
    Object.assign(target.style, { left: x(box.x), top: y(box.y), width: x(box.width), height: y(box.height) })
    Object.assign(cursor.style, { left: x(box.x + box.width / 2), top: y(box.y + box.height / 2) })
    caption.textContent = stepText(step!)
    target.classList.toggle('is-low', box.y < 40)
    cursor.classList.toggle('is-low', box.y + box.height / 2 > page.height * 0.88)
    cursor.classList.toggle('is-far', box.x + box.width / 2 > page.width * 0.88)
    cursor.classList.toggle('is-pressing', step!.kind === 'click' && step!.state === 'doing')
  }

  // On a small screen the owner can look closer. The page itself doesn't change.
  const zoom = { s: 1, x: 0, y: 0 }
  function shift(dx: number, dy: number) {
    const w = paper.offsetWidth, h = paper.offsetHeight, x = zoom.x + dx, y = zoom.y + dy
    zoom.x = Math.min(0, Math.max(w * (1 - zoom.s), x))
    zoom.y = Math.min(0, Math.max(h * (1 - zoom.s), y))
    paper.style.transform = zoom.s > 1 ? `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})` : ''
    // What is left at the edge scrolls the page.
    return { x: x - zoom.x, y: y - zoom.y }
  }
  /** Keeps the point under the fingers in its place. */
  function enlarge(s: number, x: number, y: number) {
    const next = Math.min(4, Math.max(1, s)), change = next / zoom.s
    zoom.x = x - (x - zoom.x) * change
    zoom.y = y - (y - zoom.y) * change
    zoom.s = next
    shift(0, 0)
    view.classList.toggle('is-zoomed', next > 1)
    const label = next > 1 ? 'Show the whole page' : 'Enlarge the page'
    zooms.setAttribute('aria-label', label)
    zooms.title = label
    zooms.replaceChildren(icon(next > 1 ? 'shrink' : 'expand'))
  }

  function watch(id: string) {
    enlarge(1, 0, 0)
    chosen = ''
    current = last = id
    page = { width: 0, height: 0 }
    steps = []
    overlay()
    point()
    if (id) link.send({ type: 'watch', window: id })
    draw()
  }
  function picture({ image, width, height }: Picture) {
    const first = !page.width
    page = { width, height }
    if (canvas.width !== image.width) canvas.width = image.width
    if (canvas.height !== image.height) canvas.height = image.height
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    image.close()
    if (first) {
      point(steps.findLast((s) => s.box))
      draw()
    }
  }
  const resized = new ResizeObserver(() => {
    screen.style.setProperty('--room', screen.clientHeight + 'px')
  })
  resized.observe(screen)

  // Input

  const mine = () => shown()?.driver === 'you' && !!page.width
  let moved: { x: number; y: number } | null = null, touch: { x: number; y: number; far: boolean } | null = null
  const fingers = new Map<number, { x: number; y: number }>()
  const spread = () => {
    const [a, b] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }], box = screen.getBoundingClientRect()
    return { far: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2 - box.left - paper.offsetLeft, y: (a.y + b.y) / 2 - box.top }
  }
  keys.onpointerdown = (e) => {
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      touch = fingers.size === 1 ? { x: e.clientX, y: e.clientY, far: false } : null
      return
    }
    if (!mine() || e.button) return
    keys.setPointerCapture(e.pointerId)
    link.send({ type: 'pointer', event: 'down', ...at(e), clicks: Math.min(3, Math.max(1, e.detail || clicks(e))) })
  }
  let pressed = { time: 0, x: 0, y: 0, n: 0 }
  function clicks(e: PointerEvent) {
    const again = e.timeStamp - pressed.time < 400 && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 5
    pressed = { time: e.timeStamp, x: e.clientX, y: e.clientY, n: again ? pressed.n + 1 : 1 }
    return pressed.n
  }
  const at = (e: { clientX: number; clientY: number }) => onPage(e, canvas.getBoundingClientRect(), page)
  keys.onpointermove = (e) => {
    if (e.pointerType === 'touch') {
      if (fingers.size === 2 && fingers.has(e.pointerId)) {
        const from = spread()
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const to = spread()
        enlarge(zoom.s * (to.far / from.far), from.x, from.y)
        shift(to.x - from.x, to.y - from.y)
        return
      }
      if (!touch) return
      const dx = touch.x - e.clientX, dy = touch.y - e.clientY
      if (!touch.far && Math.hypot(dx, dy) < 8) return
      const scale = page.width / canvas.getBoundingClientRect().width
      touch = { x: e.clientX, y: e.clientY, far: true }
      const rest = zoom.s > 1 ? shift(-dx, -dy) : { x: -dx, y: -dy }
      if (mine() && (rest.x || rest.y)) link.send({ type: 'wheel', ...at(e), dx: -rest.x * scale, dy: -rest.y * scale })
      return
    }
    if (!mine()) return
    if (!moved) requestAnimationFrame(() => {
      if (moved) link.send({ type: 'pointer', event: 'move', ...moved })
      moved = null
    })
    moved = at(e)
  }
  keys.onpointerup = (e) => {
    if (e.pointerType === 'touch') {
      fingers.delete(e.pointerId)
      if (mine() && touch && !touch.far) link.send({ type: 'pointer', event: 'down', ...at(e), clicks: 1 }, { type: 'pointer', event: 'up', ...at(e), clicks: 1 })
      touch = null
      return
    }
    if (!mine() || e.button) return
    link.send({ type: 'pointer', event: 'up', ...at(e), clicks: Math.min(3, pressed.n || 1) })
  }
  keys.onpointercancel = (e) => {
    fingers.delete(e.pointerId)
    touch = null
  }
  keys.addEventListener('wheel', (e) => {
    if (!mine()) return
    e.preventDefault()
    const unit = e.deltaMode ? 24 : 1
    link.send({ type: 'wheel', ...at(e), dx: e.deltaX * unit, dy: e.deltaY * unit })
  }, { passive: false })
  // A tap only opens the keyboard of a phone if its button was used before.
  keys.onmousedown = (e) => { if (matchMedia('(pointer: coarse)').matches) e.preventDefault() }

  const press = (e: KeyboardEvent, event: 'down' | 'up') => {
    if (e.key === 'Escape' && e.shiftKey) {
      e.stopPropagation()
      if (event === 'down') address.focus()
      return
    }
    if (!mine() || e.isComposing) return
    // The page gets Escape. It must not close the panel.
    e.stopPropagation()
    const command = e.metaKey || e.ctrlKey, key = e.key.toLowerCase()
    if (command && key === 'v') return
    if (command && ['c', 'x'].includes(key)) {
      e.preventDefault()
      if (event === 'down') link.send({ type: 'copy' })
      if (key === 'c') return
    }
    // A phone's keyboard reports its keys as text instead.
    if (['Unidentified', 'Process', 'Dead'].includes(e.key)) return
    e.preventDefault()
    link.send({ type: 'key', event, key: e.key, code: e.code, shift: e.shiftKey, alt: e.altKey && [...e.key].length > 1, command })
  }
  keys.onkeydown = (e) => press(e, 'down')
  keys.onkeyup = (e) => press(e, 'up')
  const typed = () => {
    if (keys.value && mine()) link.send({ type: 'text', text: keys.value.slice(0, 20000) })
    keys.value = ''
  }
  keys.oninput = (e) => { if (!(e as InputEvent).isComposing) typed() }
  keys.addEventListener('compositionend', typed)

  // Parts that Chrome draws outside the page

  function overlay(content?: HTMLElement) {
    view.querySelector('.browse-ask')?.remove()
    if (!content) return
    content.classList.add('browse-ask')
    content.onkeydown = (e) => e.stopPropagation()
    // It may need more room than the page has.
    view.append(content)
    content.querySelector<HTMLElement>('input, button.primary, button')?.focus({ preventScroll: true })
  }
  const answered = (send: () => void) => () => {
    overlay()
    send()
    keys.focus({ preventScroll: true })
  }
  function ask(e: Extract<BrowserEvent, { type: 'dialog' }>) {
    const box = el('form'), value = el('input'), row = div('row-actions')
    const says = (siteOf(shown()?.url ?? '') || 'The page') + ' says'
    box.setAttribute('role', 'alertdialog')
    box.setAttribute('aria-label', says)
    box.append(el('strong', '', says), el('p', '', e.message))
    if (e.kind === 'prompt') {
      value.value = e.value
      value.setAttribute('aria-label', 'Answer')
      box.append(value)
    }
    const yes = el('button', 'primary', 'OK')
    box.onsubmit = (event) => {
      event.preventDefault()
      answered(() => link.send({ type: 'answer', accept: true, ...(e.kind === 'prompt' ? { value: value.value } : {}) }))()
    }
    if (e.kind !== 'alert') row.append(button('Cancel', answered(() => link.send({ type: 'answer', accept: false })), 'secondary'))
    row.append(yes)
    box.append(row)
    overlay(box)
  }
  function choose(e: Extract<BrowserEvent, { type: 'choices' }>) {
    const list = div('browse-choices')
    list.setAttribute('role', 'group')
    list.setAttribute('aria-label', 'Choose')
    e.options.forEach((o, index) => {
      const b = button(o.label || '–', answered(() => link.send({ type: 'choose', index })))
      b.disabled = o.disabled
      if (o.selected) b.setAttribute('aria-current', 'true')
      list.append(b)
    })
    list.append(button('Cancel', answered(() => {}), 'secondary'))
    overlay(list)
    // Below its field, and always inside the panel.
    const at = canvas.getBoundingClientRect(), all = view.getBoundingClientRect(), scale = at.width / page.width
    const x = at.left - all.left + e.box.x * scale, y = at.top - all.top + (e.box.y + e.box.height) * scale
    list.style.left = Math.max(0, Math.min(x, all.width - list.offsetWidth)) + 'px'
    list.style.top = Math.max(0, Math.min(y, all.height - list.offsetHeight)) + 'px'
    list.querySelector<HTMLElement>('[aria-current]')?.focus()
  }

  const link = live({
    ready() { if (current) link.send({ type: 'watch', window: current }) },
    picture,
    lost(why) {
      message = why
      page = { width: 0, height: 0 }
      overlay()
      draw()
    },
    event(e) {
      if (e.type === 'state') {
        const before = shown()
        message = ''
        windows = e.windows
        if (job && others().some((v) => v.id === job)) {
          chosen = job
          job = ''
          return draw()
        }
        // Pip went on in another tab. Whoever chose a tab themselves stays there.
        const next = before?.run && (before.current || !shown()) && !chosen ? windows.find((w) => w.run === before.run && w.current) : undefined
        if (next && next.id !== current) return watch(next.id)
        // The window that was open before, else one that Pip works in, else the newest.
        if (!shown() && !others().some((v) => v.id === chosen)) {
          const next = working(chosen || job) ?? windows.find((w) => w.id === last) ?? windows.find((w) => w.driver === 'pip') ?? windows.at(-1)
          if (next || current) return watch(next?.id ?? '')
        }
        draw()
      } else if (e.type === 'opened') {
        last = e.window
        if (windows.some((w) => w.id === e.window)) watch(e.window)
        else current = ''
      } else if (e.type === 'steps' && e.window === current) {
        steps = [...e.steps]
        point(steps.findLast((s) => s.box))
        draw()
      } else if (e.type === 'step' && e.step.window === current) {
        const i = steps.findIndex((s) => s.n === e.step.n)
        if (i < 0) steps.push(e.step)
        else steps[i] = e.step
        if (e.step.box) point(e.step)
        else target.hidden = true
        draw()
      } else if (e.type === 'dialog' && e.window === current) ask(e)
      else if (e.type === 'choices' && e.window === current) choose(e)
      else if (e.type === 'copied') navigator.clipboard?.writeText(e.text).catch(() => notice('Your browser didn’t allow copying.'))
      else if (e.type === 'problem') {
        notice(e.message)
        draw()
      }
    },
  })
  point()
  draw()
  refresh = draw
  return {
    send: link.send,
    close() {
      resized.disconnect()
      link.close()
    },
  }
}
