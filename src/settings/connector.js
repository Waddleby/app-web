import { call } from '../api/access'
import { actions, confirmRemoval } from './form'
import { placeSearch } from './journeys'
import { tools } from './services'
import { app } from './state'
import { refresh } from '../start'
import { check, dialog, editor, field, modal, notice, problem } from '../ui/dialog'
import { button, el } from '../ui/dom'

const loginStates = ['starting', 'qr', 'scanned', 'approving', 'connecting', 'retrying']
function loginPending(view) {
  return ['starting', 'qr', 'scanned', 'approving'].includes(view?.state)
}
function loginMessage(view, name) {
  if (view.state === 'failed') {
    if (view.reason === 'captcha')
      return `${name} asked for a CAPTCHA. Try again, or sign in to ${name} in a browser first.`
    if (view.reason === 'account_in_use') return 'This account is already linked to another profile.'
    return `${name} sign-in failed. Try again.`
  }
  return (
    {
      idle: `Not connected. Sign in with a QR code from ${name} to start monitoring.`,
      starting: 'Preparing a QR code…',
      approving: 'Approved. Finishing sign-in…',
      connecting: 'Signed in. Connecting…',
      retrying: 'Temporarily unavailable. Reconnecting…',
      scope: 'Access to selected conversations changed. Save this profile to reconnect, or sign out and sign in again.',
      expired: 'This QR code expired. Create a new one.',
      cancelled: 'Sign-in cancelled.',
    }[view.state] || 'Checking sign-in…'
  )
}
export function edit(id, item = {}, autoLogin = false) {
  const group = app.state.groups[id],
    schema = group.form
  const oauth = schema.authorization === 'oauth',
    existing = !!item.id
  const title = schema.name
  modal((existing ? 'Edit ' : oauth ? 'Link ' : 'Add ') + title, schema.description)
  if (
    schema.version !== 1 ||
    schema.fields.some(
      (f) =>
        !['text', 'url', 'secret', 'toggle', 'select', 'list', 'number', 'multiline'].includes(f.type),
    )
  ) {
    editor.append(
      el('p', 'error', 'Update this client to edit these settings.'),
      button('Close', () => dialog.close()),
    )
    return
  }
  const deferred = schema.authorization === 'pending'
  const login = schema.authorization === 'login'
  const connected = existing && group.ready?.[item.id] === 'connected'
  let statusLine = null
  if (deferred) {
    editor.append(el('p', 'connector-status', connected
      ? 'Connected. Editing this profile stops the current session.'
      : 'Sign-in unavailable. You can save this profile now. It stays inactive until you sign in.'))
  } else if (login) {
    statusLine = el(
      'p',
      'connector-status',
      !existing
        ? `Save this profile, then sign in with a QR code from ${schema.name}.`
        : connected
          ? 'Connected. Saving changes restarts the current session.'
          : `Not connected. Sign in with a QR code from ${schema.name} to activate this profile.`,
    )
    editor.append(statusLine)
  }
  if (schema.warning) editor.append(el('p', 'connector-warning', schema.warning))
  if (existing) tools.append(editor, item.id)
  const advanced = el('details')
  advanced.append(el('summary', '', 'Advanced settings'))
  for (const f of schema.fields) {
    const area = f.advanced ? advanced : editor
    const fieldName = 'setting-' + f.key
    const value = Object.hasOwn(item, f.key) ? item[f.key] : undefined
    let input
    if (f.type === 'toggle') {
      input = check(area, f.label, fieldName, value ?? f.defaultOn)
      input.required = !!f.required
    } else if(id==='sbb' && f.key==='gmail'){
      const wrap=el('label','',f.label)
      input=el('select')
      input.name=fieldName
      input.add(new Option('No mailbox',''))
      for(const account of tools.accounts().filter(a=>a.service==='gmail'))input.add(new Option(account.name,account.id,false,value===account.id))
      wrap.append(input)
      area.append(wrap)
    } else if (f.type === 'select') {
      const wrap = el('label', '', f.label)
      input = el('select')
      input.name = fieldName
      for (const option of f.options)
        input.add(new Option(option.label, option.value, false, value === option.value))
      wrap.append(input)
      area.append(wrap)
    } else {
      const type = { secret: 'password', multiline: 'textarea', list: 'text' }[f.type] || f.type
      const initial = f.type === 'secret' ? '' : f.type === 'list' ? value?.join(', ') : value
      const keep = existing && f.type === 'secret'
      input = field(
        area,
        f.label,
        fieldName,
        initial ?? '',
        type,
        keep ? 'Leave blank to keep the existing secret' : f.placeholder,
        f.required && !keep,
      )
      if (type === 'number') input.step = 'any'
      if (f.type === 'secret') input.autocomplete = 'new-password'
    }
    if(f.key==='point'||(id==='maps'&&f.key==='destination'))placeSearch(input,area,{el,button})
    const candidates = group.hints?.[item.id]?.[f.key]
    if (f.type === 'list' && candidates?.length) {
      const options = el('div', 'account-hints')
      options.append(el('small', '', 'From linked projects and helpful alerts'))
      for (const value of candidates) {
        const opt = button(
          '＋ ' + value,
          () => {
            const current = input.value
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean)
            if (!current.some((v) => v.toLowerCase() === value.toLowerCase()))
              input.value = [...current, value].join(', ')
            opt.disabled = true
            input.focus()
          },
          'secondary',
        )
        options.append(opt)
      }
      area.append(options)
    }
    if (f.hint) {
      const help = el('small', 'field-hint', f.hint)
      help.id = 'hint-' + f.key
      input.setAttribute('aria-describedby', help.id)
      area.append(help)
    }
    if (f.advanced)
      input.oninvalid = () => {
        advanced.open = true
      }
  }
  if (existing && oauth) check(editor, 'Sign in again to refresh access', 'authorize-again', false)
  if (existing && oauth)
    editor.append(
      el('small', '', 'Changing OAuth access requires sign-in and a new permissions review.'),
    )
  let loginBox = null,
    loginView = null,
    loginTimer = null,
    loginClosed = false,
    loginBusy = false
  const stopLoginTimer = () => {
    clearTimeout(loginTimer)
    loginTimer = null
  }
  const loginPath = '/' + id + '/login'
  const pollLoginLater = (delay = 1500) => {
    stopLoginTimer()
    if (loginClosed) return
    loginTimer = setTimeout(pollLogin, delay)
  }
  async function pollLogin() {
    loginTimer = null
    if (loginClosed || !loginBox?.isConnected) return
    try {
      const view = await call(loginPath + '?id=' + encodeURIComponent(item.id))
      if (loginClosed || !loginBox?.isConnected) return
      const earlier = loginView?.state
      renderLogin(view)
      if (view.state === 'connected' && earlier && earlier !== 'connected') {
        await refresh().catch(() => {})
        if (dialog.open && !loginClosed) {
          dialog.close()
          notice(schema.name + ' connected.')
        }
        return
      }
      if (loginStates.includes(view.state)) pollLoginLater()
    } catch {
      pollLoginLater(3000)
    }
  }
  async function beginLogin() {
    if (loginBusy) return
    loginBusy = true
    stopLoginTimer()
    renderLogin({ state: 'starting' })
    try {
      const view = await call(loginPath, 'POST', { id: item.id, action: 'begin' })
      if (loginClosed || !loginBox?.isConnected) return
      renderLogin(view)
      if (loginStates.includes(view.state)) pollLoginLater()
    } catch (error) {
      if (loginClosed || !loginBox?.isConnected) return
      renderLogin({ state: 'idle' })
      problem(loginBox, error.message)
    } finally {
      loginBusy = false
    }
  }
  async function cancelLogin() {
    stopLoginTimer()
    try {
      await call(loginPath, 'POST', { id: item.id, action: 'cancel' })
    } catch {}
    if (!loginClosed && loginBox?.isConnected) renderLogin({ state: 'idle' })
  }
  async function signOutLogin() {
    stopLoginTimer()
    try {
      await call(loginPath, 'POST', { id: item.id, action: 'signout' })
      await refresh().catch(() => {})
      if (!loginClosed && loginBox?.isConnected) renderLogin({ state: 'idle' })
      notice('Signed out of ' + schema.name + '.')
    } catch (error) {
      if (loginBox?.isConnected) problem(loginBox, error.message)
    }
  }
  function renderLogin(view) {
    loginView = view
    if (!loginBox) return
    loginBox.replaceChildren()
    if (statusLine) {
      if (view.state === 'connected')
        statusLine.textContent =
          'Connected' + (view.username ? ' as ' + view.username : '') + '. Saving changes restarts the current session.'
      else if (view.state === 'connecting' || view.state === 'retrying')
        statusLine.textContent =
          'Signed in' + (view.username ? ' as ' + view.username : '') + '. Connecting to ' + schema.name + '…'
      else if (view.state === 'scope')
        statusLine.textContent = 'Access changed. Review and save this profile to reconnect.'
      else if (loginPending(view)) statusLine.textContent = 'Signing in to ' + schema.name + '…'
      else
        statusLine.textContent = `Not connected. Sign in with a QR code from ${schema.name} to activate this profile.`
    }
    const state = view.state
    if (state === 'qr' && view.qr) {
      const image = el('img', 'login-qr')
      image.src = view.qr
      image.alt = 'QR code to sign in to ' + schema.name
      loginBox.append(image)
    }
    const text = el('p', 'login-message')
    if (state === 'qr') {
      text.textContent = `In the Discord app on your phone, open Settings → Scan QR Code and scan this code.`
      loginBox.append(text)
      const seconds = Math.ceil((Date.parse(view.expires) - Date.now()) / 1000)
      const caption = el(
        'small',
        'scan-caption',
        Number.isFinite(seconds) && seconds > 0
          ? `Code expires in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}.`
          : 'Waiting for Discord to confirm this code…',
      )
      loginBox.append(caption)
    } else if (state === 'scanned') {
      text.textContent = `Scanned${view.username ? ' as ' + view.username : ''}. Confirm the sign-in on your phone.`
      loginBox.append(text)
    } else {
      text.textContent = loginMessage(view, schema.name)
      loginBox.append(text)
    }
    const row = el('div', 'login-actions')
    if (['starting', 'qr', 'scanned', 'approving'].includes(state)) {
      row.append(button('Cancel sign-in', cancelLogin, 'secondary'))
    } else if (state === 'connected') {
      row.append(button('Sign out', signOutLogin, 'secondary'))
    } else if (state === 'connecting' || state === 'retrying') {
      row.append(button('Sign out', signOutLogin, 'secondary'))
    } else if (state === 'scope') {
      row.append(
        button('Sign in again', beginLogin, 'primary'),
        button('Sign out', signOutLogin, 'secondary'),
      )
    } else if (['idle', 'expired', 'cancelled', 'failed'].includes(state)) {
      row.append(
        button(
          state === 'idle' ? 'Sign in with ' + schema.name : state === 'failed' && view.reason === 'account_in_use' ? 'Try another account' : 'Sign in again',
          beginLogin,
          'primary',
        ),
      )
    }
    if (row.childElementCount) loginBox.append(row)
  }
  async function loadLogin(auto) {
    try {
      const view = await call(loginPath + '?id=' + encodeURIComponent(item.id))
      if (loginClosed || !loginBox?.isConnected) return
      renderLogin(view)
      if (auto && view.state === 'idle') beginLogin()
      else if (loginStates.includes(view.state)) pollLoginLater()
    } catch {
      if (!loginClosed && loginBox?.isConnected) renderLogin({ state: 'idle' })
    }
  }
  if (login && existing) {
    loginBox = el('div', 'connector-login')
    editor.append(loginBox)
    dialog.addEventListener(
      'close',
      () => {
        if (dialog.open) return
        loginClosed = true
        stopLoginTimer()
        if (loginPending(loginView)) call(loginPath, 'POST', { id: item.id, action: 'cancel' }).catch(() => {})
      },
      { once: true },
    )
  }
  if (advanced.childElementCount > 1) editor.append(advanced)
  const base = { service: id, rev: group.rev, formRev: group.formRev }
  actions(
    editor,
    deferred || (login && !existing) ? 'Save profile' : oauth && !existing ? 'Continue to sign in ↗' : 'Save',
    (data) => {
      const entry = { id: item.id || '' }
      for (const f of schema.fields) {
        const value = data['setting-' + f.key]
        if (f.type === 'toggle') entry[f.key] = !!value
        else if (value !== undefined && value !== '') {
          if (f.type === 'list') entry[f.key] = value.split(',').map((s) => s.trim())
          else if (f.type === 'number') entry[f.key] = Number(value)
          else entry[f.key] = f.type === 'secret' ? value : value.trim()
        }
      }
      return { ...base, entry, reauthorize: !!data['authorize-again'] }
    },
    existing &&
      button(
        deferred && !connected
          ? 'Remove profile'
          : login
            ? 'Remove profile'
            : schema.kind === 'connector'
              ? 'Disconnect'
              : 'Remove',
        () =>
          confirmRemoval(
            (deferred && !connected ? 'Remove profile ' : login ? 'Remove profile ' : 'Disconnect ') + item.name + '?',
            { ...base, remove: true, entry: { id: item.id } },
          ),
        'danger',
      ),
    deferred ? 'Profile saved. Sign-in required to activate it.' : 'Settings saved',
    login && !existing
      ? (change) => {
          const entry = app.state.groups[id]?.entries.find((e) => e.name === change.entry.name)
          if (entry) edit(id, entry, true)
          else notice('Profile saved. Open it to sign in.')
        }
      : null,
  )
  if (loginBox) loadLogin(autoLogin)
  editor.querySelector('input,select,textarea')?.focus()
}
