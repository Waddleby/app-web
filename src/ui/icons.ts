const icons: Record<string, string> = {
  devices: 'M2 4h15v5M2 4v13h8m-5 3h5M14 10h8v11h-8zM17 18h2',
  skills: 'm12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
  security: 'M12 2 3 6v6c0 5 5 8 9 10 4-2 9-5 9-10V6zM8 12l3 3 5-6',
  close: 'M5 5l14 14M19 5 5 19',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  key: 'M12 15a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM11 12l9-9M16 7l3 3',
  journeys: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  day: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  account: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2c0-6 16-6 16 0v2',
  assistant: 'M4 18a8 8 0 1 1 16 0H4ZM9 12v1m6-1v1M12 6V3m-2 0h4',
  filter: 'M3 6h18M6 12h12M9 18h6',
  chat: 'M21 11a9 8 0 0 1-9 8c-1 0-3-.2-4-.8L3 20l1.5-4A8 8 0 0 1 3 11a9 8 0 1 1 18 0Z',
  links: 'M10 14a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l1-1',
  aside: 'M14 4H3v11h3v4l4-4h4M18 9h3v8h-2v3l-3-3h-4',
  today: 'M3 10h18M6 5h12l3 7v7H3v-7l3-7M3 13h5l1 3h6l1-3h5',
  tasks: 'm3 6 2 2 4-5M12 6h9M3 14l2 2 4-5M12 14h9M12 20h9',
  artifacts: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  apps: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  activity: 'M2 12h5l3-9 4 18 3-9h5',
  memory: 'M4 4h6q2 0 2 2 0-2 2-2h6v15h-6q-2 0-2 2 0-2-2-2H4ZM12 6v15',
  settings:
    'M3 7h5m5 0h8M3 17h10m5 0h3M13 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  pair: 'M12 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M8 18h2m8-5v8m-4-4h8',
  sidebar: 'M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM9 4v16',
  back: 'm15 6-6 6 6 6',
  down: 'm6 9 6 6 6-6',
  expand: 'M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7',
  shrink: 'M20 10h-6V4m0 6 7-7M4 14h6v6m0-6-7 7',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  pin: 'm14 3 7 7-3 1-4 5v4L4 10h4l5-4zM9 15l-6 6',
  topic: 'M4 4h16v13H9l-5 4z',
  phone: 'M5 3h4l2 5-3 3q2 4 6 6l3-3 5 2v4q-1 3-6 1Q4 17 3 7 2 3 5 3Z',
  clip: 'm9 14 8-8a2 2 0 0 1 3 3L10 19a5 5 0 0 1-7-7L14 1',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5M12 7v.6',
  send: 'M12 20V4M5 11l7-7 7 7',
  plus: 'M5 12h14M12 5v14',
}
export function icon(name: string) {
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg'),
    p = document.createElementNS(ns, 'path')
  for (const [k, v] of Object.entries({
    viewBox: '0 0 24 24',
    width: 19,
    height: 19,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.7,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  }))
    svg.setAttribute(k, String(v))
  p.setAttribute('d', (icons[name] || icons.chat)!)
  svg.append(p)
  return svg
}
