import { openPairing } from '../settings/pair-device'
import { tools } from '../settings/services'
import { companion } from '../ui/bird'
import { el } from '../ui/dom'
import { list, pretty } from '../ui/format'
import { icon } from '../ui/icons'
import { documentView } from './documents'
import { root, sidebar } from './layout'
import { act, div, entry, symbol } from './parts'
import { birdState } from './presence'
import { pending } from './requests'
import { store } from './store'
import { work } from './sync'
import { goto, link } from './topics'

let topicFilter = 'active'
export function renderSidebar() {
  const prev = sidebar.querySelector('.topic-filter')
  const previous = prev?.value || ''
  sidebar.replaceChildren()
  const brand = div('side-brand')
  const home = link('chat', store.ws.identity.name, 'chat')
  home.title = 'Main Chat'
  home.classList.add('main-link')
  home.firstChild.replaceWith(companion(store.ws.identity.color, birdState()))
  const menu = el('details', 'topic-options')
  const toggle = el('summary')
  toggle.setAttribute('aria-label', 'Topic options')
  toggle.title = 'Topic options'
  toggle.append(icon('filter'))
  const pop = div('topic-pop')
  menu.append(toggle, pop)
  brand.append(home, menu)
  const today = link('today', 'For You', 'today')
  const count = pending().length + tools.reviews().length
  if (count) today.append(el('b', 'count', count))
  sidebar.append(brand, today, link('tasks', 'Tasks', 'tasks'))
  for (const app of list(store.ws.documents).filter(d=>d.pinnedApp&&d.interactive)) {
    const shortcut=act('',()=>documentView(app),'nav-link')
    shortcut.title=app.title
    shortcut.append(icon('apps'),el('span','',app.title))
    sidebar.append(shortcut)
  }
  const topics = div('topics')
  const filter = el('input', 'topic-filter')
  filter.placeholder = 'Search topics'
  filter.type = 'search'
  filter.setAttribute('aria-label', 'Search topics')
  const label = div('tiny-heading', 'Topics')
  filter.hidden = prev?.hidden ?? true
  filter.value = previous
  const populate = () => {
    topics.replaceChildren()
    const all = store.ws.topics.filter((t) => t.title.toLowerCase().includes(filter.value.toLowerCase()))
    for (const t of all.sort((a, b) => Number(b.pinned) - Number(a.pinned))) {
      if (
        !filter.value &&
        store.topic !== t.id &&
        (topicFilter === 'archived'
          ? !t.archived
          : t.archived || (topicFilter === 'pinned' && !t.pinned))
      )
        continue
      const a = link('topic', t.title, 'chat/' + t.id)
      if (t.id === store.topic && store.section === 'chat') a.setAttribute('aria-current', 'page')
      if (t.pinned || t.archived) a.append(el('small', '', t.archived ? 'Archived' : 'Pinned'))
      topics.append(a)
    }
    if (!topics.children.length)
      topics.append(
        el('small', 'topic-hint', filter.value ? 'No matching topics' : 'New topics appear here.'),
      )
  }
  filter.oninput = populate
  function option(text, action) {
    pop.append(
      act(text, () => {
        menu.open = false
        return action()
      }),
    )
  }
  option('New topic', () =>
    entry('New topic', '', async (title) => {
      topicFilter = 'active'
      filter.hidden = true
      filter.value = ''
      goto(await work('create_topic', { title }))
    }),
  )
  option('Search topics', () => {
    filter.hidden = false
    filter.focus()
  })
  for (const mode of ['active', 'pinned', 'archived']) {
    option((topicFilter === mode ? '✓ ' : '') + pretty(mode), () => {
      filter.value = ''
      filter.hidden = true
      topicFilter = mode
      renderSidebar()
    })
  }
  filter.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      filter.value = ''
      filter.hidden = true
      populate()
      toggle.focus()
    }
  }
  // Safari reports no related target when a button is clicked. Keep the menu open for that click.
  menu.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false
  })
  label.textContent = topicFilter === 'active' ? 'Topics' : pretty(topicFilter)

  populate()
  sidebar.append(label, filter, topics)
  sidebar.append(link('artifacts', 'Artifacts', 'artifacts'))
  const bottom = div('bottom-links')
  const settings = link('settings', 'Settings', 'settings')
  settings.onclick = () => root.classList.remove('drawer')
  bottom.append(
    settings,
    symbol('pair', 'Pair device', () => {
      root.classList.remove('drawer')
      return openPairing()
    }),
  )
  sidebar.append(bottom)
}
