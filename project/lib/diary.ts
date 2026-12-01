import mapData from './guangdong-map.json'

export type Photo = { src: string; caption: string }

export type DiaryEntry = {
  id: string
  date: string
  place: string
  spot: string
  x?: number
  y?: number
  foods: Photo[]
  fun: Photo[]
  note: string
}

export type Place = { name: string; x: number; y: number }

export const MAP_WIDTH = mapData.width
export const MAP_HEIGHT = mapData.height
export const MAP_REGIONS = mapData.regions as { name: string; d: string }[]
export const PLACES = mapData.places as Place[]

const placeIndex = new Map(PLACES.map((place) => [place.name, place]))

export function getPlace(name: string): Place {
  return placeIndex.get(name) ?? PLACES[0]
}

export function getEntryCoords(entry: DiaryEntry): { x: number; y: number } {
  if (typeof entry.x === 'number' && typeof entry.y === 'number') {
    return { x: entry.x, y: entry.y }
  }
  const p = getPlace(entry.place)
  return { x: p.x, y: p.y }
}

export function regionOf(placeName: string) {
  return MAP_REGIONS.find((region) => placeName.startsWith(region.name))?.name ?? placeName
}

export const SEED_ENTRIES: DiaryEntry[] = [
  {
    id: 'seed-guangzhou-1',
    date: '2026-11-21',
    place: '广州',
    spot: '天环广场 · 陶陶居',
    x: 468,
    y: 355,
    foods: [
      { src: '/photos/dim-sum.jpg', caption: '一笼三只的水晶虾饺' },
      { src: '/photos/steamed-fish.jpg', caption: '午市清蒸鱼' },
    ],
    fun: [
      { src: '/photos/canton-tower.jpg', caption: '小蛮腰亮灯啦' },
      { src: '/photos/canton-tower-2.jpg', caption: '珠江夜游' },
    ],
    note: '一盅两件，从早茶一路叹到中午。傍晚去天环和广州塔散步，江风软软的，像刚出炉的菠萝包一样让人安心。',
  },
  {
    id: 'seed-guangzhou-2',
    date: '2026-11-22',
    place: '广州',
    spot: '正佳广场 · 极地海洋世界',
    x: 476,
    y: 348,
    foods: [{ src: '/photos/dim-sum.jpg', caption: '逛街累了喝杯手打柠檬茶' }],
    fun: [{ src: '/photos/canton-tower.jpg', caption: '同一个城市第二次打卡也不覆盖！' }],
    note: '第二天又在广州天河逛了正佳广场，每去一个商场都能单独留下一块小饼干！',
  },
  {
    id: 'seed-shunde',
    date: '2026-11-24',
    place: '佛山顺德',
    spot: '华侨城欢乐海岸 · 仁信双皮奶',
    foods: [{ src: '/photos/double-skin-milk.jpg', caption: '红豆双皮奶，奶皮厚到能挂勺' }],
    fun: [
      { src: '/photos/qinghui-garden.jpg', caption: '清晖园的回廊' },
      { src: '/photos/qinghui-garden-2.jpg', caption: '岭南小园林，一步一景' },
    ],
    note: '顺德真的是被美食耽误的园林之乡。在清晖园的回廊里慢慢走，再来一碗温温的双皮奶，整个人都甜甜的。',
  },
  {
    id: 'seed-zhuhai',
    date: '2026-12-01',
    place: '珠海',
    spot: '富华里 · 湾仔海鲜街',
    foods: [{ src: '/photos/seafood-dishes.jpg', caption: '湾仔海鲜街现捞现煮' }],
    fun: [
      { src: '/photos/zhuhai-theatre.jpg', caption: '日月贝大剧院' },
      { src: '/photos/zhuhai-theatre-2.jpg', caption: '情侣路看海' },
    ],
    note: '在情侣路骑单车吹海风，晚上去富华里逛街吃海鲜，十二月的第一天，暖洋洋地开始。',
  },
]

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
