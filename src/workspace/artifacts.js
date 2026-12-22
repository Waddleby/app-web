import { el } from '../ui/dom'
import { list } from '../ui/format'
import { icon } from '../ui/icons'
import { documentView } from './documents'
import { fileRow } from './files'
import { content } from './layout'
import { act, div, item } from './parts'
import { store } from './store'
import { topicName } from './topics'

const types = ['Docs', 'Slides', 'Data', 'Images', 'Files', 'Apps']
let kind = '',
  query = '',
  alpha = false
export function artifacts() {
  const bar = div('art-bar'),
    search = el('input')
  search.type = 'search'
  search.className = 'artifact-filter'
  search.placeholder = 'Search by name or topic'
  search.value = query
  search.setAttribute('aria-label', search.placeholder)
  const order = act(alpha ? 'Name ↑' : 'Recent ↓', () => {
    alpha = !alpha
    artifacts()
  })
  bar.append(search, order)
  const grid = div('categories'),
    results = div('art-results')
  content.replaceChildren(bar, grid, results)
  function filter() {
    results.replaceChildren()
    const rows = [
      ...list(store.ws.documents).map((d) => ({ title: d.title, item: d, kind: d.interactive ? 'Apps' : 'Docs', doc: true })),
      ...list(store.ws.files).map((f) => ({
        title: f.name,
        item: f,
        kind:
          f.kind === 'image'
            ? 'Images'
            : /\.(pptx?|key|odp)$/i.test(f.name)
              ? 'Slides'
              : /\.(xlsx?|csv|tsv|numbers|json)$/i.test(f.name)
                ? 'Data'
                : /\.(docx?|pdf|txt|md|rtf)$/i.test(f.name)
                  ? 'Docs'
                  : 'Files',
      })),
    ].filter(
      (r) =>
        (!kind || r.kind === kind) &&
        (r.title + ' ' + topicName(r.item.topicId)).toLowerCase().includes(query.toLowerCase()),
    )
    if (alpha) rows.sort((a, b) => a.title.localeCompare(b.title))
    if (!rows.length) {
      const area = div('room-empty')
      area.append(
        icon('artifacts'),
        el('strong', '', query || kind ? 'No matching artifacts' : 'No artifacts yet'),
        el('p', '', 'Saved documents and shared files will appear here.'),
      )
      results.append(area)
    }
    for (const r of rows) {
      if (r.doc)
        item(results, r.title, topicName(r.item.topicId) + ' · Version ' + r.item.rev, () =>
          documentView(r.item),
        ).prepend(icon(r.kind === 'Apps' ? 'apps' : 'memory'))
      else fileRow(results, r.item)
    }
  }
  for (const [i, label] of types.entries()) {
    const card = act('', () => {
      kind = kind === label ? '' : label
      artifacts()
    })
    card.append(icon(['memory', 'artifacts', 'apps', 'activity', 'clip', 'apps'][i]), el('strong', '', label))
    card.setAttribute('aria-pressed', kind === label)
    grid.append(card)
  }
  search.oninput = () => {
    query = search.value
    filter()
  }
  filter()
}
