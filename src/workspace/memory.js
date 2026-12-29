import { dialog, editor } from '../ui/dialog'
import { el } from '../ui/dom'
import { lastDay, list, pretty, uuid, when } from '../ui/format'
import { act, disclosure, div, entry, item, moreRows, show, symbol } from './parts'
import { store } from './store'
import { schedule, work } from './sync'
import { topicName } from './topics'

function originLabel(note) {
  if (note.sourceTopic && note.sourceTopic !== store.page.chatId)
    return 'From ' + topicName(note.sourceTopic)
  if (note.evidence) return 'Based on ' + note.evidence + (note.evidence === 1 ? ' message' : ' messages')
  return ''
}
export function learning(parent, book, expanded = false) {
  if (store.topic || book.book !== store.page.chatId) return
  const labels = {
    saved: 'Saved a memory', suggested: 'Suggested a memory', confirmed: 'Confirmed a lesson',
    inferred: 'Noticed a pattern', shortened: 'Suggested shorter wording',
    skill_proposed: 'Suggested a skill', skill_enabled: 'Enabled a skill',
    skill_paused: 'Paused a skill', skill_missed: 'Paused a skill', skill_helpful: 'Helpful skill',
  }
  const entries = list(store.ws.learning)
  if (!expanded) parent.append(el('h2', '', 'Learning history'))
  if (!entries.length) parent.append(el('p', '', 'New lessons and skills will appear here.'))
  for (const event of expanded ? entries : entries.slice(0, 2)) {
    const note = book.notes.find(n => n.id === event.noteId)
    const skill = list(store.ws.personalSkills).find(s => s.id === event.skillId && s.topicId === store.page.chatId)
    const title = note?.lesson === 'episode' ? 'Past experience' : pretty(note?.lesson)
    const reason = [labels[event.kind] || 'Adjusted your routine', title, when(event.at),
      note && originLabel(note), note?.disputed && 'Needs review'].filter(Boolean).join(' · ')
    if (note) {
      const titleLine = [labels[event.kind] || 'Learned', title].filter(Boolean).join(' · ')
      const description = [note.concise || note.body, when(event.at), originLabel(note), note.disputed && 'Needs review'].filter(Boolean).join(' · ')
      item(parent, titleLine, description, () => {
        show('Memory details', reason)
        notes(editor, null, [book], note.id)
      })
    } else if (skill) {
      item(parent, skill.title, reason, () => {
        dialog.close()
        location.hash = 'settings/skills'
      })
    } else if (event.explanation) {
      item(parent, event.explanation, reason).append(act('Undo', async () => {
        await work('undo_adaptation', {target:event.id})
        if (dialog.open) dialog.close()
      }))
    }
  }
  if (!expanded && entries.length > 2)
    moreRows(parent, 'Learning history', () => learning(show('Learning history'), book, true))
}
export function notes(parent, messageId, books = [store.page.memory, store.page.topicMemory], selected = null) {
  let n = 0
  for (const book of books.filter(Boolean)) {
    const match = book.notes.filter((n) => selected ? n.id === selected : (messageId ? n.savedBy === messageId : !n.profilePage))
    const preview = !messageId && parent !== editor
    if (!messageId) match.sort((a, b) => b.revision - a.revision)
    if (!match.length && messageId) continue
    const sub = book.book !== store.page.chatId
    if (messageId) parent.append(el('h2', '', sub ? topicName(book.book) : 'Global'))
    const save = async (action, note, body) => {
      const change = {
        chatId: store.page.chatId,
        topicId: sub ? book.book : undefined,
        version: book.version,
        action,
        id: note?.id || uuid(),
        body,
        category: !['add', 'edit'].includes(action) ? undefined : note?.category || 'general',
      }
      await store.api.request('memory.change', change, '/memory', true)
      schedule()
    }
    if (preview) {
      const line = div('memory-heading')
      line.append(el('h2', '', sub ? 'Topic memory' : 'Global memory'))
      if (!sub || !store.ws.topics.find((t) => t.id === book.book)?.archived) {
        const add = symbol('plus', 'Add memory', () =>
          entry('New memory', '', (text) => save('add', null, text), true),
        )
        line.append(add)
      }
      parent.append(line)
    }
    for (const note of preview ? match.slice(0, 2) : match) {
      n++
      if (note.profilePage) {
        item(
          parent,
          note.body,
          'Edit in ' + (note.profilePage === 'account' ? 'Account' : store.ws.identity.name),
          () => {
            dialog.close()
            location.hash = 'settings/' + note.profilePage
          },
        )
        continue
      }
      // An older server hides the conversation in both cases, so it offers only Forget.
      const guess =
        ['suggestion', 'inferred'].includes(note.origin) &&
        !!store.page.capabilities?.features?.includes('declineSuggestion')
      const edit = () =>
        entry(
          'Edit memory',
          note.body,
          (text) => save('edit', note, text),
          true,
          'Earlier messages may still contain the old wording. To hide them from Pip, ' +
            (guess ? 'choose Forget the source too.' : 'forget the memory.'),
        )
      const row = item(
        parent,
        messageId ? note.body : note.concise || note.body,
        [
          note.disputed || ['inferred', 'suggestion'].includes(note.origin) ? 'Needs review' : '',
          note.lesson === 'episode' ? 'Past experience' : pretty(note.lesson),
          note.lesson && originLabel(note),
          note.category === 'general' ? '' : pretty(note.category),
          note.area && pretty(note.area),
          note.expires && 'Until ' + lastDay(note.expires),
        ]
          .filter(Boolean)
          .join(' · '),
        edit,
      )
      if (note.concise && !messageId) {
        const review = act(
          'Review shorter wording',
          () => {
            show('Review memory')
            editor.append(
              el('h3', '', 'Original'),
              el('p', '', note.body),
              el('h3', '', 'Shorter wording'),
              el('p', '', note.concise),
              act(
                'Use shorter wording',
                async () => {
                  await save('edit', note, note.concise)
                  dialog.close()
                },
                'primary',
              ),
            )
          },
          'inline-link',
        )
        parent.append(review)
      }
      if (note.examples?.length)
        parent.append(disclosure('Supporting messages', note.examples.join('\n')))
      // Up to four buttons, so they never share a line with the text.
      const buttons = div('row-actions')
      row.classList.add('memory-row')
      row.append(buttons)
      if (note.disputed || note.origin === 'suggestion')
        buttons.append(
          act(
            'Confirm',
            async () => {
              await save('edit', note, note.body)
              if (dialog.open) dialog.close()
            },
            'inline-link',
          ),
        )
      if (guess)
        buttons.append(
          act('Decline', async () => {
            await save('decline', note)
            if (dialog.open) dialog.close()
          }, 'inline-link'),
        )
      buttons.append(
        act('Edit', edit, 'inline-link'),
        act(guess ? 'Forget the source too' : 'Forget', async () => {
          const reach = sub
            ? ' in this topic, or in all topics if a global memory came from it'
            : ', in all topics'
          if (
            confirm(
              (guess ? 'Forget this suggestion and its source?' : 'Forget this memory?') +
                ' Pip also stops using earlier messages, documents and meeting notes' + reach +
                '. You still see them. Tasks, reminders, promises, project details, workflows, watches and ordered research stay. Open questions and browser sessions end. Unconfirmed suggestions go too. ' +
                (guess ? 'To reject only the suggestion, use Decline.' : 'To change only the wording, use Edit.'),
            )
          ) {
            await save(guess ? 'forget_source' : 'forget', note)
            dialog.close()
          }
        }, 'inline-link'),
      )
    }
    if (preview && match.length > 2) {
      const title = sub ? 'Topic memory' : 'Global memory'
      moreRows(parent, 'memories', () => notes(show(title), null, [book]))
    }
  }
  if (!n)
    parent.append(
      el('p', '', messageId ? 'These memories are no longer available.' : 'No saved memories yet.'),
    )
}
