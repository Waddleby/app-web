import type { Presentation, Request } from '../api/contract'
import { dialog, editor } from '../ui/dialog'
import { $, el } from '../ui/dom'
import { list, pretty } from '../ui/format'
import { composer } from './composer'
import { act, disclosure, div, entry, show } from './parts'
import { answers, store } from './store'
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
      p.tool === 'connector_write' &&
      r.delivery === 'pending' &&
      r.account &&
      /^[0-9a-f]{64}$/.test(r.digest ?? '')
    ) {
      actions.append(
        act(
          'Review change',
          () => {
            show('Review change', r.account)
            editor.append(
              el('pre', '', JSON.stringify(p, null, 2)),
              el('small', '', r.evidence || ''),
              act(
                'Approve this exact change',
                () => resolve('confirm_write', { digest: r.digest! }),
                'primary',
              ),
            )
          },
          'primary',
        ),
      )
    } else if (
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
    } else card.append(el('small', '', 'Open Waddleby on your Apple device to review this request.'))
  }
  actions.prepend(act('Decline', () => resolve('decline', {})))
  card.append(actions)
  return card
}
export function requestView(r: Request) {
  show('Needs you', topicName(r.topicId))
  editor.append(ask(r))
}
