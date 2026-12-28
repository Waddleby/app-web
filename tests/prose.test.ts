// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import './page'

const { div, prose } = await import('../src/workspace/parts')
const lay = (text: string) => prose(div(''), text).innerHTML

test('headings, lists, tables and code are laid out', () => {
  expect(lay('# Trip\n\nBring **both**.\nToday.\n\n- Socks\n- Shirts\n')).toBe('<h2>Trip</h2><p>Bring <strong>both</strong>.\nToday.</p><ul><li>Socks</li><li>Shirts</li></ul>')
  expect(lay('| A | B |\n| --- | --- |\n| 1 \\| 2 | 3 |\nafter')).toBe(
    '<div class="table-frame" role="group" aria-label="Table" tabindex="0"><table><thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody><tr><td>1 | 2</td><td>3</td></tr></tbody></table></div><p>after</p>')
  expect(lay('```\n# not a heading\n```')).toBe('<pre># not a heading</pre>')
})
test('markup is shown as text and unfinished syntax stays readable', () => {
  expect(lay('# <img src=x>\n<script>1</script>')).toBe('<h2>&lt;img src=x&gt;</h2><p>&lt;script&gt;1&lt;/script&gt;</p>')
  expect(lay('```\nopen')).toBe('<p>```\nopen</p>')
  expect(lay('| only a line |')).toBe('<p>| only a line |</p>')
})

const table = (text: string) => {
  const at = prose(div(''), text)
  return { at, rows: [...at.querySelectorAll('tr')].map((row) => [...row.children].map((cell) => cell.textContent)) }
}
test('columns follow the marks of the divider', () => {
  const { at } = table('Deals:\n| Name | Price | Left |\n| --- | ---: | :---: |\n| Grill | 24.90 | 89% |')
  expect([...at.querySelectorAll('td')].map((cell) => cell.className)).toEqual(['', 'end', 'middle'])
  expect(at.firstElementChild!.outerHTML).toBe('<p>Deals:</p>')
})
test('a table keeps all its words when cells are missing, extra or without outer pipes', () => {
  expect(table('| A | B | C |\n|---|---|\n| 1 |\n| 1 | 2 | 3 | 4 |\n| 1 | 2 | 3 | |').rows).toEqual([['A', 'B', 'C'], ['1', '', ''], ['1', '2', '3 | 4'], ['1', '2', '3']])
  expect(table('A | B\n--- | ---\n1 | 2\n- not | a row').rows).toEqual([['A', 'B'], ['1', '2']])
  expect(table('| A | B |\n|---|---|\n| 1 | 2 \\|').rows[1]).toEqual(['1', '2 |'])
  expect(table('| A | B |\n|---|---|').rows).toEqual([['A', 'B']])
})
test('cells hold links, bold words and code, and nothing else', () => {
  const { at } = table('| A | B |\n|---|---|\n| **[Grill](https://deals.example/1)** | [**Lamp**](https://deals.example/2) |\n| `a \\| b` | <b>x</b> [y](javascript:alert) |')
  expect([...at.querySelectorAll('a')].map((a) => [a.textContent, a.href, a.rel])).toEqual([['Grill', 'https://deals.example/1', 'noopener noreferrer'], ['Lamp', 'https://deals.example/2', 'noopener noreferrer']])
  expect(at.querySelector('code')!.textContent).toBe('a | b')
  expect(at.querySelector('b')).toBeNull()
  expect(at.textContent).toContain('<b>x</b> [y](javascript:alert)')
})
test('pipes in sentences and in code are not a table', () => {
  for (const text of ['Use a | b here.\nOr c | d.', 'a | b\n---', '| A | B |\nno divider', '| A | B |\n| - x | y |', '```sh\n| A | B |\n|---|---|\n```', '~~~\n| A | B |\n|---|---|\n~~~', '  ```\n| A | B |\n|---|---|\n  ```', '```\n| A | B |\n|---|---|'])
    expect(table(text).rows, text).toEqual([])
})
