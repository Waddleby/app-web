import bird from '../../public/pip.svg?raw'

/** Finds an element the page always contains. Use document.querySelector for one that may be absent. */
export const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector(selector) as T

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string | number): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (text !== undefined) n.textContent = String(text)
  return n
}
export function button(text: string, click: (event: MouseEvent) => unknown, cls?: string) {
  const b = el('button', cls, text)
  b.type = 'button'
  b.onclick = click
  return b
}
export function avatar(color: string) {
  const n = el('img', 'portrait')
  n.alt = ''
  if (/^#[0-9a-f]{6}$/i.test(color)) n.src = 'data:image/svg+xml,' + encodeURIComponent(bird.replace('#0038EE', color))
  else n.src = { Moss: '/moss.svg', Ember: '/ember.svg' }[color] || '/pip.svg'
  return n
}
/** The message to show for anything thrown by a handler. */
export const reason = (error: unknown) => (error instanceof Error && error.message) || 'Please try again.'
