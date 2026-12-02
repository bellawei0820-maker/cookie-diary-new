import mapData from './guangdong-map.json'

export type Photo = { src: string; caption: string }

export type DiaryEntry = {
  id: string
  date: string
  place: string
  spot: string
  isHome?: boolean
  x?: number
  y?: number
  foods: Photo[]
  fun: Photo[]
  note: string
}

export type Place = { name: string; x: number; y: number }

export const MAP_WIDTH = mapData.width
export const MAP_HEIGHT = mapData.height

// 五城专属版图：广州、佛山顺德、深圳、珠海（含东澳岛）、汕头（含南澳岛）
const TARGET_CITIES = ['广州', '佛山', '深圳', '珠海', '汕头']

export const MAP_REGIONS = (mapData.regions as { name: string; d: string }[]).filter((r) =>
  TARGET_CITIES.some((city) => r.name.startsWith(city)),
)

export const PLACES: Place[] = [
  { name: '广州', x: 468, y: 350 },
  { name: '佛山顺德', x: 448, y: 365 },
  { name: '深圳', x: 522, y: 386 },
  { name: '珠海', x: 458, y: 412 },
  { name: '汕头南澳岛', x: 695, y: 355 },
]

const placeIndex = new Map(PLACES.map((place) => [place.name, place]))

export function getPlace(name: string): Place {
  if (name.includes('佛山') || name.includes('顺德')) return placeIndex.get('佛山顺德')!
  if (name.includes('汕头') || name.includes('南澳')) return placeIndex.get('汕头南澳岛')!
  if (name.includes('珠海') || name.includes('东澳')) return placeIndex.get('珠海')!
  if (name.includes('深圳')) return placeIndex.get('深圳')!
  return placeIndex.get(name) ?? PLACES.at(0)!
}

export function getEntryCoords(entry: DiaryEntry): { x: number; y: number } {
  if (typeof entry.x === 'number' && typeof entry.y === 'number') {
    return { x: entry.x, y: entry.y }
  }
  const p = getPlace(entry.place)
  return { x: p.x, y: p.y }
}

export function regionOf(placeName: string) {
  if (placeName.includes('佛山') || placeName.includes('顺德')) {
    return MAP_REGIONS.find((r) => r.name.startsWith('佛山'))?.name ?? '佛山'
  }
  if (placeName.includes('汕头') || placeName.includes('南澳')) {
    return MAP_REGIONS.find((r) => r.name.startsWith('汕头'))?.name ?? '汕头'
  }
  if (placeName.includes('珠海') || placeName.includes('东澳')) {
    return MAP_REGIONS.find((r) => r.name.startsWith('珠海'))?.name ?? '珠海'
  }
  if (placeName.includes('深圳')) {
    return MAP_REGIONS.find((r) => r.name.startsWith('深圳'))?.name ?? '深圳'
  }
  return MAP_REGIONS.find((region) => placeName.startsWith(region.name))?.name ?? placeName
}

export const SEED_ENTRIES: DiaryEntry[] = []

export function formatDate(date: string) {
  return date.replaceAll('-', '.')
}

export function toISODate(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseISODate(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}
