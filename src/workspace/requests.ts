import type { Presentation, Request } from '../api/contract'
import { dialog, editor } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty } from '../ui/format'
import { composer } from './composer'
import { act, disclosure, div, entry, show } from './parts'
import { answers, store } from './store'
import { threadRequest } from './threads'
import { type Action, type Fields, work } from './sync'
import { draft, topicName } from './topics'

export function pending() {
  return store.ws.requests.filter(
    (r) =>
      r.state === 'pending' &&
      !store.ws.snoozes?.some((s) => s.target === r.id && Date.parse(s.until) > Date.now()),
  )
}
export function ask(r: Request) {
  if (r.presentation?.kind === 'coding_question' && r.presentation.version === 1) return threadRequest(r)
  const card = div('answer-card'),
    p = r.proposal,
    c: Partial<Presentation> = r.presentation || {},
    question = p.tool === 'ask_feedback'
  card.dataset.request = r.id
  const prompt = c.prompt || p.detail || p.title || pretty(p.tool)
  card.append(el('strong', '', prompt))
  if (r.state !== 'pending') {
    const receipt = disclosure(
      r.answer || pretty(r.state),
      list(c.options)
        .map((o) => (c.selected?.includes(o.id) ? '✓ ' : '') + o.label)
        .join('\n') || pretty(r.state),
    )
    card.append(receipt)
    if (r.state === 'answered' && question && r.messageId && r.topicId === (store.topic || store.page.chatId))
      card.append(
        act(
          'Correct answer',
          () => {
            draft().quote = { id: r.messageId, body: prompt, correction: r.id }
            composer()
            $('#compose-text').focus()
          },
          'inline-link',
        ),
      )
    return card
  }
  if (p.tool === 'connector_write') {
    card.replaceChildren(letter(r))
    return card
  }
  const actions = div('row-actions')
  async function resolve<A extends Action>(action: A, data: Omit<Fields<A>, 'target'>) {
    await work(action, { target: r.id, ...data } as Fields<A>)
    answers.delete(r.id)
    if (dialog.open) dialog.close()
  }
  if (p.tool === 'booking_draft' && c.version === 1) {
    const rev = r.targetRev
    card.prepend(el('small', '', [p.title, p.destination].filter(Boolean).join(' · ')))
    actions.append(
      act('Edit draft', () =>
        entry(
          'Edit draft',
          p.detail,
          (body) => resolve('edit_draft', { title: p.title ?? '', answer: body, rev }),
          true,
        ),
      ),
      act('Dismiss', () => resolve('dismiss_draft', { rev })),
    )
    if (r.canReview)
      actions.append(act('Review for sending', () => resolve('review_booking', { rev }), 'primary'))
    card.append(actions)
    return card
  }
  if (question && c.version === 1) {
    const saved = answers.get(r.id) || { ids: new Set<string>(), text: '' }
    answers.set(r.id, saved)
    const options: [HTMLButtonElement, string][] = []
    for (const o of list(c.options)) {
      const option = act(
        o.label,
        () => {
          const selected = saved.ids.has(o.id)
          if (c.mode !== 'multiple') saved.ids.clear()
          if (selected) saved.ids.delete(o.id)
          else saved.ids.add(o.id)
          paint()
        },
        'poll-choice',
      )
      options.push([option, o.id])
      card.append(option)
    }
    const reply = el('input')
    reply.type = c.input === 'date' ? 'date' : 'text'
    reply.placeholder = 'Write an answer'
    reply.value = saved.text
    reply.setAttribute('aria-label', reply.placeholder)
    const send = act(
      'Send answer',
      async () => {
        const ids = options.filter(([, id]) => saved.ids.has(id)).map(([, id]) => id)
        await resolve('answer', {
          ...(ids.length ? { selections: ids } : {}),
          answer: reply.value.trim(),
        })
      },
      'primary',
    )
    function paint() {
      for (const [button, id] of options) button.setAttribute('aria-pressed', String(saved.ids.has(id)))
      send.disabled = !saved.ids.size && !reply.value.trim()
      reply.placeholder = saved.ids.size ? 'Add a note (optional)' : 'Write an answer'
    }
    reply.oninput = () => {
      saved.text = reply.value
      paint()
    }
    reply.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault()
        send.click()
      }
    }
    card.append(reply)
    paint()
    actions.append(send)
  } else {
    card.append(disclosure('Review details', p))
    if (r.blocked) card.append(el('small', '', r.blocked))
    else if (
      c.version === 1 &&
      [
        'ask_permission',
        'create_topic',
        'link_topic',
        'create_task',
        'run_task',
        'update_topic',
        'update_task',
        'save_memory',
      ].includes(p.tool)
    ) {
      actions.append(
        act(
          'Review',
          () => {
            show('Review request', prompt)
            editor.append(
              el('pre', '', JSON.stringify(p, null, 2)),
              act('Approve once', () => resolve('approve', {}), 'primary'),
            )
          },
          'primary',
        ),
      )
    } else card.append(el('small', '', 'Open the Apple app to review this.'))
  }
  actions.prepend(act('Decline', () => resolve('decline', {})))
  card.append(actions)
  return card
}
const changes: Record<string, [question: string, approve: string, refuse: string]> = {
  create_email: ['Send this email?', 'Send', 'Don’t send'], create_event: ['Add this event?', 'Add', 'Don’t add'],
  create_comment: ['Post this comment?', 'Post', 'Don’t post'],
}
/**
 * One change in another app, exactly as the server will make it. Every field of the proposal is on
 * the page, because the digest covers all of them and the owner can only approve what they can see.
 */
export function letter(r: Request) {
  const { tool: _tool, integration, operation, destination, title, detail, goal, followUp, ...rest } = r.proposal
  const [question, yes, no] = (Object.hasOwn(changes, operation ?? '') && changes[operation!]) || ['Approve this change?', 'Approve', 'Don’t approve']
  const box = div('letter-card'), fields = el('dl')
  const field = (label: string, value?: string) => {
    if (!value) return
    const pair = div('')
    pair.append(el('dt', '', label), el('dd', '', value))
    fields.append(pair)
  }
  const mail = integration === 'google' && operation === 'create_email', event = integration === 'google' && operation === 'create_event'
  field(mail ? 'From' : 'Account', r.account || 'Unavailable')
  if (!mail && !event) {
    field('App', pretty(integration))
    field('Action', pretty(operation))
  }
  field('Before', r.before)
  if (event) field('Calendar', 'Primary, no guests')
  if (!event || destination !== 'primary') field(mail ? 'To' : 'Where', destination)
  field(mail ? 'Subject' : 'Title', title)
  // The server writes an event as “start / end”.
  const [starts, ends, ...more] = event ? (detail ?? '').split(' / ') : []
  const times = !!starts && !!ends && !more.length
  if (times) {
    field('Starts', starts)
    field('Ends', ends)
  }
  for (const [key, value] of Object.entries(rest)) field(pretty(key.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase())), typeof value === 'string' ? value : JSON.stringify(value))
  box.append(el('h2', '', question), fields)
  if (detail && !times) box.append(el('p', 'letter', detail))
  if (goal || followUp) {
    const then = el('details', 'fold')
    then.append(el('summary', '', 'Afterwards'), el('p', '', 'Waits for: ' + (goal || 'an answer')))
    if (followUp) then.append(el('p', '', 'If nothing arrives, you get this draft to review:'), el('p', 'letter', followUp))
    box.append(then)
  }
  if (r.evidence) box.append(disclosure('What led to this', r.evidence))
  const decide = async <A extends Action>(action: A, data: Omit<Fields<A>, 'target'>) => {
    await work(action, { target: r.id, ...data } as Fields<A>)
    if (dialog.open) dialog.close()
  }
  const expired = !!r.expiresAt && Date.parse(r.expiresAt) <= Date.now()
  const exact = r.presentation?.version === 1 && r.delivery === 'pending' && !!r.account && /^[0-9a-f]{64}$/.test(r.digest ?? '')
  if (expired || r.blocked || !exact)
    box.append(el('p', 'letter-note', expired ? 'This request has expired.' : r.blocked || 'Open the Apple app to review this.'))
  else box.append(el('p', 'letter-note', store.ws.identity.name + ' does this once, exactly as shown.'))
  const bar = div('row-actions')
  if (!expired) bar.append(act(no, () => decide('decline', {}), 'secondary'))
  if (exact && !expired && !r.blocked) bar.append(act(yes, () => decide('confirm_write', { digest: r.digest! }), 'primary'))
  if (bar.childElementCount) box.append(bar)
  return box
}
export function requestView(r: Request) {
  show('Needs you', topicName(r.topicId))
  editor.append(ask(r))
}
