'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, ImagePlus, Link2, Loader2, MapPin, Plus, Search, Trash2, Upload, X } from 'lucide-react'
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
  const [searching, setSearching] = useState(false)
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

  const handleSearchMall = async () => {
    const mallName = spot.trim()
    if (!mallName) {
      setSearchHint('请先输入商场名字，比如：天环广场')
      return
    }
    setSearching(true)
    setSearchHint(null)
    try {
      const cityPrefix = place.replace(/(市|区)$/, '')
      const query = encodeURIComponent(`广东省 ${cityPrefix} ${mallName}`)
      const res = await fetch(`https://openstreetmap.org{query}&limit=1`)
      const data = await res.json()
      const hit = Array.isArray(data) ? data.at(0) : null
      if (hit && hit.lat && hit.lon) {
        const lat = parseFloat(hit.lat)
        const lon = parseFloat(hit.lon)
        const mapX = Math.max(80, Math.min(880, 100 + ((lon - 109.6) / (117.3 - 109.6)) * 760))
        const mapY = Math.max(50, Math.min(550, 540 - ((lat - 20.2) / (25.5 - 20.2)) * 480))
        setCoords({ x: mapX, y: mapY })
        setSearchHint(`已自动定位到「${mallName}」，也可以在下方地图微调`)
      } else {
        setSearchHint('未搜到精确位置，请直接在下方迷你地图上点击商场方位')
      }
    } catch {
      setSearchHint('搜索超时，请直接在下方迷你地图上点击商场方位')
    } finally {
      setSearching(false)
    }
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
          <p className="text-xs text-muted-foreground">输入商场名自动定位，同城无限次记录</p>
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
              disabled={searching}
              className="cookie cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm text-choco"
            >
              {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4 text-berry" />}
              <span>搜索定位</span>
            </button>
          </div>
          {searchHint && <p className="text-xs text-berry">{searchHint}</p>}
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
        点击“搜索定位”后红点会自动跳到商场位置，也可以手动点选更准确的位置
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
              readOnly={photo.src.startsWith('data:')}
              onChange={(event) => update(index, { src: event.target.value })}
              placeholder="粘贴照片链接 https://..."
              className={cn(inputClass, 'py-1.5 text-sm')}
            />
            <input
              aria-label={`${label} ${index + 1} 描述`}
              value={photo.caption}
              onChange={(event) => update(index, { caption: event.target.value })}
              placeholder="一句话描述（选填）"
              className={cn(inputClass, 'py-1.5 text-sm')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${idPrefix}-${index}`}
              title="上传本地图片"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-white text-caramel hover:text-choco"
            >
              <Upload className="size-4" aria-hidden="true" />
              <span className="sr-only">上传本地图片</span>
            </label>
            <input
              id={`${idPrefix}-${index}`}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => upload(index, event.target.files?.item(0))}
            />
            <button
              type="button"
              onClick={() => onChange(photos.length > 1 ? photos.filter((_, i) => i !== index) : [emptyPhoto()])}
              aria-label="删除这张照片"
              className="flex size-8 items-center justify-center rounded-full bg-white text-caramel hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...photos, emptyPhoto()])}
        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-caramel hover:bg-[#fde3c2]"
      >
        <Plus className="size-4" aria-hidden="true" />
        再加一张
      </button>
    </fieldset>
  )
}

async function compressImage(file: File, maxSize = 900): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = url
    await image.decode()
    const ratio = Math.min(1, maxSize / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * ratio)
    canvas.height = Math.round(image.height * ratio)
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.78)
  } finally {
    URL.revokeObjectURL(url)
  }
}
