import { call } from '../api/access'
import type { CodingProjects, GatewayAccount } from '../api/contract'
import { dialog, editor, modal } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'

const day = (at: string) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
/** What the connector list says about one linked T3 Code. */
export function codingLabel(a: Pick<GatewayAccount, 'accessIssue' | 'projects' | 'expires'>) {
  if (a.accessIssue === 'sign_in' || (a.expires && Date.parse(a.expires) <= Date.now())) return 'Sign in again'
  const shared = a.projects ? a.projects + (a.projects === 1 ? ' project shared' : ' projects shared') : 'Choose projects'
  return a.expires && Date.parse(a.expires) - Date.now() < 7 * 86_400_000 ? shared + ' · Sign in again by ' + day(a.expires) : shared
}

export function codingEditor(account: Pick<GatewayAccount, 'id' | 'name'>, saved: () => unknown = () => {}) {
  modal('Projects · ' + account.name)
  editor.classList.add('permissions')
  editor.append(el('p', '', 'Pip sees the threads and messages of the projects you share, including code in a message, and sends them to its model provider. It never sees commands or files, and it can’t answer or start anything.'))
  const status = el('p', 'blank', 'Loading your projects…')
  status.setAttribute('role', 'status')
  const cancel = button('Cancel', () => dialog.close())
  editor.append(status, cancel)
  void load()

  async function load() {
    try {
      const page = await call('/coding', 'POST', { action: 'list', id: account.id })
      if (status.isConnected) render(page)
    } catch (e) {
      status.textContent = reason(e)
    }
  }

  function render(page: CodingProjects) {
    const choices = page.choices ?? []
    if (!choices.length && !page.projects.length) { status.textContent = 'T3 Code has no projects yet.'; return }
    const picked = new Set(page.projects), before = [...picked].sort().join('\n')
    const rows = el('div', 'permission-list')
    // A deleted project can only be removed from the selection.
    const gone = page.projects.filter((id) => !choices.some((c) => c.id === id))
    for (const id of gone) picked.delete(id)
    for (const c of [...choices].sort((a, b) => a.title.localeCompare(b.title))) {
      const row = el('label', 'permission-row'), input = el('input')
      input.type = 'checkbox'
      input.checked = picked.has(c.id)
      input.onchange = () => { if (input.checked) picked.add(c.id); else picked.delete(c.id); summary() }
      row.append(el('span', '', c.title), input)
      rows.append(row)
    }
    const count = el('small', 'home-count'), error = el('p', 'error')
    count.setAttribute('role', 'status')
    error.setAttribute('role', 'alert')
    error.hidden = true
    const save = button('Save projects', submit, 'primary'), footer = el('div', 'actions')
    footer.append(count, cancel, save)
    status.remove()
    editor.append(rows)
    if (page.expires) editor.append(el('small', '', 'Signed in until ' + day(page.expires) + '. T3 Code can’t extend a sign-in.'))
    editor.append(error, footer)
    summary()

    function summary() {
      count.textContent = picked.size ? picked.size + ' shared' : 'Nothing shared'
      save.disabled = [...picked].sort().join('\n') === before
    }
    async function submit() {
      save.disabled = true
      editor.inert = true
      error.hidden = true
      try {
        await call('/coding', 'POST', { action: 'save', id: account.id, rev: page.rev, projects: [...picked].sort() })
        dialog.close()
        await saved()
      } catch (e) {
        error.textContent = reason(e)
        error.hidden = false
        save.disabled = false
      } finally { editor.inert = false }
    }
  }
}
