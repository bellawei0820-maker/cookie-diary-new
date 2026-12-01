import { readFileSync, writeFileSync } from 'node:fs'
import { geoMercator, geoPath } from 'd3-geo'

const WIDTH = 1000
const HEIGHT = 760
const source = JSON.parse(readFileSync(process.argv[2], 'utf8'))

// DataV GeoJSON uses RFC 7946 (counter-clockwise) winding; d3-geo expects clockwise.
for (const feature of source.features) {
  const { geometry } = feature
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  for (const polygon of polygons) for (const ring of polygon) ring.reverse()
}

const projection = geoMercator().fitExtent(
  [
    [40, 40],
    [WIDTH - 40, HEIGHT - 40],
  ],
  source,
)
const path = geoPath(projection).digits(1)

const regions = source.features.map((feature) => ({
  name: feature.properties.name.replace(/市$/, ''),
  d: path(feature),
}))

const extraPlaces = [{ name: '佛山顺德', lnglat: [113.293, 22.805] }]

const places = [
  ...source.features.map((feature) => ({
    name: feature.properties.name.replace(/市$/, ''),
    lnglat: feature.properties.center,
  })),
  ...extraPlaces,
].map(({ name, lnglat }) => {
  const [x, y] = projection(lnglat)
  return { name, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
})

writeFileSync(
  process.argv[3],
  JSON.stringify({ width: WIDTH, height: HEIGHT, regions, places }),
)
console.log(`regions: ${regions.length}, places: ${places.length}`)
