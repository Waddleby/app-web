// Lets the owner pick the mailbox that Pip searches for SBB tickets.
import { request } from './form'
import { tools } from './services'
import { app } from './state'
import { notice } from '../ui/dialog'
import { button, el, reason } from '../ui/dom'

interface Account { id: string; name: string; service: string; tools: { name: string; mode: string; locked?: string }[] }
interface Profile { id: string; poll: boolean }
const mailboxes = () => (tools.accounts() as Account[]).filter((a) => a.service === 'gmail')

/** The saved mailbox, or nothing once it is disconnected. The server refuses a profile with an unknown one. */
export function connectedMailbox(id?: string) {
  return mailboxes().find((a) => a.id === id)?.id
}

const latest = async () => await request() as typeof app.state

async function save(profile: string, mailbox: string) {
  // Watching a journey or importing a file changes the revision, so read it again first.
  const group = (await latest()).groups.sbb
  const saved = group?.entries.find((e) => e.id === profile)
  if (!group || !saved) throw Error('This profile changed. Reopen Places & Travel.')
  const { gmail: _, ...entry } = saved
  await request({ service: 'sbb', rev: group.rev, formRev: group.formRev, entry: mailbox ? { ...entry, gmail: mailbox } : entry })
}

export function ticketMailbox(box: Element, profile: Profile, saved: () => void) {
  const entry = app.state.groups.sbb?.entries.find((e) => e.id === profile.id)
  if (!entry) return
  const known = mailboxes()
  const current = typeof entry.gmail === 'string' ? entry.gmail : ''
  if (!known.length && !current) {
    box.append(el('small', '', 'To find tickets in your email, connect Gmail in Connectors.'))
    return
  }
  const label = el('label', '', 'Find tickets in my email'), input = el('select')
  input.append(new Option('Off', ''), ...known.map((a) => new Option(a.name, a.id)))
  const mailbox = known.find((a) => a.id === current)
  if (current && !mailbox) {
    const gone = new Option('Disconnected mailbox', current)
    gone.disabled = true
    input.append(gone)
  }
  input.value = current
  label.append(input)
  box.append(label, el('small', '', 'Checks up to ten SBB purchase emails from the last 90 days.'))
  input.onchange = async () => {
    if (profile.poll && !confirm('Change the mailbox? This pauses automatic checks, including a watched journey, until you turn them on again in SBB permissions.')) {
      input.value = current
      return
    }
    input.disabled = true
    try {
      await save(profile.id, input.value)
    } catch (error) {
      notice(reason(error))
      input.value = current
      input.disabled = false
      return
    }
    try {
      app.state = await latest()
      await tools.load(app.state.groups)
      notice(profile.poll ? 'Mailbox saved. Automatic checks are paused' : 'Mailbox saved')
      saved()
    } catch {
      notice('Saved. Refresh to see the latest settings.')
    }
  }
  if (mailbox && !['search_threads', 'get_message'].every((name) => mailbox.tools.some((t) => t.name === name && t.mode === 'allow' && !t.locked)))
    box.append(
      el('small', '', 'To read these emails, set Search threads and Get message to Always allow for this mailbox.'),
      button('Gmail permissions', () => tools.show(mailbox), 'secondary'),
    )
}
