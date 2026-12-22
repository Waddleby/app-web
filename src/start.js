import { call } from './api/access'
import { http } from './api/wire'
import { edit } from './settings/connector'
import { request } from './settings/form'
import { route } from './settings/navigation'
import { serviceIcon } from './settings/rows'
import { tools } from './settings/services'
import { app } from './settings/state'
import { saveVoice } from './settings/voices'
import { hatching } from './setup/hatch'
import { setupChat } from './setup/wizard'
import { notice } from './ui/dialog'
import { $, avatar, button, el } from './ui/dom'

export async function refresh() {
  app.state = await request()
  await tools.load(app.state.groups)
  app.names = Object.fromEntries(Object.entries(app.state.groups).map(([id, g]) => [id, g.form.name]))
  $('#unlock').hidden = true
  // Remove the inline SVG definitions before mounting the setup egg.
  $('#unlock .welcome-art')?.replaceChildren()
  $('#lock').hidden = false
  if (app.state.identity.rev && $('#workspace').hidden && !app.preparing) {
    const progress = await call('/setup').catch(() => null)
    if (progress?.stage === 'preparing') {
      return openPreparedChat(hatching($('#setup'),app.state.identity,{el,button}))
    }
  }
  $('#setup').hidden = !!app.state.identity.rev
  if (app.state.identity.rev) route()
  else {
    app.state.voice = await http('/voice').catch(() => null)
    setupChat($('#setup'), app.state, { tools, edit, finish, avatar, icon: serviceIcon, names: app.names, el, button })
  }
}
let setupCommand
async function finish({ name, color, setup, voice }) {
  const data = {
    chatId: app.state.chatId,
    mode: 'codex',
    action: 'set_identity',
    title: name.trim(),
    status: 'custom',
    setup,
    avatar: color,
    rev: 0,
  }
  const signature = JSON.stringify(data)
  if (setupCommand?.signature !== signature) setupCommand = { signature, id: crypto.randomUUID() }
  const root = $('#setup')
  const form = root.firstElementChild
  const scene = hatching(root, { name, color }, { el, button })
  app.preparing = true
  try {
    await request({ identity: { ...data, commandId: setupCommand.id } })
  } catch (error) {
    // A lost acknowledgement can follow a successful commit.
    const current = await request().catch(() => null)
    if (!current?.identity.rev || current.identity.name !== data.title || (current.identity.rev === 1 && current.identity.color !== color)) {
      app.preparing = false
      root.className = 'setup-chat'
      root.replaceChildren(form)
      throw error
    }
    app.state = current
  }
  let voiceIssue = false
  if (voice) {
    try { await saveVoice(voice) } catch { voiceIssue = true }
  }

  app.state.identity = { name: data.title, color, rev: 1 }
  setupCommand = null
  await openPreparedChat(scene, voiceIssue)
}

async function openPreparedChat(scene, voiceIssue = false) {
  app.preparing = true
  const stage = await scene.waitForProfile(() => call('/setup'))
  if (!stage) return
  const prepared = await request().catch(() => null)
  if (prepared?.identity.rev && prepared.chatId === app.state.chatId) app.state = prepared
  history.replaceState(null, '', '#chat')
  await scene.reveal(() => {
    app.preparing = false
    route()
  }, app.state.identity.color)
  if (stage === 'incomplete') notice('Some preferences could not be prepared. Review them in Settings.')
  else if (voiceIssue) notice('Reopen voice settings to select your saved voice.')
}
