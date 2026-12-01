import mapData from './guangdong-map.json'

export type Photo = { src: string; caption: string }

export type DiaryEntry = {
  id: string
  date: string
  place: string
  spot: string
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

/** The prefecture region a place belongs to, e.g. "佛山顺德" → "佛山". */
export function regionOf(placeName: string) {
  return MAP_REGIONS.find((region) => placeName.startsWith(region.name))?.name ?? placeName
}

export const SEED_ENTRIES: DiaryEntry[] = [
  {
    id: 'seed-guangzhou',
    date: '2026-11-21',
    place: '广州',
    spot: '陶陶居 · 广州塔',
    foods: [
      { src: '/photos/dim-sum.jpg', caption: '一笼三只的水晶虾饺' },
      { src: '/photos/steamed-fish.jpg', caption: '午市清蒸鱼' },
    ],
    fun: [
      { src: '/photos/canton-tower.jpg', caption: '小蛮腰亮灯啦' },
      { src: '/photos/canton-tower-2.jpg', caption: '珠江夜游' },
    ],
    note: '一盅两件，从早茶一路叹到中午。傍晚坐船看小蛮腰慢慢变色，江风软软的，像刚出炉的菠萝包一样让人安心。',
  },
  {
    id: 'seed-shunde',
    date: '2026-11-24',
    place: '佛山顺德',
    spot: '仁信双皮奶 · 清晖园',
    foods: [{ src: '/photos/double-skin-milk.jpg', caption: '红豆双皮奶，奶皮厚到能挂勺' }],
    fun: [
      { src: '/photos/qinghui-garden.jpg', caption: '清晖园的回廊' },
      { src: '/photos/qinghui-garden-2.jpg', caption: '岭南小园林，一步一景' },
    ],
    note: '顺德真的是被美食耽误的园林之乡。在清晖园的回廊里慢慢走，听雨打芭蕉，再来一碗温温的双皮奶，整个人都甜甜的。',
  },
  {
    id: 'seed-chaozhou',
    date: '2026-11-27',
    place: '潮州',
    spot: '八合里牛肉火锅 · 广济桥',
    foods: [
      { src: '/photos/beef-hotpot.jpg', caption: '吊龙、匙柄、五花趾，涮 8 秒' },
      { src: '/photos/chaoshan-food.jpg', caption: '潮汕卤味拼盘' },
    ],
    fun: [
      { src: '/photos/guangji-bridge.jpg', caption: '十八梭船廿四洲' },
      { src: '/photos/guangji-bridge-2.jpg', caption: '韩江边的古桥' },
    ],
    note: '老板说现切的牛肉要涮够八秒，蘸一点沙茶酱，鲜到跺脚。饭后去广济桥散步，看浮桥慢慢合拢，古城的晚风好温柔。',
  },
  {
    id: 'seed-zhuhai',
    date: '2026-12-01',
    place: '珠海',
    spot: '湾仔海鲜街 · 日月贝',
    foods: [{ src: '/photos/seafood-dishes.jpg', caption: '湾仔海鲜街现捞现煮' }],
    fun: [
      { src: '/photos/zhuhai-theatre.jpg', caption: '日月贝大剧院' },
      { src: '/photos/zhuhai-theatre-2.jpg', caption: '情侣路看海' },
    ],
    note: '在情侣路骑单车吹海风，远远看见日月贝像两片会发光的贝壳。晚上吃了一桌海鲜，十二月的第一天，暖洋洋地开始。',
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
