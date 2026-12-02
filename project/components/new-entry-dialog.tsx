'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, Home, ImagePlus, Loader2, MapPin, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, PLACES, getPlace, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type NewEntryDialogProps = { open: boolean; defaultDate: string; entries: DiaryEntry[]; onClose: () => void; onSave: (entry: DiaryEntry) => void }
type AmapTip = { id: string; name: string; district: string; address: string; location: string }

const AMAP_KEY = 'e01e16638bcc48677d5da185a5069086'
const HOME_STORAGE_KEY = 'couple-diary-home-coords'

function gpsToCookieCoords(lng: number, lat: number) {
  const x = Math.round(466 + (lng - 113.2644) * 86)
  const y = Math.round(352 - (lat - 23.1291) * 94)
  return { x: Math.max(60, Math.min(MAP_WIDTH - 60, x)), y: Math.max(50, Math.min(MAP_HEIGHT - 50, y)) }
}

// 高德输入联想接口（支持住宅小区、街道、商场分店，返回最多 10 条带详细地址的候选项）
function fetchAmapTips(keywords: string): Promise<{ status: string; info?: string; tips?: AmapTip[] }> {
  return new Promise((resolve, reject) => {
    const cbName = `__amap_tip_${Date.now()}_${Math.floor(Math.random() * 1000)}`
    const script = document.createElement('script')
    const timer = window.setTimeout(() => { cleanup(); reject(new Error('timeout')) }, 8000)
    const cleanup = () => {
      window.clearTimeout(timer)
      delete (window as unknown as Record<string, unknown>)[cbName]
      script.remove()
    }
    ;(window as unknown as Record<string, unknown>)[cbName] = (data: { status: string; info?: string; tips?: AmapTip[] }) => {
      cleanup()
      resolve(data)
    }
    script.src = `https://amap.com{AMAP_KEY}&keywords=${encodeURIComponent(keywords)}&datatype=all&callback=${cbName}`
    script.onerror = () => { cleanup(); reject(new Error('error')) }
    document.body.appendChild(script)
  })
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
  const [tips, setTips] = useState<AmapTip[]>([])
  const [selectedDone, setSelectedDone] = useState(false)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // 输入关键字停顿 0.35 秒后，自动弹出下方候选地址列表
  useEffect(() => {
    const raw = spot.trim()
    if (!raw || selectedDone) {
      setTips([])
      return
    }
    const timer = window.setTimeout(() => {
      void runSearch(raw)
    }, 350)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spot, selectedDone])

  const runSearch = async (raw: string) => {
    setSearching(true)
    try {
      const data = await fetchAmapTips(raw)
      if (data.status === '1' && Array.isArray(data.tips)) {
        const valid = data.tips.filter((t) => typeof t.location === 'string' && t.location.includes(','))
        setTips(valid)
        if (valid.length > 0) setHint(`找到 ${valid.length} 个地点，请从下方选择具体分店或小区：`)
        else setHint('未找到匹配坐标，可换个关键词（如加上区名）或直接点击下方地图标点')
      } else {
        setHint(`高德提示：${data.info || '查询异常'}`)
      }
    } catch {
      setHint('网络请求超时，可直接点击下方地图手动标点')
    } finally {
      setSearching(false)
    }
  }

  const toggleHomeMode = (nextHome: boolean) => {
    setIsHome(nextHome)
    setError(null)
    setTips([])
    if (nextHome) {
      setPlace('广州')
      try {
        const saved = localStorage.getItem(HOME_STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved)
          setCoords({ x: parsed.x, y: parsed.y })
          setHint('已回到「温暖小家」坐标！若需定位到具体小区，请在上方输入小区名选择')
          return
        }
      } catch {}
      setCoords({ x: 468, y: 353 })
      setHint('请在上方输入你们的小区名字，从下拉列表选择即可精准定在家里！')
    } else {
      setHint(null)
    }
  }

  const applyTip = (tip: AmapTip) => {
    const [lngStr, latStr] = (tip.location || '').split(',')
    const lng = Number(lngStr)
    const lat = Number(latStr)
    if (!Number.isNaN(lng) && !Number.isNaN(lat)) {
      const mapped = gpsToCookieCoords(lng, lat)
      const cityMatch = tip.district.match(/([^省]+市)/)?.[1]?.replace('市', '') || '广州'
      setPlace(isHome ? '广州' : cityMatch)
      setCoords(mapped)
      setSpot(tip.name)
      setSelectedDone(true)
      setTips([])
      const addrStr = typeof tip.address === 'string' ? tip.address : ''
      setHint(`已精准选定：「${tip.name}」（${tip.district}${addrStr ? ' · ' + addrStr : ''}）`)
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
    if (!isHome && !spot.trim()) return setError('请输入并选择地点名称，或点击上方「🏠 回家」按钮')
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

  const vbX = Math.max(0, Math.min(MAP_WIDTH - 240, coords.x - 120))
  const vbY = Math.max(0, Math.min(MAP_HEIGHT - 150, coords.y - 75))
  const handlePick = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    const next = { x: vbX + ((e.clientX - rect.left) / rect.width) * 240, y: vbY + ((e.clientY - rect.top) / rect.height) * 150 }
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
        <div className="flex-1"><h2 className="font-display text-xl text-choco">记录新约会</h2><p className="text-xs text-muted-foreground">输入关键字自动弹出详细地址选项（支持小区/分店）</p></div>
        <button type="button" onClick={onClose} aria-label="关闭" className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"><X className="size-4" /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#fdf3e2] p-1.5">
          <button type="button" onClick={() => toggleHomeMode(false)} className={cn('rounded-xl py-2 font-display text-sm transition', !isHome ? 'strawberry-icing text-white shadow-sm' : 'text-choco hover:bg-white/60')}>🎡 出门逛街 / 游玩</button>
          <button type="button" onClick={() => toggleHomeMode(true)} className={cn('flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm transition', isHome ? 'bg-orange-500 text-white shadow-sm' : 'text-choco hover:bg-white/60')}><Home className="size-4" /><span>🏠 回家 / 宅家约会</span></button>
        </div>
        <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">日期</span><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} /></label>
        <div className="space-y-1.5">
          <span className="font-display text-sm text-caramel">{isHome ? '搜索小区定位（输入关键字从下方列表选小区）' : '地点关键字搜索（支持分店区分 / 小区 / 街道）'}</span>
          <div className="flex gap-2">
            <input value={spot} onChange={(e) => { setSpot(e.target.value); setSelectedDone(false) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (spot.trim()) void runSearch(spot.trim()) } }} placeholder={isHome ? '如：悠享居、保利天悦' : '如：佛山山姆、东山口、南澳岛'} className={inputClass} />
            <button type="button" disabled={searching} onClick={() => { if (spot.trim()) void runSearch(spot.trim()) }} className="cookie cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm text-choco disabled:opacity-60">
              {searching ? <Loader2 className="size-4 animate-spin text-berry" /> : <Search className="size-4 text-berry" />}
              <span>{searching ? '搜索中' : '搜索'}</span>
            </button>
          </div>
        </div>
        {hint && <p className="text-xs font-medium text-berry">{hint}</p>}
        {tips.length > 0 && (
          <ul className="max-h-52 divide-y divide-[#ecd2ad] overflow-y-auto rounded-2xl border-2 border-[#e8cda6] bg-white shadow-md">
            {tips.map((tip, i) => (
              <li key={`${tip.id}-${i}`}>
                <button type="button" onClick={() => applyTip(tip)} className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-[#fdf3e2]">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-berry" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm text-choco">{tip.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{tip.district}{typeof tip.address === 'string' && tip.address ? ` · ${tip.address}` : ''}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-1.5 rounded-2xl border-2 border-[#e8cda6] bg-[#fdf3e2] p-3">
          <div className="flex items-center justify-between text-xs"><span className="flex items-center gap-1 font-display text-caramel"><Crosshair className="size-3.5 text-berry" />{isHome ? '已锁定「温暖小家」方位（可点击微调）' : `当前方位「${place}」（点击地图可微调）`}</span><span className="text-muted-foreground">({Math.round(coords.x)}, {Math.round(coords.y)})</span></div>
          <div className="relative h-32 w-full overflow-hidden rounded-xl border border-[#e3c59b] bg-[#f9eedc]">
            <svg ref={svgRef} viewBox={`${vbX} ${vbY} 240 150`} preserveAspectRatio="none" onPointerDown={handlePick} className="h-full w-full cursor-crosshair touch-none">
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
