import { call } from '../api/access'

export function pairing({ button, el, modal, editor, field, dialog, problem }) {
  const local = ['127.0.0.1', 'localhost', '[::1]']
  let interval
  dialog.addEventListener('close', () => clearInterval(interval))
  async function open() {
    clearInterval(interval)
    modal('Pair a device', 'Scan a QR code or paste a setup code into Waddleby.')
    const server = field(
      editor,
      'Server address',
      'server',
      location.origin,
      'url',
      'https://waddleby.example.org',
      true,
    )
    server.spellcheck = false
    const help = el('small')
    server.oninput = () => {
      let host
      try {
        host = new URL(server.value).hostname
      } catch {}
      help.textContent = local.includes(host)
        ? 'This address works on this Mac only. For a mobile QR code, enter an HTTPS address your phone can reach.'
        : 'Use an HTTPS address you control that reaches this same server.'
    }
    server.oninput()
    const area = el('div', 'transfer')
    const issue = el('button', 'primary', 'Create setup code')
    editor.append(help, issue, area)
    editor.onsubmit = async (e) => {
      e.preventDefault()
      let url
      try {
        url = new URL(server.value)
      } catch {}
      if (
        !url ||
        url.pathname !== '/' ||
        url.search ||
        url.hash ||
        url.username ||
        url.password ||
        url.origin.length > 512 ||
        !(url.protocol === 'https:' || (url.protocol === 'http:' && local.includes(url.hostname)))
      ) {
        problem(editor, 'Use HTTPS or a local address without a path.')
        return
      }
      editor.querySelector('.error')?.remove()
      issue.disabled = true
      try {
        const { code, expires, qr } = await call('/devices', 'POST', {
          action: 'issue',
          origin: url.origin,
        })
        if (!dialog.open || !area.isConnected) return
        server.disabled = true
        issue.hidden = true
        const line = el('div', 'code-line')
        const input = el('input')
        input.readOnly = true
        input.value = 'WB1|' + url.origin + '|' + code
        input.setAttribute('aria-label', 'One-time setup code')
        input.onclick = () => input.select()
        const copy = button(
          'Copy',
          async () => {
            try {
              await navigator.clipboard.writeText(input.value)
              copy.textContent = 'Copied'
            } catch {
              input.select()
              copy.textContent = 'Select and copy'
            }
          },
          'primary',
        )
        line.append(input, copy)
        const status = el('small')
        const cancel = button('Cancel code', async () => {
          try {
            await call('/devices', 'POST', { action: 'cancel', id: code })
            await open()
          } catch (e) {
            problem(editor, e.message)
          }
        })
        const image = el('img', 'pair-qr')
        image.src = 'data:image/png;base64,' + qr
        image.alt = 'Pairing QR code for ' + url.host
        if (!local.includes(url.hostname))
          area.append(
            image,
            el('small', 'scan-caption', 'Open Waddleby on your phone or iPad and tap Scan QR Code.'),
          )
        area.append(line, status, cancel)
        function tick() {
          const seconds = Math.ceil((Date.parse(expires) - Date.now()) / 1000)
          if (seconds <= 0) {
            clearInterval(interval)
            area.replaceChildren(el('small', '', 'Code expired. Create a new one.'))
            issue.hidden = false
            server.disabled = false
            return
          }
          status.textContent =
            'Single use · Expires in ' +
            Math.floor(seconds / 60) +
            ':' +
            String(seconds % 60).padStart(2, '0') +
            ' · Keep this code private.'
        }
        interval = setInterval(tick, 1000)
        tick()
      } catch (error) {
        problem(editor, error.message)
      } finally {
        issue.disabled = false
      }
    }
    editor.append(button('Done', () => dialog.close(), 'secondary'))
  }
  return open
}
