// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import './page'

const { div, prose } = await import('../src/workspace/parts')
const lay = (text: string) => prose(div(''), text).innerHTML

test('headings, lists, tables and code are laid out', () => {
  expect(lay('# Trip\n\nBring **both**.\nToday.\n\n- Socks\n- Shirts\n')).toBe('<h2>Trip</h2><p>Bring <strong>both</strong>.\nToday.</p><ul><li>Socks</li><li>Shirts</li></ul>')
  expect(lay('| A | B |\n| --- | --- |\n| 1 \\| 2 | 3 |\nafter')).toBe(
    '<div class="table-frame"><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1 | 2</td><td>3</td></tr></tbody></table></div><p>after</p>')
  expect(lay('```\n# not a heading\n```')).toBe('<pre># not a heading</pre>')
})
test('markup is shown as text and unfinished syntax stays readable', () => {
  expect(lay('# <img src=x>\n<script>1</script>')).toBe('<h2>&lt;img src=x&gt;</h2><p>&lt;script&gt;1&lt;/script&gt;</p>')
  expect(lay('```\nopen')).toBe('<p>```\nopen</p>')
  expect(lay('| only a line |')).toBe('<p>| only a line |</p>')
})
