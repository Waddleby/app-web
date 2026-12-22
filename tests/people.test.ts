// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'
import { find, serve, settle } from './page'

const { peopleEditor, suggestions } = await import('../src/settings/people')
const { editor } = await import('../src/ui/dialog')

const person = { contactId: 'c1', name: 'Kim', emails: ['kim@example.org'] }
const work = { id: 'work.gmail', service: 'gmail', label: 'Work', seen: ['kim@example.org'] }
const linked = { account: work.id, key: 'kim@example.org', inactive: false }

test('suggests only one exact, unlinked address on a supported account', () => {
  const namesake = { contactId: 'c2', name: 'Kim', emails: ['other@example.org'] }
  expect(suggestions([person, namesake], [work], [])).toMatchObject([{ contact: person }])
  expect(suggestions([person, { ...person, contactId: 'c3' }], [work], [])).toEqual([])
  expect(suggestions([person], [work], [linked])).toEqual([])
  expect(suggestions([person], [{ ...work, seen: ['other@example.org'] }], [])).toEqual([])
  expect(suggestions([person], [{ ...work, service: 'slack' }], [])).toEqual([])
})
test('links after confirmation, fenced by the current revision, and can unlink', async () => {
  let rev = 'r1', links: object[] = []
  const edits: object[] = []
  serve(({ path, body }) => {
    expect(path).toBe('/v1/settings/people')
    if (body.action === 'list') return { rev, links, contacts: [person], enabled: true, targets: [work] }
    edits.push(body)
    links = body.action === 'link' ? [{ ...linked, id: 'l1', name: 'Kim', label: 'Work' }] : []
    rev = 'r2'
  })
  peopleEditor((s) => s, { id: 'work.contacts', name: 'Work' })
  await settle()
  find('Confirm link', editor)!.click()
  await settle()
  await vi.waitFor(() => expect(find('Unlink', editor)).toBeTruthy())
  find('Unlink', editor)!.click()
  await vi.waitFor(() => expect(editor.textContent).toContain('No links yet.'))
  expect(edits).toEqual([
    { action: 'link', book: 'work.contacts', rev: 'r1', contact: 'c1', account: 'work.gmail', key: 'kim@example.org' },
    { action: 'remove', book: 'work.contacts', rev: 'r2', id: 'l1' },
  ])
})
