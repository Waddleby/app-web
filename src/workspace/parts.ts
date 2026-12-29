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
      target.append(words(el('strong'), piece.slice(2, -2)))
    else if (piece.startsWith('`') && piece.endsWith('`'))
      target.append(el('code', '', piece.slice(1, -1)))
    else {
      const m = piece.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/)
      if (m || /^https?:\/\//.test(piece)) {
        const a = el('a', '', m ? '' : piece), bold = m && /^\*\*(.+)\*\*$/.exec(m[1]!)
        if (m) a.append(bold ? el('strong', '', bold[1]) : m[1]!)
        a.href = m ? m[2]! : piece
        a.rel = 'noopener noreferrer'
        a.target = '_blank'
        target.append(a)
      } else target.append(piece)
    }
  }
  return target
}
const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll('\\|', '|'))
/** How each column of a table is aligned, if its head and the line below it start one. */
function columns(head: string, below = '') {
  const marks = cells(below), piped = [head, below].every((line) => line.trim().startsWith('|'))
  if (!below.includes('|') || !below.includes('-') || !marks.every((mark) => /^:?-*:?$/.test(mark))) return
  // With pipes around it, a line is meant as a table even if the model counted wrong.
  if (!piped && (marks.length < 2 || cells(head).length !== marks.length)) return
  return marks.map((mark) => (!mark.endsWith('-:') ? '' : mark.startsWith(':') ? 'middle' : 'end'))
}
const isRow = (line = '') => line.trim().startsWith('|') || (cells(line).length > 1 && !/^\s*([-*] |#{1,6} |```|~~~)/.test(line))
function grid(head: string, align: string[], rows: string[]) {
  const names = cells(head), size = Math.max(names.length, align.length), table = el('table'), frame = div('table-frame')
  const fill = (row: HTMLTableRowElement, tag: 'th' | 'td', line: string) => {
    const all = cells(line)
    // Words after the last column stay readable in it.
    const kept = all.length > size ? [...all.slice(0, size - 1), all.slice(size - 1).filter(Boolean).join(' | ')] : all
    for (let n = 0; n < size; n++) {
      const cell = words(el(tag, align[n]), kept[n])
      if (cell instanceof HTMLTableCellElement && tag === 'th') cell.scope = 'col'
      row.append(cell)
    }
  }
  fill(table.createTHead().insertRow(), 'th', head)
  const body = table.createTBody()
  for (const line of rows) fill(body.insertRow(), 'td', line)
  // A wide table scrolls in its frame, also with the keyboard.
  frame.setAttribute('role', 'group')
  frame.setAttribute('aria-label', 'Table')
  frame.tabIndex = 0
  frame.append(table)
  return frame
}
/** Lays out the headings, lists, tables and code of a reply or document. Everything else stays as written. */
export function prose<T extends Element>(target: T, text = '') {
  const lines = text.split(/\r?\n/)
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
    const heading = /^(#{1,6}) (.+)$/.exec(line), fence = /^\s*(`{3,}(?!.*`)|~{3,})/.exec(line)?.[1]
    const align = columns(line, lines[i + 1])
    if (heading) {
      flush()
      target.append(words(el(heading[1]!.length < 3 ? 'h2' : 'h3'), heading[2]))
    } else if (bullet) {
      flush()
      if (!items) target.append((items = el('ul')))
      items.append(words(el('li'), bullet[1]))
    } else if (fence) {
      const end = lines.findIndex((next, n) => n > i && next.trim().startsWith(fence) && !next.trim().replaceAll(fence[0]!, ''))
      // Code without an end goes on to the last line.
      if (end < 0) {
        plain.push(...lines.slice(i))
        break
      }
      flush()
      target.append(el('pre', '', lines.slice(i + 1, end).join('\n')))
      i = end
    } else if (align) {
      flush()
      let end = i + 2
      while (isRow(lines[end])) end++
      target.append(grid(line, align, lines.slice(i + 2, end)))
      i = end - 1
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
export function entry(label: string, value: string | undefined, save: (text: string) => unknown, multiline = false, help = '') {
  show(label)
  const field = el(multiline ? 'textarea' : 'input')
  field.value = value ?? ''
  field.required = true
  field.setAttribute('aria-label', label)
  const submit = el('button', 'primary', 'Save')
  editor.append(field)
  if (help) editor.append(el('p', '', help))
  editor.append(submit)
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
