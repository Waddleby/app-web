import { edit } from './connector'
import { display } from './pages'
import { library } from './services'
import { app } from './state'
import { notice } from '../ui/dialog'
import { $, avatar, button, el } from '../ui/dom'
import { icon } from '../ui/icons'
import { client } from '../workspace/index'
import { openSidebar, showPanes } from '../workspace/panes'

const panel = $('#settings')
const phone = matchMedia('(max-width: 680px)')
const sections = [
  ['account', 'Account', 'full name nickname location home occupation about chatgpt'],
  [
    'assistant',
    '',
    'assistant behavior name avatar color personality instructions role reply style tone voice speaking pace emoji warmth enthusiasm visual answers headers lists',
  ],
  ['connectors', 'Connectors', 'integrations apps permissions accounts mcp'],
  ['skills', 'Skills', 'instructions guides'],
  ['day', 'Your Day', 'work hours quiet hours brief morning notification attention learned undo background proactive balanced follow-ups pause login codes privacy gmail'],
  ['links', 'Linked', 'linked work personal account area sender topic day vacation rules'],
  ['journeys','Places & Travel','weather holidays journeys sbb maps tickets routes'],
  ['activity', 'Activity', 'history usage debug messages decision lab screening filter votes missed updates'],
  ['server', 'Server', 'google slack apple apps api keys secrets models effort thinking chatgpt calls voice screening quick check provider push scheduled background setup'],
  ['security', 'Security', 'login password sign-in passkeys'],
  ['devices', 'Devices', 'pair code phone mac tablet revoke'],
]
export function canLeave() {
  const dirty = panel.querySelector('[data-dirty=true]')
  return !dirty || confirm('Discard your unsaved changes?')
}
let returnTo = '#chat'
$('#lock-session').prepend(icon('lock'))
$('#lock-session').onclick = () => $('#lock').click()

function choose(key) {
  if (!canLeave()) return
  history.replaceState(null, '', key ? '#settings/' + key : '#settings')
  showSettings(key.split('/')[0])
  if (!phone.matches) $('#page-title').focus({ preventScroll: true })
}

function navigation(active) {
  const q = $('#query').value.trim().toLowerCase()
  const nav = $('#settings-nav')
  nav.replaceChildren()
  for (const [key, label, tags] of sections) {
    const aliases =
      key === 'connectors'
        ? Object.values(app.names).join(' ')
        : key === 'assistant'
          ? app.state.identity.name
          : ''
    if (![label, tags, aliases].join(' ').toLowerCase().includes(q)) continue
    const tab = button(label || app.state.identity.name, () => choose(key), 'settings-tab')
    tab.prepend(
      key === 'assistant' ? avatar(app.state.identity.color) : icon(key === 'connectors' ? 'apps' : key),
    )
    tab.dataset.page = key
    if (key === active) tab.setAttribute('aria-current', 'page')
    nav.append(tab)
  }
  if (!nav.childElementCount) nav.append(el('p', 'empty', 'No matching settings'))
}
// A page below Activity with an address of its own.
const labPage = '#settings/activity/decisions'
export function openLab() {
  choose('activity/decisions')
}
function showSettings(requested) {
  const lab = location.hash === labPage
  const [key, name] = sections.find(([id]) => id === requested) || sections[0], title = lab ? 'Decision Lab' : name
  const utility = key === 'activity'
  const libraryPage = ['connectors', 'skills'].includes(key)
  $('#profile').replaceChildren()
  $('#list').replaceChildren()
  const showIndex = phone.matches && !requested
  panel.classList.toggle('index-only', showIndex)
  $('#page-title').textContent = key === 'links' ? `What ${app.state.identity.name} has linked` : title || app.state.identity.name
  $('#settings-title').textContent =
    phone.matches && !showIndex ? title || app.state.identity.name : 'Settings'
  $('#general').hidden = utility || libraryPage
  $('#utility').hidden = !utility
  $('#plugins').hidden = !libraryPage
  navigation(showIndex ? '' : key)
  client.preferences(lab ? 'decisions' : utility || ['day', 'links'].includes(key) ? key : null)
  if (libraryPage) library.show(app.state, title)
  else if (!utility) display(key)
  if (!panel.open) panel.show()
  backLabel()
  showPanes()
  panel.querySelector('.settings-pane').scrollTop = 0
  if (phone.matches && !showIndex) $('#back').focus({ preventScroll: true })
}
/** False when the owner keeps unsaved changes. */
export function closeSettings() {
  if (!panel.open) return true
  if (!canLeave()) return false
  panel.close()
  client.preferences(null)
  history.replaceState(null, '', returnTo)
  document.title = 'Waddleby'
  showPanes()
  return true
}
/** Closes the settings without asking and drops what they showed. */
export function leaveSettings(to) {
  if (panel.open) panel.close()
  client.preferences(null)
  for (const part of ['#profile', '#list', '#plugin-list', '#settings-nav']) $(part).replaceChildren()
  returnTo = to
  history.replaceState(null, '', to)
  document.title = 'Waddleby'
}
$('#close-settings').onclick = () => closeSettings()
const inSection = () => phone.matches && !panel.classList.contains('index-only')
function backLabel() {
  $('#back').ariaLabel = $('#back').title = !inSection() ? 'Back to chats' : location.hash === labPage ? 'Back to Activity' : 'Back to settings'
}
$('#back').onclick = () => {
  if (!inSection()) return openSidebar()
  if (location.hash === labPage) return choose('activity')
  choose('')
  $('#settings-nav button')?.focus()
}
function settingsKey() {
  return location.hash === '#plugins' ? 'connectors' : location.hash.split('/')[1]
}
$('#query').oninput = () => navigation(settingsKey() || (phone.matches ? '' : 'account'))
$('#query').onkeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    $('#settings-nav button')?.click()
  }
}
phone.onchange = () => {
  if (panel.open) {
    const index = phone.matches && !settingsKey()
    panel.classList.toggle('index-only', index)
    $('#settings-title').textContent =
      phone.matches && !index ? $('#page-title').textContent : 'Settings'
    backLabel()
  }
}
export function route() {
  if (!app.state?.identity.rev || app.preparing) return
  const settings = location.hash === '#plugins' || /^#settings(?:\/|$)/.test(location.hash)
  const pane = $('#workspace')
  document.body.classList.add('in-workspace')
  const initial = pane.hidden
  pane.hidden = false
  if (settings) {
    if (initial) client.open(app.state)
    if (!panel.open) $('#query').value = ''
    showSettings(settingsKey())
    const setup = /^#settings\/connectors\/([a-z][a-z0-9_]*)(?:\/([a-z0-9_]+))?$/.exec(location.hash)
    if (setup) {
      history.replaceState(null, '', '#settings/connectors')
      const group = app.state.groups[setup[1]]
      const profile = setup[2] && group?.entries?.find(item => item.id === setup[2])
      if (!group || (setup[2] && !profile)) notice('This connector is gone.')
      else edit(setup[1], profile || {})
    }
    return
  }
  if (panel.open) {
    if (!canLeave()) {
      history.replaceState(
        null,
        '',
        '#settings/' + ($('#settings-nav [aria-current]')?.dataset.page || 'account'),
      )
      return
    }
    panel.close()
    client.preferences(null)
    showPanes()
  }
  const path = location.hash || '#chat'
  if (initial || returnTo !== path) client.open(app.state)
  returnTo = path
  document.title = 'Waddleby'
}
