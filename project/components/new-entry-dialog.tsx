'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, ImagePlus, Link2, MapPin, Plus, Trash2, Upload, X } from 'lucide-react'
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
    const p = getPlace(nextPlace)
    setCoords({ x: p.x, y: p.y })
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const clean = (photos: Photo[]) =>
      photos.map((p) => ({ src: p.src.trim(), caption: p.caption.trim() })).filter((p) => p.src)
    const cleanFoods = clean(foods)
    const cleanFun = clean(fun)
    const invalid = [...cleanFoods, ...cleanFun].find((p) => !URL_PATTERN.test(p.src))
    if (!date) return setError('请选择日期')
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
          <p className="text-xs text-muted-foreground">同城多个商场无限次保存，绝不覆盖</p>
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

        <label className="block space-y-1.5">
          <span className="font-display text-sm text-caramel">具体商场 / 景点名称</span>
          <input
            value={spot}
            onChange={(event) => setSpot(event.target.value)}
            placeholder="例如：天环广场 · 陶陶居（地图会直接显示这个名字）"
            className={inputClass}
          />
        </label>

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
          <span className="font-display text-sm text-caramel">游玩心得</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            placeholder="今天最开心的一件小事是……"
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
          className="strawberry-icing cookie-press flex-[2] rounded-full px-4 py-2.5 font-display text-white"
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
          点击下方「{place}」放大图，精准定位商场方位
        </span>
        <span className="text-muted-foreground">
          坐标 ({Math.round(coords.x)}, {Math.round(coords.y)})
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
