import { dialog, editor, modal, notice } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'
import { icon } from '../ui/icons'
import { content } from './layout'

// A declaration, because modules that import each other build their frames with it.
export function div(cls: string, text?: string | number) {
  return el('div', cls, text)
}
export function act(label: string, handler: () => unknown, cls = '') {
  return button(
    label,
    async (e) => {
      const b = e.currentTarget as HTMLButtonElement
      if (b.disabled) return
      b.disabled = true
      try {
        await handler()
      } catch (err) {
        notice(reason(err))
      } finally {
        b.disabled = false
      }
    },
    cls,
  )
}
export function symbol(key: string, label: string, handler: () => unknown) {
  const b = act('', handler, 'round')
  b.append(icon(key))
  b.setAttribute('aria-label', label)
  b.title = label
  return b
}
export function words<T extends Element>(target: T, text?: string) {
  for (const piece of (text || '').split(
    /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s<>]+)/g,
  )) {
    if (piece.startsWith('**') && piece.endsWith('**'))
      target.append(el('strong', '', piece.slice(2, -2)))
    else if (piece.startsWith('`') && piece.endsWith('`'))
      target.append(el('code', '', piece.slice(1, -1)))
    else {
      const m = piece.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/)
      if (m || /^https?:\/\//.test(piece)) {
        const a = el('a', '', m ? m[1] : piece)
        a.href = m ? m[2]! : piece
        a.rel = 'noopener noreferrer'
        a.target = '_blank'
        target.append(a)
      } else target.append(piece)
    }
  }
  return target
}
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll('\\|', '|'))
/** Lays out the headings, lists, tables and code of a document. Everything else stays as written. */
export function prose<T extends Element>(target: T, text = '') {
  const lines = text.split('\n')
  let plain: string[] = [], items: HTMLElement | null = null
  const flush = () => {
    const body = plain.join('\n').replace(/^\n+|\s+$/g, '')
    if (body) target.append(words(el('p'), body))
    plain = []
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const bullet = /^[-*] (.+)$/.exec(line)
    if (!bullet) items = null
    const heading = /^(#{1,6}) (.+)$/.exec(line)
    if (heading) {
      flush()
      target.append(words(el(heading[1]!.length < 3 ? 'h2' : 'h3'), heading[2]))
    } else if (bullet) {
      flush()
      if (!items) target.append((items = el('ul')))
      items.append(words(el('li'), bullet[1]))
    } else if (line.startsWith('```')) {
      const end = lines.findIndex((next, n) => n > i && /^```\s*$/.test(next))
      if (end < 0) {
        plain.push(line)
        continue
      }
      flush()
      target.append(el('pre', '', lines.slice(i + 1, end).join('\n')))
      i = end
    } else if (line.trim().startsWith('|') && /^[\s|:-]*-[\s|:-]*$/.test(lines[i + 1] ?? '')) {
      flush()
      const table = el('table')
      const head = table.createTHead().insertRow()
      for (const cell of cells(line)) head.append(words(el('th'), cell))
      const body = table.createTBody()
      for (i += 2; lines[i]?.trim().startsWith('|'); i++) {
        const row = body.insertRow()
        for (const cell of cells(lines[i]!)) words(row.insertCell(), cell)
      }
      i--
      const frame = div('table-frame')
      frame.append(table)
      target.append(frame)
    } else plain.push(line)
  }
  flush()
  return target
}
export function show(title: string, description = '') {
  modal(title, description)
  editor.classList.add('web-detail')
  const close = act('×', () => dialog.close(), 'detail-close')
  close.setAttribute('aria-label', 'Close')
  editor.firstElementChild!.append(close)
  return editor
}
dialog.addEventListener('close', () => editor.classList.remove('web-detail'))
export function disclosure(label: string, description: unknown) {
  const details = el('details', 'fold')
  details.append(
    el('summary', '', label),
    el(
      'pre',
      '',
      typeof description === 'string' ? description : JSON.stringify(description, null, 2),
    ),
  )
  return details
}
export function item(parent: Element, label: string, detail?: string, action?: () => unknown) {
  const row = div('workspace-row'),
    main = action ? act('', action, 'row-main') : div('row-main')
  main.append(el('strong', '', label))
  if (detail) main.append(el('small', '', detail))
  row.append(main)
  parent.append(row)
  return row
}
export function entry(label: string, value: string | undefined, save: (text: string) => unknown, multiline = false) {
  show(label)
  const field = el(multiline ? 'textarea' : 'input')
  field.value = value ?? ''
  field.required = true
  field.setAttribute('aria-label', label)
  const submit = el('button', 'primary', 'Save')
  editor.append(field, submit)
  field.focus()
  field.select()
  editor.onsubmit = async (e) => {
    e.preventDefault()
    if (!field.value.trim() || submit.disabled) return
    submit.disabled = true
    try {
      await save(field.value.trim())
      dialog.close()
    } catch (e) {
      notice(reason(e))
    } finally {
      submit.disabled = false
    }
  }
}
export function empty(text: string, help = '', parent: Element = content, symbol = 'chat') {
  const area = div('room-empty')
  area.append(icon(symbol), el('strong', '', text))
  if (help) area.append(el('p', '', help))
  parent.append(area)
}
export function moreRows(parent: Element, title: string, open: () => unknown) {
  const more = act('Show more', open, 'inline-link')
  more.setAttribute('aria-label', 'Show more ' + title.toLowerCase())
  parent.append(more)
}
