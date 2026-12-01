'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, ImagePlus, Link2, MapPin, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, PLACES, getPlace, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type NewEntryDialogProps = {
  open: boolean
  defaultDate: string
  entries: DiaryEntry[]
  onClose: () => void
  onSave: (entry: DiaryEntry) => void
}

const URL_PATTERN = /^(https?:\/\/|\/|data:image\/)/i
const emptyPhoto = (): Photo => ({ src: '', caption: '' })

// 广东热门商场与商圈精准坐标库（本地毫秒级匹配，永不超时）
const MALL_COORDS: Record<string, { city: string; x: number; y: number }> = {
  // 广州
  天环: { city: '广州', x: 472, y: 350 },
  正佳: { city: '广州', x: 475, y: 348 },
  太古汇: { city: '广州', x: 478, y: 347 },
  万菱汇: { city: '广州', x: 476, y: 349 },
  天河城: { city: '广州', x: 471, y: 350 },
  igc: { city: '广州', x: 474, y: 356 },
  天汇: { city: '广州', x: 474, y: 356 },
  k11: { city: '广州', x: 476, y: 355 },
  高德置地: { city: '广州', x: 475, y: 353 },
  花城汇: { city: '广州', x: 473, y: 353 },
  时尚天河: { city: '广州', x: 472, y: 349 },
  北京路: { city: '广州', x: 462, y: 352 },
  天河领展: { city: '广州', x: 477, y: 354 },
  合生汇: { city: '广州', x: 466, y: 358 },
  万达: { city: '广州', x: 465, y: 342 },
  凯德云尚: { city: '广州', x: 463, y: 343 },
  悦汇城: { city: '广州', x: 455, y: 348 },
  永庆坊: { city: '广州', x: 456, y: 354 },
  领展: { city: '广州', x: 457, y: 355 },
  太古仓: { city: '广州', x: 458, y: 358 },
  乐峰: { city: '广州', x: 460, y: 359 },
  江南新地: { city: '广州', x: 463, y: 357 },
  长隆: { city: '广州', x: 472, y: 372 },
  番禺天河城: { city: '广州', x: 474, y: 371 },
  四海城: { city: '广州', x: 475, y: 370 },
  永旺: { city: '广州', x: 476, y: 373 },
  美林: { city: '广州', x: 486, y: 352 },
  百信: { city: '广州', x: 461, y: 338 },
  融创: { city: '广州', x: 456, y: 320 },
  // 深圳
  万象天地: { city: '深圳', x: 516, y: 386 },
  海岸城: { city: '深圳', x: 514, y: 390 },
  万象前海: { city: '深圳', x: 510, y: 388 },
  前海壹方: { city: '深圳', x: 511, y: 387 },
  壹方城: { city: '深圳', x: 508, y: 384 },
  欢乐港湾: { city: '深圳', x: 507, y: 386 },
  海上世界: { city: '深圳', x: 511, y: 395 },
  深圳湾万象城: { city: '深圳', x: 516, y: 392 },
  益田假日: { city: '深圳', x: 518, y: 387 },
  欢乐海岸: { city: '深圳', x: 520, y: 389 },
  卓悦中心: { city: '深圳', x: 528, y: 388 },
  coco: { city: '深圳', x: 526, y: 389 },
  皇庭: { city: '深圳', x: 527, y: 390 },
  深业上城: { city: '深圳', x: 528, y: 384 },
  万象城: { city: '深圳', x: 536, y: 388 },
  金光华: { city: '深圳', x: 538, y: 389 },
  东门: { city: '深圳', x: 538, y: 387 },
  壹方天地: { city: '深圳', x: 525, y: 376 },
  大运天地: { city: '深圳', x: 548, y: 378 },
  // 佛山 / 顺德
  岭南天地: { city: '佛山', x: 446, y: 358 },
  创意产业园: { city: '佛山', x: 443, y: 360 },
  千灯湖: { city: '佛山', x: 451, y: 356 },
  顺德欢乐海岸: { city: '佛山顺德', x: 456, y: 382 },
  大融城: { city: '佛山顺德', x: 454, y: 379 },
  // 珠海
  富华里: { city: '珠海', x: 458, y: 412 },
  华发商都: { city: '珠海', x: 455, y: 413 },
  扬名广场: { city: '珠海', x: 462, y: 410 },
  // 东莞
  国贸: { city: '东莞', x: 504, y: 364 },
  汇一城: { city: '东莞', x: 502, y: 365 },
  松山湖: { city: '东莞', x: 512, y: 370 },
}

export function NewEntryDialog({ open, defaultDate, onClose, onSave }: NewEntryDialogProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex items-end justify-center bg-choco/45 backdrop-blur-[2px] sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-entry-title"
            className="icing flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[2rem] sm:rounded-[2rem]"
            initial={{ y: 80, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 60, scale: 0.96, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            onClick={(event) => event.stopPropagation()}
          >
            <EntryForm defaultDate={defaultDate} onClose={onClose} onSave={onSave} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function EntryForm({ defaultDate, onClose, onSave }: Omit<NewEntryDialogProps, 'open' | 'entries'>) {
  const formId = useId()
  const [date, setDate] = useState(defaultDate)
  const [place, setPlace] = useState('广州')
  const [spot, setSpot] = useState('')
  const [coords, setCoords] = useState<{ x: number; y: number }>(() => {
    const p = getPlace('广州')
    return { x: p.x, y: p.y }
  })
  const [searchHint, setSearchHint] = useState<string | null>(null)
  const [foods, setFoods] = useState<Photo[]>([emptyPhoto()])
  const [fun, setFun] = useState<Photo[]>([emptyPhoto()])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const handleCityChange = (nextPlace: string) => {
    setPlace(nextPlace)
    setSearchHint(null)
    const p = getPlace(nextPlace)
    setCoords({ x: p.x, y: p.y })
  }

  // 毫秒级本地商场定位 + 方位关键词智能匹配
  const handleSearchMall = () => {
    const raw = spot.trim()
    if (!raw) {
      setSearchHint('请先输入商场名字，比如：天环广场、万象天地')
      return
    }
    const lower = raw.toLowerCase()
    const matchedKey = Object.keys(MALL_COORDS).find((key) => lower.includes(key))
    if (matchedKey) {
      const hit = MALL_COORDS[matchedKey]
      setPlace(hit.city)
      setCoords({ x: hit.x, y: hit.y })
      setSearchHint(`已秒速定位到「${hit.city} · ${raw}」！下方红点已自动跳过去`)
      return
    }

    // 没在热门库里时，根据城市+方位关键词智能偏移定位，确保每次不同商场不重叠
    const center = getPlace(place)
    let dx = 0
    let dy = 0
    if (/天河|东|罗湖|龙岗|坪山|香洲/.test(raw)) dx += 12
    if (/荔湾|西|南山|宝安|前海|斗门|禅城/.test(raw)) dx -= 12
    if (/白云|花都|从化|北|龙华|光明|南海/.test(raw)) dy -= 12
    if (/番禺|南沙|海珠|南|福田|蛇口|顺德|金湾/.test(raw)) dy += 12
    if (dx === 0 && dy === 0) {
      const hash = [...raw].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
      const angle = (hash % 12) * (Math.PI / 6)
      dx = Math.round(Math.cos(angle) * 10)
      dy = Math.round(Math.sin(angle) * 10)
    }
    setCoords({ x: center.x + dx, y: center.y + dy })
    setSearchHint(`已自动在「${place}」区域标记「${raw}」方位，也可直接点击下方地图微调`)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const clean = (photos: Photo[]) =>
      photos.map((p) => ({ src: p.src.trim(), caption: p.caption.trim() })).filter((p) => p.src)
    const cleanFoods = clean(foods)
    const cleanFun = clean(fun)
    const invalid = [...cleanFoods, ...cleanFun].find((p) => !URL_PATTERN.test(p.src))
    if (!date) return setError('请选择日期')
    if (!spot.trim()) return setError('请填写商场名称（例如：天环广场）')
    if (invalid) return setError(`这个照片链接好像不对：${invalid.src.slice(0, 40)}`)
    if (!note.trim()) return setError('写一句今天的小心得吧')

    onSave({
      id: `entry-${Date.now()}`,
      date,
      place,
      spot: spot.trim(),
      x: Math.round(coords.x),
      y: Math.round(coords.y),
      foods: cleanFoods,
      fun: cleanFun,
      note: note.trim(),
    })
  }

  const inputClass =
    'w-full rounded-2xl border-2 border-[#e8cda6] bg-white/80 px-3.5 py-2.5 text-[15px] text-choco shadow-[inset_0_2px_3px_rgba(180,120,60,0.12)] outline-none transition placeholder:text-[#c9a77d] focus:border-berry focus:ring-4 focus:ring-berry/20'

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <header className="flex items-center gap-3 border-b-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <span className="cookie flex size-10 items-center justify-center rounded-full text-choco">
          <ImagePlus className="size-5" aria-hidden="true" />
        </span>
        <div className="flex-1">
          <h2 id="new-entry-title" className="font-display text-xl text-choco">
            烤一块新日记
          </h2>
          <p className="text-xs text-muted-foreground">输入商场名秒速定位，同城无限次记录</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="font-display text-sm text-caramel">日期</span>
            <input
              type="date"
              required
              autoFocus
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="font-display text-sm text-caramel">广东城市</span>
            <select value={place} onChange={(event) => handleCityChange(event.target.value)} className={inputClass}>
              {PLACES.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="font-display text-sm text-caramel">商场名称（只填商场，不填店名）</span>
          <div className="flex gap-2">
            <input
              value={spot}
              onChange={(event) => setSpot(event.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleSearchMall()
                }
              }}
              placeholder="例如：天环广场、万象天地、海岸城"
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleSearchMall}
              className="cookie cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm text-choco"
            >
              <Search className="size-4 text-berry" />
              <span>搜索定位</span>
            </button>
          </div>
          {searchHint && <p className="text-xs font-medium text-berry">{searchHint}</p>}
        </div>

        <MiniSpotPicker place={place} coords={coords} onChangeCoords={setCoords} />

        <PhotoFields
          idPrefix={`${formId}-food`}
          label="【🍜 今天吃的美食】照片"
          photos={foods}
          onChange={setFoods}
          inputClass={inputClass}
        />
        <PhotoFields
          idPrefix={`${formId}-fun`}
          label="【🎡 打卡游玩】照片"
          photos={fun}
          onChange={setFun}
          inputClass={inputClass}
        />

        <label className="block space-y-1.5">
          <span className="font-display text-sm text-caramel">约会心得</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            placeholder="今天在商场里最开心的一件小事是……"
            className={cn(inputClass, 'resize-none')}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-2xl bg-[#fde4e0] px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <footer className="flex gap-3 border-t-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <button
          type="button"
          onClick={onClose}
          className="cookie cookie-press flex-1 rounded-full px-4 py-2.5 font-display text-choco"
        >
          再想想
        </button>
        <button
          type="submit"
          className="strawberry-icing cookie-press flex-grow-2 rounded-full px-4 py-2.5 font-display text-white"
        >
          放进烤箱
        </button>
      </footer>
    </form>
  )
}

function MiniSpotPicker({
  place,
  coords,
  onChangeCoords,
}: {
  place: string
  coords: { x: number; y: number }
  onChangeCoords: (next: { x: number; y: number }) => void
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const center = getPlace(place)

  const zoomBoxW = 240
  const zoomBoxH = 150
  const vbX = Math.max(0, Math.min(MAP_WIDTH - zoomBoxW, center.x - zoomBoxW / 2))
  const vbY = Math.max(0, Math.min(MAP_HEIGHT - zoomBoxH, center.y - zoomBoxH / 2))

  const handlePick = (event: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const relX = (event.clientX - rect.left) / rect.width
    const relY = (event.clientY - rect.top) / rect.height
    const mapX = vbX + relX * zoomBoxW
    const mapY = vbY + relY * zoomBoxH
    onChangeCoords({ x: mapX, y: mapY })
  }

  return (
    <div className="space-y-1.5 rounded-2xl border-2 border-[#e8cda6] bg-[#fdf3e2] p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1 font-display text-caramel">
          <Crosshair className="size-3.5 text-berry" />
          已定位在「{place}」区域（可直接点击红点微调）
        </span>
        <span className="text-muted-foreground">
          ({Math.round(coords.x)}, {Math.round(coords.y)})
        </span>
      </div>
      <div className="relative h-36 w-full overflow-hidden rounded-xl border border-[#e3c59b] bg-[#f9eedc]">
        <svg
          ref={svgRef}
          viewBox={`${vbX} ${vbY} ${zoomBoxW} ${zoomBoxH}`}
          preserveAspectRatio="none"
          onPointerDown={handlePick}
          className="h-full w-full cursor-crosshair touch-none"
        >
          {MAP_REGIONS.map((region) => {
            const isTarget = place.startsWith(region.name)
            return (
              <path
                key={region.name}
                d={region.d}
                fill={isTarget ? '#f2be7e' : '#f8e2bd'}
                stroke="#fff8eb"
                strokeWidth="1.5"
              />
            )
          })}
          {PLACES.map((p) => (
            <text
              key={p.name}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="9"
              fill="#8a5432"
              opacity="0.55"
              pointerEvents="none"
            >
              {p.name}
            </text>
          ))}
          <g transform={`translate(${coords.x}, ${coords.y})`} pointerEvents="none">
            <circle r="8" fill="#e85874" opacity="0.28" />
            <circle r="4" fill="#e85874" stroke="#ffffff" strokeWidth="1.5" />
          </g>
        </svg>
      </div>
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <MapPin className="size-3 text-berry" />
        点击“搜索定位”后红点会秒速跳到商场位置，也可以手动点选更准确的位置
      </p>
    </div>
  )
}

function PhotoFields({
  idPrefix,
  label,
  photos,
  onChange,
  inputClass,
}: {
  idPrefix: string
  label: string
  photos: Photo[]
  onChange: (photos: Photo[]) => void
  inputClass: string
}) {
  const update = (index: number, patch: Partial<Photo>) =>
    onChange(photos.map((photo, i) => (i === index ? { ...photo, ...patch } : photo)))

  const upload = async (index: number, file: File | null | undefined) => {
    if (!file) return
    update(index, { src: await compressImage(file) })
  }

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 font-display text-sm text-caramel">{label}</legend>
      {photos.map((photo, index) => (
        <div key={index} className="flex gap-2 rounded-2xl bg-[#fdf3e2] p-2">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#e3c59b] bg-white">
            {photo.src && URL_PATTERN.test(photo.src) ? (
              <img src={photo.src} alt="照片预览" className="size-full object-cover" />
            ) : (
              <Link2 className="size-5 text-[#c9a77d]" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <input
              aria-label={`${label} ${index + 1} 链接`}
              value={photo.src.startsWith('data:') ? '（已上传本地图片）' : photo.src}
