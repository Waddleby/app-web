import { app } from './state'
import { button, el } from '../ui/dom'

const paths = {
  sbb: 'M5 16V6q0-3 7-3t7 3v10q0 2-2 2H7q-2 0-2-2ZM5 11h14M8 15h1m6 0h1M9 18l-3 3m9-3 3 3',
  weather: 'M5 19a4 4 0 1 1 1-8a6 6 0 0 1 12 2a3 3 0 1 1 0 6ZM4 5l2 2M11 2v2m7 2 2-2',
  maps: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Zm3-13a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  holidays: 'M3 6h18v15H3zM3 10h18M8 3v5m8-5v5M9 15l2 2 4-4',
  conversation: 'M3 4h14v10H9l-4 3v-3H3z M17 8h4v10h-2v3l-4-3h-5v-4',
  skill: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  plugins: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  sort: 'M3 6h18M6 12h12M9 18h6',
}
export function serviceIcon(id) {
  if (id === 'host') id = 'mcp'
  const declared = app.state?.groups?.[id]?.form?.icon
  const branded = declared === id && /^[a-z][a-z0-9_]*$/.test(id)
  const name = branded || Object.hasOwn(paths, id) ? id : declared || 'generic'
  const n = el('span', 'icon ' + name)
  n.setAttribute('aria-hidden', 'true')
  function fallback() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    const path = document.createElementNS(svg.namespaceURI, 'path')
    path.setAttribute('d', paths[name] || 'M3 6h18v12H3z M7 10h3m-3 4h10')
    svg.append(path)
    n.replaceChildren(svg)
  }
  if (branded) {
    const mark = el('img')
    mark.alt = ''
    mark.onerror = fallback
    mark.src = '/icons/' + id + '.svg'
    n.append(mark)
  } else fallback()
  return n
}
export function row(id, title, description, click, action) {
  const b = button('', click, 'row')
  const words = el('span', 'grow', title)
  if (description) words.append(el('small', '', description))
  if (id) b.append(serviceIcon(id))
  b.append(words, el('span', action === '＋' ? 'plus' : action ? 'good' : 'more', action || '•••'))
  return b
}
export function kind(id) {
  return { mcp: 'MCP servers', connector: 'Connectors' }[app.state.groups[id].form.kind]
}
