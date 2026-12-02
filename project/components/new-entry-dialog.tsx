'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, Home, ImagePlus, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, PLACES, getPlace, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type NewEntryDialogProps = { open: boolean; defaultDate: string; entries: DiaryEntry[]; onClose: () => void; onSave: (entry: DiaryEntry) => void }
const HOME_STORAGE_KEY = 'couple-diary-home-coords'

const SPOTS: Record<string, { city: string; x: number; y: number }> = {
  // 广州
  天环: { city: '广州', x: 472, y: 350 }, 正佳: { city: '广州', x: 475, y: 348 }, 太古汇: { city: '广州', x: 478, y: 347 },
  万菱汇: { city: '广州', x: 476, y: 349 }, 天河城: { city: '广州', x: 471, y: 350 }, igc: { city: '广州', x: 474, y: 356 },
  k11: { city: '广州', x: 476, y: 355 }, 花城汇: { city: '广州', x: 473, y: 353 }, 广州塔: { city: '广州', x: 473, y: 358 },
  北京路: { city: '广州', x: 462, y: 352 }, 永庆坊: { city: '广州', x: 456, y: 354 }, 沙面: { city: '广州', x: 457, y: 356 },
  白云山: { city: '广州', x: 468, y: 342 }, 长隆: { city: '广州', x: 472, y: 372 }, 大学城: { city: '广州', x: 478, y: 365 },
  // 佛山 & 顺德
  岭南天地: { city: '佛山顺德', x: 446, y: 358 }, 千灯湖: { city: '佛山顺德', x: 451, y: 356 }, 创意产业园: { city: '佛山顺德', x: 443, y: 360 },
  清晖园: { city: '佛山顺德', x: 454, y: 380 }, 顺德欢乐海岸: { city: '佛山顺德', x: 456, y: 382 }, 顺峰山: { city: '佛山顺德', x: 457, y: 381 },
  // 深圳
  万象天地: { city: '深圳', x: 516, y: 386 }, 海岸城: { city: '深圳', x: 514, y: 390 }, 壹方城: { city: '深圳', x: 508, y: 384 },
  欢乐港湾: { city: '深圳', x: 507, y: 386 }, 海上世界: { city: '深圳', x: 511, y: 395 }, 深圳湾: { city: '深圳', x: 516, y: 392 },
  益田假日: { city: '深圳', x: 518, y: 387 }, 卓悦中心: { city: '深圳', x: 528, y: 388 }, coco: { city: '深圳', x: 526, y: 389 },
  深业上城: { city: '深圳', x: 528, y: 384 }, 万象城: { city: '深圳', x: 536, y: 388 }, 大梅沙: { city: '深圳', x: 546, y: 386 },
  // 珠海 & 东澳岛
  东澳岛: { city: '珠海', x: 478, y: 430 }, 富华里: { city: '珠海', x: 458, y: 412 }, 华发商都: { city: '珠海', x: 455, y: 413 },
  日月贝: { city: '珠海', x: 463, y: 409 }, 情侣路: { city: '珠海', x: 462, y: 411 }, 长隆海洋王国: { city: '珠海', x: 452, y: 421 },
  // 汕头 & 南澳岛
  南澳岛: { city: '汕头南澳岛', x: 716, y: 356 }, 青澳湾: { city: '汕头南澳岛', x: 721, y: 355 }, 小公园: { city: '汕头南澳岛', x: 691, y: 357 },
  龙眼南路: { city: '汕头南澳岛', x: 695, y: 356 }, 礐石: { city: '汕头南澳岛', x: 690, y: 360 },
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
  const [isHome, setIsHome] = useState(false)
  const [place, setPlace] = useState('广州')
  const [spot, setSpot] = useState('')
  const [coords, setCoords] = useState(() => ({ x: getPlace('广州').x, y: getPlace('广州').y }))
  const [hint, setHint] = useState<string | null>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggleHomeMode = (nextHome: boolean) => {
    setIsHome(nextHome)
    setError(null)
    if (nextHome) {
      setPlace('广州')
      try {
        const saved = localStorage.getItem(HOME_STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved)
          setCoords({ x: parsed.x, y: parsed.y })
          setHint('已回到「温暖小家」坐标！若需微调，直接点下方地图即可')
          return
        }
      } catch {}
      setCoords({ x: 468, y: 353 })
      setHint('请在下方地图点击一次确定「我们的家」的位置，以后回家会自动记住！')
    } else {
      setHint(null)
    }
  }

  const onCityChange = (next: string) => { setPlace(next); setHint(null); const p = getPlace(next); setCoords({ x: p.x, y: p.y }) }

  const onSearchSpot = () => {
    const raw = spot.trim()
    if (!raw) return setHint('请先输入商场、海岛或景点名字，如：万象天地、南澳岛、天环')
    const key = Object.keys(SPOTS).find((k) => raw.toLowerCase().includes(k))
    if (key) {
      const hit = SPOTS[key]
      setPlace(hit.city); setCoords({ x: hit.x, y: hit.y }); setHint(`已秒速定位到「${hit.city} · ${raw}」！下方红点已跳过去`)
      return
    }
    const center = getPlace(place)
    const hash = [...raw].reduce((a, c) => a + c.charCodeAt(0), 0)
    const angle = (hash % 12) * (Math.PI / 6)
    setCoords({ x: center.x + Math.round(Math.cos(angle) * 10), y: center.y + Math.round(Math.sin(angle) * 10) })
    setHint(`已标记「${place} · ${raw}」方位，也可在下方地图点击微调`)
  }

  const handleBatchUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const compressed = await Promise.all(Array.from(fileList).map((f) => compressImage(f)))
    setPhotos((prev) => [...prev, ...compressed.map((src) => ({ src, caption: '' }))])
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!date) return setError('请选择日期')
    if (!isHome && !spot.trim()) return setError('请填写商场/景点名称，或点击上方「🏠 回家」按钮')
    if (!note.trim()) return setError('写一句今天的小心得吧')
    if (isHome) {
      try { localStorage.setItem(HOME_STORAGE_KEY, JSON.stringify(coords)) } catch {}
    }
    onSave({
      id: `entry-${Date.now()}`,
      date,
      place,
      spot: isHome ? (spot.trim() || '温暖小家') : spot.trim(),
      isHome,
      x: Math.round(coords.x),
      y: Math.round(coords.y),
      foods: photos.filter((p) => p.src),
      fun: [],
      note: note.trim(),
    })
  }

  const center = getPlace(place)
  const vbX = Math.max(0, Math.min(MAP_WIDTH - 200, center.x - 100))
  const vbY = Math.max(0, Math.min(MAP_HEIGHT - 130, center.y - 65))
  const handlePick = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    const next = { x: vbX + ((e.clientX - rect.left) / rect.width) * 200, y: vbY + ((e.clientY - rect.top) / rect.height) * 130 }
    setCoords(next)
    if (isHome) {
      try { localStorage.setItem(HOME_STORAGE_KEY, JSON.stringify(next)) } catch {}
    }
  }

  const inputClass = 'w-full rounded-2xl border-2 border-[#e8cda6] bg-white/80 px-3.5 py-2.5 text-[15px] text-choco shadow-[inset_0_2px_3px_rgba(180,120,60,0.12)] outline-none transition placeholder:text-[#c9a77d] focus:border-berry focus:ring-4 focus:ring-berry/20'

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <header className="flex items-center gap-3 border-b-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <span className="cookie flex size-10 items-center justify-center rounded-full text-choco"><ImagePlus className="size-5" /></span>
        <div className="flex-1"><h2 className="font-display text-xl text-choco">记录新约会</h2><p className="text-xs text-muted-foreground">支持出门打卡或一键回家，相册支持一次多选</p></div>
        <button type="button" onClick={onClose} aria-label="关闭" className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"><X className="size-4" /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#fdf3e2] p-1.5">
          <button type="button" onClick={() => toggleHomeMode(false)} className={cn('rounded-xl py-2 font-display text-sm transition', !isHome ? 'strawberry-icing text-white shadow-sm' : 'text-choco hover:bg-white/60')}>🎡 出门逛街 / 游玩</button>
          <button type="button" onClick={() => toggleHomeMode(true)} className={cn('flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm transition', isHome ? 'bg-orange-500 text-white shadow-sm' : 'text-choco hover:bg-white/60')}><Home className="size-4" /><span>🏠 回家 / 宅家约会</span></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">日期</span><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} /></label>
          {!isHome && (
            <label className="block space-y-1.5">
              <span className="font-display text-sm text-caramel">城市</span>
              <select value={place} onChange={(e) => onCityChange(e.target.value)} className={inputClass}>{PLACES.map((item) => (<option key={item.name} value={item.name}>{item.name}</option>))}</select>
            </label>
          )}
        </div>
        {isHome ? (
          <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">宅家主题（选填，默认显示“温暖小家”）</span><input value={spot} onChange={(e) => setSpot(e.target.value)} placeholder="如：一起做可乐鸡翅、窝沙发看电影" className={inputClass} /></label>
        ) : (
          <div className="space-y-1.5">
            <span className="font-display text-sm text-caramel">商场 / 海岛 / 景点名称</span>
            <div className="flex gap-2">
              <input value={spot} onChange={(e) => setSpot(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onSearchSpot() } }} placeholder="如：万象天地、南澳岛、东澳岛、天环广场" className={inputClass} />
              <button type="button" onClick={onSearchSpot} className="cookie cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm text-choco"><Search className="size-4 text-berry" /><span>搜索定位</span></button>
            </div>
          </div>
        )}
        {hint && <p className="text-xs font-medium text-berry">{hint}</p>}
        <div className="space-y-1.5 rounded-2xl border-2 border-[#e8cda6] bg-[#fdf3e2] p-3">
          <div className="flex items-center justify-between text-xs"><span className="flex items-center gap-1 font-display text-caramel"><Crosshair className="size-3.5 text-berry" />{isHome ? '点击下方确定「我们的家」坐标' : `已定位在「${place}」（点击微调）`}</span><span className="text-muted-foreground">({Math.round(coords.x)}, {Math.round(coords.y)})</span></div>
          <div className="relative h-32 w-full overflow-hidden rounded-xl border border-[#e3c59b] bg-[#f9eedc]">
            <svg ref={svgRef} viewBox={`${vbX} ${vbY} 200 130`} preserveAspectRatio="none" onPointerDown={handlePick} className="h-full w-full cursor-crosshair touch-none">
              {MAP_REGIONS.map((r) => (<path key={r.name} d={r.d} fill={place.startsWith(r.name) ? '#fbcfe8' : '#fef3c7'} stroke="#fff" strokeWidth="1.5" />))}
              <ellipse cx="478" cy="430" rx="11" ry="6" fill="#fed7aa" stroke="#fff" strokeWidth="1.2" />
              <ellipse cx="716" cy="356" rx="12" ry="6.5" fill="#a7f3d0" stroke="#fff" strokeWidth="1.2" />
              {PLACES.map((p) => (<text key={p.name} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill="#8a5432" opacity="0.6" pointerEvents="none">{p.name}</text>))}
              <g transform={`translate(${coords.x}, ${coords.y})`} pointerEvents="none"><circle r="8" fill="#e85874" opacity="0.28" /><circle r="4" fill="#e85874" stroke="#ffffff" strokeWidth="1.5" /></g>
            </svg>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm text-caramel">📸 约会照片（选填，支持一次多选）</span>
            <label htmlFor={`${formId}-multi`} className="cookie cookie-press inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-display text-choco"><Upload className="size-3.5 text-berry" /><span>批量选照片 ({photos.length})</span></label>
            <input id={`${formId}-multi`} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => handleBatchUpload(e.target.files)} />
          </div>
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#fdf3e2] p-2.5 sm:grid-cols-4">
              {photos.map((photo, index) => (
                <div key={index} className="group relative aspect-square overflow-hidden rounded-xl border border-[#e3c59b] bg-white">
                  <img src={photo.src} alt="预览" className="size-full object-cover" />
                  <button type="button" onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== index))} aria-label="移除" className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white"><Trash2 className="size-3.5" /></button>
                </div>
              ))}
              <label htmlFor={`${formId}-multi`} className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#d8b482] bg-white/70 text-caramel hover:border-berry hover:text-berry"><Plus className="size-5" /><span className="text-[10px]">继续添加</span></label>
            </div>
          )}
        </div>
        <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">约会心得</span><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="今天最开心的一件小事是……" className={cn(inputClass, 'resize-none')} /></label>
        {error && <p role="alert" className="rounded-2xl bg-[#fde4e0] px-3 py-2 text-sm text-destructive">{error}</p>}
      </div>
      <footer className="flex gap-3 border-t-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <button type="button" onClick={onClose} className="cookie cookie-press flex-1 rounded-full px-4 py-2.5 font-display text-choco">再想想</button>
        <button type="submit" className="strawberry-icing cookie-press flex-grow-2 rounded-full px-4 py-2.5 font-display text-white">放进烤箱</button>
      </footer>
    </form>
  )
}

async function compressImage(file: File, maxSize = 800): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.src = url; await img.decode()
    const ratio = Math.min(1, maxSize / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * ratio); canvas.height = Math.round(img.height * ratio)
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.72)
  } finally { URL.revokeObjectURL(url) }
}
