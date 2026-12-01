'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, ImagePlus, Link2, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, PLACES, getPlace, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type NewEntryDialogProps = { open: boolean; defaultDate: string; entries: DiaryEntry[]; onClose: () => void; onSave: (entry: DiaryEntry) => void }
const URL_PATTERN = /^(https?:\/\/|\/|data:image\/)/i
const emptyPhoto = (): Photo => ({ src: '', caption: '' })

const MALLS: Record<string, { city: string; x: number; y: number }> = {
  天环: { city: '广州', x: 472, y: 350 }, 正佳: { city: '广州', x: 475, y: 348 }, 太古汇: { city: '广州', x: 478, y: 347 },
  万菱汇: { city: '广州', x: 476, y: 349 }, 天河城: { city: '广州', x: 471, y: 350 }, igc: { city: '广州', x: 474, y: 356 },
  k11: { city: '广州', x: 476, y: 355 }, 花城汇: { city: '广州', x: 473, y: 353 }, 北京路: { city: '广州', x: 462, y: 352 },
  合生汇: { city: '广州', x: 466, y: 358 }, 悦汇城: { city: '广州', x: 455, y: 348 }, 永庆坊: { city: '广州', x: 456, y: 354 },
  长隆: { city: '广州', x: 472, y: 372 }, 四海城: { city: '广州', x: 475, y: 370 }, 万象天地: { city: '深圳', x: 516, y: 386 },
  海岸城: { city: '深圳', x: 514, y: 390 }, 壹方城: { city: '深圳', x: 508, y: 384 }, 欢乐港湾: { city: '深圳', x: 507, y: 386 },
  海上世界: { city: '深圳', x: 511, y: 395 }, 深圳湾万象城: { city: '深圳', x: 516, y: 392 }, 益田假日: { city: '深圳', x: 518, y: 387 },
  卓悦中心: { city: '深圳', x: 528, y: 388 }, coco: { city: '深圳', x: 526, y: 389 }, 深业上城: { city: '深圳', x: 528, y: 384 },
  万象城: { city: '深圳', x: 536, y: 388 }, 岭南天地: { city: '佛山', x: 446, y: 358 }, 千灯湖: { city: '佛山', x: 451, y: 356 },
  顺德欢乐海岸: { city: '佛山顺德', x: 456, y: 382 }, 富华里: { city: '珠海', x: 458, y: 412 }, 华发商都: { city: '珠海', x: 455, y: 413 },
  国贸: { city: '东莞', x: 504, y: 364 }, 汇一城: { city: '东莞', x: 502, y: 365 },
}

export function NewEntryDialog({ open, defaultDate, onClose, onSave }: NewEntryDialogProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex items-end justify-center bg-choco/45 backdrop-blur-[2px] sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" className="icing flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[2rem] sm:rounded-[2rem]" initial={{ y: 80, scale: 0.94, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 60, scale: 0.96, opacity: 0 }} transition={{ type: 'spring', stiffness: 280, damping: 26 }} onClick={(e) => e.stopPropagation()}>
            <EntryForm defaultDate={defaultDate} onClose={onClose} onSave={onSave} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function EntryForm({ defaultDate, onClose, onSave }: Omit<NewEntryDialogProps, 'open' | 'entries'>) {
  const formId = useId()
  const svgRef = useRef<SVGSVGElement>(null)
  const [date, setDate] = useState(defaultDate)
  const [place, setPlace] = useState('广州')
  const [spot, setSpot] = useState('')
  const [coords, setCoords] = useState(() => ({ x: getPlace('广州').x, y: getPlace('广州').y }))
  const [hint, setHint] = useState<string | null>(null)
  const [foods, setFoods] = useState<Photo[]>([emptyPhoto()])
  const [fun, setFun] = useState<Photo[]>([emptyPhoto()])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const onCityChange = (next: string) => { setPlace(next); setHint(null); const p = getPlace(next); setCoords({ x: p.x, y: p.y }) }

  const onSearchMall = () => {
    const raw = spot.trim()
    if (!raw) return setHint('请先输入商场名字，如：天环广场、万象天地')
    const key = Object.keys(MALLS).find((k) => raw.toLowerCase().includes(k))
    if (key) {
      const hit = MALLS[key]
      setPlace(hit.city); setCoords({ x: hit.x, y: hit.y }); setHint(`已秒速定位到「${hit.city} · ${raw}」！下方红点已跳过去`)
      return
    }
    const center = getPlace(place)
    const hash = [...raw].reduce((a, c) => a + c.charCodeAt(0), 0)
    const angle = (hash % 12) * (Math.PI / 6)
    setCoords({ x: center.x + Math.round(Math.cos(angle) * 11), y: center.y + Math.round(Math.sin(angle) * 11) })
    setHint(`已标记「${place} · ${raw}」方位，也可在下方地图点击微调`)
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const clean = (arr: Photo[]) => arr.map((p) => ({ src: p.src.trim(), caption: p.caption.trim() })).filter((p) => p.src)
    const cleanFoods = clean(foods), cleanFun = clean(fun)
    const invalid = [...cleanFoods, ...cleanFun].find((p) => !URL_PATTERN.test(p.src))
    if (!date) return setError('请选择日期')
    if (!spot.trim()) return setError('请填写商场名称（例如：天环广场）')
    if (invalid) return setError(`照片链接好像不对：${invalid.src.slice(0, 35)}`)
    if (!note.trim()) return setError('写一句今天的小心得吧')
    onSave({ id: `entry-${Date.now()}`, date, place, spot: spot.trim(), x: Math.round(coords.x), y: Math.round(coords.y), foods: cleanFoods, fun: cleanFun, note: note.trim() })
  }

  const center = getPlace(place)
  const vbX = Math.max(0, Math.min(MAP_WIDTH - 240, center.x - 120))
  const vbY = Math.max(0, Math.min(MAP_HEIGHT - 150, center.y - 75))
  const handlePick = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (rect) setCoords({ x: vbX + ((e.clientX - rect.left) / rect.width) * 240, y: vbY + ((e.clientY - rect.top) / rect.height) * 150 })
  }

  const inputClass = 'w-full rounded-2xl border-2 border-[#e8cda6] bg-white/80 px-3.5 py-2.5 text-[15px] text-choco shadow-[inset_0_2px_3px_rgba(180,120,60,0.12)] outline-none transition placeholder:text-[#c9a77d] focus:border-berry focus:ring-4 focus:ring-berry/20'

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <header className="flex items-center gap-3 border-b-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <span className="cookie flex size-10 items-center justify-center rounded-full text-choco"><ImagePlus className="size-5" /></span>
        <div className="flex-1"><h2 className="font-display text-xl text-choco">烤一块新日记</h2><p className="text-xs text-muted-foreground">输入商场名秒速定位，同城无限次记录</p></div>
        <button type="button" onClick={onClose} aria-label="关闭" className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"><X className="size-4" /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">日期</span><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} /></label>
          <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">广东城市</span><select value={place} onChange={(e) => onCityChange(e.target.value)} className={inputClass}>{PLACES.map((item) => (<option key={item.name} value={item.name}>{item.name}</option>))}</select></label>
        </div>
        <div className="space-y-1.5">
          <span className="font-display text-sm text-caramel">商场名称（只填商场，不填店名）</span>
          <div className="flex gap-2">
            <input value={spot} onChange={(e) => setSpot(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onSearchMall() } }} placeholder="例如：天环广场、万象天地、海岸城" className={inputClass} />
            <button type="button" onClick={onSearchMall} className="cookie cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm text-choco"><Search className="size-4 text-berry" /><span>搜索定位</span></button>
          </div>
          {hint && <p className="text-xs font-medium text-berry">{hint}</p>}
        </div>
        <div className="space-y-1.5 rounded-2xl border-2 border-[#e8cda6] bg-[#fdf3e2] p-3">
          <div className="flex items-center justify-between text-xs"><span className="flex items-center gap-1 font-display text-caramel"><Crosshair className="size-3.5 text-berry" />已定位在「{place}」（点击红点微调）</span><span className="text-muted-foreground">({Math.round(coords.x)}, {Math.round(coords.y)})</span></div>
          <div className="relative h-32 w-full overflow-hidden rounded-xl border border-[#e3c59b] bg-[#f9eedc]">
            <svg ref={svgRef} viewBox={`${vbX} ${vbY} 240 150`} preserveAspectRatio="none" onPointerDown={handlePick} className="h-full w-full cursor-crosshair touch-none">
              {MAP_REGIONS.map((r) => (<path key={r.name} d={r.d} fill={place.startsWith(r.name) ? '#f2be7e' : '#f8e2bd'} stroke="#fff8eb" strokeWidth="1.5" />))}
              {PLACES.map((p) => (<text key={p.name} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill="#8a5432" opacity="0.55" pointerEvents="none">{p.name}</text>))}
              <g transform={`translate(${coords.x}, ${coords.y})`} pointerEvents="none"><circle r="8" fill="#e85874" opacity="0.28" /><circle r="4" fill="#e85874" stroke="#ffffff" strokeWidth="1.5" /></g>
            </svg>
          </div>
        </div>
        <PhotoFields idPrefix={`${formId}-food`} label="【🍜 今天吃的美食】照片" photos={foods} onChange={setFoods} inputClass={inputClass} />
        <PhotoFields idPrefix={`${formId}-fun`} label="【🎡 打卡游玩】照片" photos={fun} onChange={setFun} inputClass={inputClass} />
        <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">约会心得</span><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="今天在商场里最开心的一件小事是……" className={cn(inputClass, 'resize-none')} /></label>
        {error && <p role="alert" className="rounded-2xl bg-[#fde4e0] px-3 py-2 text-sm text-destructive">{error}</p>}
      </div>
      <footer className="flex gap-3 border-t-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <button type="button" onClick={onClose} className="cookie cookie-press flex-1 rounded-full px-4 py-2.5 font-display text-choco">再想想</button>
        <button type="submit" className="strawberry-icing cookie-press flex-grow-2 rounded-full px-4 py-2.5 font-display text-white">放进烤箱</button>
      </footer>
    </form>
  )
}

function PhotoFields({ idPrefix, label, photos, onChange, inputClass }: { idPrefix: string; label: string; photos: Photo[]; onChange: (p: Photo[]) => void; inputClass: string }) {
  const update = (i: number, patch: Partial<Photo>) => onChange(photos.map((p, idx) => (idx === i ? { ...p, ...patch } : p)))
  const upload = async (i: number, file: File | null | undefined) => { if (file) update(i, { src: await compressImage(file) }) }
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 font-display text-sm text-caramel">{label}</legend>
      {photos.map((photo, index) => (
        <div key={index} className="flex gap-2 rounded-2xl bg-[#fdf3e2] p-2">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#e3c59b] bg-white">{photo.src && URL_PATTERN.test(photo.src) ? <img src={photo.src} alt="预览" className="size-full object-cover" /> : <Link2 className="size-5 text-[#c9a77d]" />}</div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <input value={photo.src.startsWith('data:') ? '（已上传本地图片）' : photo.src} readOnly={photo.src.startsWith('data:')} onChange={(e) => update(index, { src: e.target.value })} placeholder="粘贴照片链接 https://..." className={cn(inputClass, 'py-1.5 text-sm')} />
            <input value={photo.caption} onChange={(e) => update(index, { caption: e.target.value })} placeholder="一句话描述（选填）" className={cn(inputClass, 'py-1.5 text-sm')} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${idPrefix}-${index}`} title="上传本地图片" className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-white text-caramel hover:text-choco"><Upload className="size-4" /></label>
            <input id={`${idPrefix}-${index}`} type="file" accept="image/*" className="sr-only" onChange={(e) => upload(index, e.target.files?.item(0))} />
            <button type="button" onClick={() => onChange(photos.length > 1 ? photos.filter((_, i) => i !== index) : [emptyPhoto()])} aria-label="删除" className="flex size-8 items-center justify-center rounded-full bg-white text-caramel hover:text-destructive"><Trash2 className="size-4" /></button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...photos, emptyPhoto()])} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-caramel hover:bg-[#fde3c2]"><Plus className="size-4" />再加一张</button>
    </fieldset>
  )
}

async function compressImage(file: File, maxSize = 900): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.src = url; await img.decode()
    const ratio = Math.min(1, maxSize / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * ratio); canvas.height = Math.round(img.height * ratio)
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.78)
  } finally { URL.revokeObjectURL(url) }
}
