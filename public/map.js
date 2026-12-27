// Draws one route or a few places on Apple's map. This frame has no access to the page around it.
'use strict'
const { mapkit, parent: page } = window
const tell = (state) => page.postMessage(state, '*')
addEventListener('message', ({ source, data }) => {
  if (source !== page || !data?.token || !mapkit) return
  const { token, route, places, dark } = data
  mapkit.addEventListener('error', () => tell('failed'))
  mapkit.addEventListener('configuration-change', ({ status }) => status === 'Initialized' && tell('shown'))
  mapkit.init({ authorizationCallback: (done) => done(token) })
  const at = (p) => new mapkit.Coordinate(p.latitude, p.longitude)
  const map = new mapkit.Map('map', { colorScheme: dark ? 'dark' : 'light', showsMapTypeControl: false, isRotationEnabled: false })
  if (places) {
    const pins = places.map((p, i) => new mapkit.MarkerAnnotation(at(p), { title: p.name, glyphText: String(i + 1), color: '#0a5343' }))
    map.showItems(pins, { padding: new mapkit.Padding(44, 36, 36, 36) })
    // One place alone would fill the map with a single house.
    if (pins.length === 1) map.region = new mapkit.CoordinateRegion(at(places[0]), new mapkit.CoordinateSpan(0.012, 0.012))
    return
  }
  const line = new mapkit.PolylineOverlay(route.path.map(([lat, lon]) => new mapkit.Coordinate(lat, lon)), {
    style: new mapkit.Style({ lineWidth: 5, strokeColor: dark ? '#93b3ff' : '#0038ee' }),
  })
  const pins = [route.from, route.to].map((p, i) => new mapkit.MarkerAnnotation(at(p), { title: p.name, color: i ? '#0a5343' : '#5b6b65' }))
  map.showItems([line, ...pins], { padding: new mapkit.Padding(36, 28, 36, 28) })
}, { once: true })
tell(mapkit ? 'ready' : 'failed')
