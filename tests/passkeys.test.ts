// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'
import { find, serve, settle } from './page'

const { passkeys } = await import('../src/settings/passkeys')

test('a passkey is added only with the browser’s consent, and removed only after a question', async () => {
  vi.stubGlobal('location', { protocol: 'https:', replace: vi.fn() })
  class Credential {
    static parseCreationOptionsFromJSON = (json: unknown) => json
    toJSON() { return { id: 'new' } }
  }
  vi.stubGlobal('PublicKeyCredential', Credential)
  Object.assign(window, { PublicKeyCredential: Credential })
  const create = vi.fn().mockRejectedValueOnce(new DOMException('Not allowed', 'NotAllowedError')).mockResolvedValueOnce(new Credential())
  vi.stubGlobal('navigator', { credentials: { create } })
  const saved: { id: string; name: string }[] = [], removed: object[] = []
  serve(({ path, body }) => {
    if (path.endsWith('/passkeys')) return saved
    if (path.endsWith('/login')) return { create: false, hatched: true, passkey: 'available' }
    if (path.endsWith('/register')) return { id: 'c1', options: { publicKey: {} } }
    if (path.endsWith('/create')) return void saved.push({ id: 'p1', name: 'iCloud Keychain' })
    if (path.endsWith('/revoke')) return void removed.push(body)
    throw Error('Unexpected request ' + path)
  })
  const parent = document.createElement('div')
  document.body.append(parent)
  const add = passkeys(parent)
  await settle()
  expect(add.hidden).toBe(false)
  expect(find('No passkeys yet.', parent)).toBeTruthy()

  add.click()
  await settle()
  expect(document.querySelector('#notice')!.textContent).toBe('No passkey was added.')
  expect(find('No passkeys yet.', parent)).toBeTruthy()

  add.click()
  await settle()
  expect(parent.querySelector('.device-line')!.textContent).toBe('iCloud KeychainRemove')
  const ask = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
  vi.stubGlobal('confirm', ask)
  const remove = find('Remove', parent)!
  remove.click()
  await settle()
  expect(removed).toEqual([])
  remove.click()
  await settle()
  expect(removed).toEqual([{ id: 'p1' }])
})
