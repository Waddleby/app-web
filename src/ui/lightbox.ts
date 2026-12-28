import { el } from './dom'

/** Shows a picture as large as the window allows, above anything that is open. */
export function enlarge(src: string, alt: string) {
  const box = el('dialog', 'lightbox'), close = el('button'), img = el('img')
  Object.assign(img, { src, alt })
  close.append(img)
  close.setAttribute('aria-label', 'Close the picture')
  box.onclick = () => box.close()
  // Escape closes the picture and nothing behind it.
  box.onkeydown = (e) => e.stopPropagation()
  box.onclose = () => box.remove()
  box.append(close)
  document.body.append(box)
  box.showModal()
}
