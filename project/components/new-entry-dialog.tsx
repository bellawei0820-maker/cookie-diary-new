'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, Home, ImagePlus, Loader2, MapPin, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, PLACES, getPlace, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type NewEntryDialogProps = { open: boolean; defaultDate: string; entries: DiaryEntry[]; onClose: () => void; onSave: (entry: DiaryEntry) => void }
type AmapPoi = { id: string; name: string; address: string; cityname: string; adname: string; location: string }

const AMAP_KEY = 'e01e16638bcc48677d5da185a5069086'
const HOME_STORAGE_KEY = 'couple-diary-home-coords'

function gpsToCookieCoords(lng: number, lat: number) {
  const x = Math.round(466 + (lng - 113.2644) * 86)
  const y = Math.round(352 - (lat - 23.1291) * 94)
  return { x: Math.max(80, Math.min(MAP_WIDTH - 80, x)), y: Math.max(60, Math.min(MAP_HEIGHT - 60, y)) }
}

function mapCityName(cityname: string, adname: string): string {
  const full = `${cityname}${adname}`
  if (full.includes('佛山') || full.includes('顺德')) return '佛山顺德'
  if (full.includes('深圳')) return '深圳'
  if (full.includes('珠海') || full.includes('东澳')) return '珠海'
  if (full.includes('汕头') || full.includes('南澳')) return '汕头南澳岛'
  return '广州'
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
  const [searching, setSearching] = useState(false)
  const [pois, setPois] = useState<AmapPoi[]>([])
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
    setPois([])
    if (nextHome) {
      setPlace('广州')
      try {
        const saved = localStorage.getItem(HOME_STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved)
          setCoords({ x: parsed.x, y: parsed.y })
          setHint('已回到「温暖小家」坐标！若需微调，可直接搜索小区或点击下方地图')
          return
        }
      } catch {}
      setCoords({ x: 468, y: 353 })
      setHint('可输入小区名字搜索定位，或直接点击下方地图确定「我们的家」')
    } else {
      setHint(null)
    }
  }

  const onCityChange = (next: string) => {
    setPlace(next)
    setHint(null)
    setPois([])
    const p = getPlace(next)
    setCoords({ x: p.x, y: p.y })
  }

  const onSearchAmap = async () => {
    const raw = spot.trim()
    if (!raw) return setHint('请先输入店铺、街道、商场或景点名称')
    setSearching(true)
    setPois([])
    try {
      const cityQuery = isHome ? '广州' : place.replace('顺德', '').replace('南澳岛', '')
      const url = `https://amap.com{AMAP_KEY}&keywords=${encodeURIComponent(raw)}&city=${encodeURIComponent(cityQuery)}&citylimit=false&offset=6&extensions=base`
      const res = await fetch(url)
      const data = await res.json()
      if (data.status === '1' && Array.isArray(data.pois) && data.pois.length > 0) {
        setPois(data.pois)
        setHint(`高德地图为你找到 ${data.pois.length} 个真实地点，点击下方列表即可精准落点：`)
      } else {
        setHint('高德未找到完全匹配名称，可换个关键词再搜，或直接点击下方地图标点')
      }
    } catch {
      setHint('网络波动，请稍后重试或直接点击下方地图标点')
    } finally {
      setSearching(false)
    }
  }

  const applyPoi = (poi: AmapPoi) => {
    const [lngStr, latStr] = (poi.location || '').split(',')
    const lng = Number(lngStr)
    const lat = Number(latStr)
    if (!Number.isNaN(lng) && !Number.isNaN(lat)) {
      const mapped = gpsToCookieCoords(lng, lat)
      const detectedCity = isHome ? '广州' : mapCityName(poi.cityname || '', poi.adname || '')
      setPlace(detectedCity)
      setCoords(mapped)
      setSpot(poi.name)
      setPois([])
      setHint(`已精准定位到「${poi.cityname}${poi.adname} · ${poi.name}」`)
      if (isHome) {
        try { localStorage.setItem(HOME_STORAGE_KEY, JSON.stringify(mapped)) } catch {}
      }
    }
  }

  const handleBatchUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const compressed = await Promise.all(Array.from(fileList).map((f) => compressImage(f)))
    setPhotos((prev) => [...prev, ...compressed.map((src) => ({ src, caption: '' }))])
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!date) return setError('请选择日期')
    if (!isHome && !spot.trim()) return setError('请填写并搜索地点名称，或点击上方「🏠 回家」按钮')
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
        <div className="flex-1"><h2 className="font-display text-xl text-choco">记录新约会</h2><p className="text-xs text-muted-foreground">已接入高德真实地点搜索，选完自动精准定位</p></div>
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
              <span className="font-display text-sm text-caramel">优先搜索城市</span>
              <select value={place} onChange={(e) => onCityChange(e.target.value)} className={inputClass}>{PLACES.map((item) => (<option key={item.name} value={item.name}>{item.name}</option>))}</select>
            </label>
          )}
        </div>
        <div className="space-y-1.5">
          <span className="font-display text-sm text-caramel">{isHome ? '搜索小区定位（或直接点地图定在家里）' : '高德地点搜索（支持任意店铺 / 街道 / 景点）'}</span>
          <div className="flex gap-2">
            <input value={spot} onChange={(e) => setSpot(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void onSearchAmap() } }} placeholder={isHome ? '输入小区名搜索定位，或留空默认温暖小家' : '如：东山口庙前西街、陶陶居、海珠湿地'} className={inputClass} />
            <button type="button" disabled={searching} onClick={() => void onSearchAmap()} className="cookie cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm text-choco disabled:opacity-60">
              {searching ? <Loader2 className="size-4 animate-spin text-berry" /> : <Search className="size-4 text-berry" />}
              <span>{searching ? '搜索中' : '高德搜索'}</span>
            </button>
          </div>
        </div>
        {hint && <p className="text-xs font-medium text-berry">{hint}</p>}
        {pois.length > 0 && (
          <ul className="divide-y divide-[#ecd2ad] overflow-hidden rounded-2xl border-2 border-[#e8cda6] bg-white shadow-sm">
            {pois.map((poi) => (
              <li key={poi.id}>
                <button type="button" onClick={() => applyPoi(poi)} className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-[#fdf3e2]">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-berry" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm text-choco">{poi.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{poi.cityname}{poi.adname} · {typeof poi.address === 'string' ? poi.address : ''}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-1.5 rounded-2xl border-2 border-[#e8cda6] bg-[#fdf3e2] p-3">
          <div className="flex items-center justify-between text-xs"><span className="flex items-center gap-1 font-display text-caramel"><Crosshair className="size-3.5 text-berry" />{isHome ? '已锁定「温暖小家」方位（可点击微调）' : `已定位在「${place}」（点击微调）`}</span><span className="text-muted-foreground">({Math.round(coords.x)}, {Math.round(coords.y)})</span></div>
          <div className="relative h-32 w-full overflow-hidden rounded-xl border border-[#e3c59b] bg-[#f9eedc]">
            <svg ref={svgRef} viewBox={`${vbX} ${vbY} 200 130`} preserveAspectRatio="none" onPointerDown={handlePick} className="h-full w-full cursor-crosshair touch-none">
              {MAP_REGIONS.map((r) => (<path key={r.name} d={r.d} fill={place.startsWith(r.name) ? '#f08aa0' : '#efc283'} stroke="#fff3dd" strokeWidth="1.5" />))}
              {PLACES.map((p) => (<text key={p.name} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill="#8a5432" opacity="0.6" pointerEvents="none">{p.name}</text>))}
              <g transform={`translate(${coords.x}, ${coords.y})`} pointerEvents="none"><circle r="8" fill="#e85874" opacity="0.28" /><circle r="4" fill="#e85874" stroke="#ffffff" strokeWidth="1.5" /></g>
            </svg>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm text-caramel">📸 约会照片（选填，支持一次多选云端保存）</span>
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

async function compressImage(file: File, maxSize = 1000): Promise<string> {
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
