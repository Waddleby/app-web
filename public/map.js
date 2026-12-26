// Draws one route on Apple's map. This frame has no access to the page around it.
'use strict'
const { mapkit, parent: page } = window
const tell = (state) => page.postMessage(state, '*')
addEventListener('message', ({ source, data }) => {
  if (source !== page || !data?.token || !mapkit) return
  const { token, route, dark } = data
  mapkit.addEventListener('error', () => tell('failed'))
  mapkit.addEventListener('configuration-change', ({ status }) => status === 'Initialized' && tell('shown'))
  mapkit.init({ authorizationCallback: (done) => done(token) })
  const at = (p) => new mapkit.Coordinate(p.latitude, p.longitude)
  const map = new mapkit.Map('map', { colorScheme: dark ? 'dark' : 'light', showsMapTypeControl: false, isRotationEnabled: false })
  const line = new mapkit.PolylineOverlay(route.path.map(([lat, lon]) => new mapkit.Coordinate(lat, lon)), {
    style: new mapkit.Style({ lineWidth: 5, strokeColor: dark ? '#93b3ff' : '#0038ee' }),
  })
  const pins = [route.from, route.to].map((p, i) => new mapkit.MarkerAnnotation(at(p), { title: p.name, color: i ? '#0a5343' : '#5b6b65' }))
  map.showItems([line, ...pins], { padding: new mapkit.Padding(36, 28, 36, 28) })
}, { once: true })
tell(mapkit ? 'ready' : 'failed')
