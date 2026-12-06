'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Home, ImagePlus, Loader2, MapPin, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type NewEntryDialogProps = {
  open: boolean
  defaultDate: string
  editingEntry?: DiaryEntry | null
  entries: DiaryEntry[]
  onClose: () => void
  onSave: (entry: DiaryEntry) => void
}
type AmapTip = { id: string; name: string; district: string; address: string; location: string }

const DEFAULT_HOME_SPOT = '悠享居'
const DEFAULT_HOME_GPS = { lng: 113.2498, lat: 23.1922 }
const HOME_GPS_CACHE_KEY = 'couple-diary.home-gps.v2'

export function NewEntryDialog({ open, defaultDate, editingEntry, onClose, onSave }: NewEntryDialogProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex items-end justify-center bg-choco/45 backdrop-blur-[2px] sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" className="icing flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[2rem] sm:rounded-[2rem]" initial={{ y: 80, scale: 0.94, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 60, scale: 0.96, opacity: 0 }} transition={{ type: 'spring', stiffness: 280, damping: 26 }} onClick={(e) => e.stopPropagation()}>
            <EntryForm defaultDate={defaultDate} editingEntry={editingEntry} onClose={onClose} onSave={onSave} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function EntryForm({ defaultDate, editingEntry, onClose, onSave }: Omit<NewEntryDialogProps, 'open' | 'entries'>) {
  const formId = useId()
  const isEditing = Boolean(editingEntry)

  const [date, setDate] = useState(editingEntry?.date ?? defaultDate)
  const [isHome, setIsHome] = useState(Boolean(editingEntry?.isHome))
  const [place, setPlace] = useState(editingEntry?.place ?? '广州')
  const [spot, setSpot] = useState(editingEntry?.spot ?? '')
  const [gps, setGps] = useState<{ lng: number; lat: number }>(() => {
    if (editingEntry && typeof editingEntry.x === 'number' && editingEntry.x < 200) {
      return { lng: editingEntry.x, lat: editingEntry.y ?? DEFAULT_HOME_GPS.lat }
    }
    return DEFAULT_HOME_GPS
  })
  const [hint, setHint] = useState<string | null>(
    editingEntry ? `当前已定位：${editingEntry.isHome ? '悠享居' : `${editingEntry.place} · ${editingEntry.spot}`}` : null,
  )
  const [searching, setSearching] = useState(false)
  const [tips, setTips] = useState<AmapTip[]>([])
  const [selectedDone, setSelectedDone] = useState(Boolean(editingEntry))
  const [photos, setPhotos] = useState<Photo[]>(() =>
    editingEntry ? [...(editingEntry.foods ?? []), ...(editingEntry.fun ?? [])].filter((p) => Boolean(p?.src)) : [],
  )
  const [note, setNote] = useState(editingEntry?.note ?? '')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const raw = spot.trim()
    if (isHome || !raw || selectedDone) {
      setTips([])
      return
    }
    const timer = window.setTimeout(() => { void runSearch(raw) }, 350)
    return () => window.clearTimeout(timer)
  }, [spot, selectedDone, isHome])

  const runSearch = async (raw: string) => {
    setSearching(true)
    try {
      const res = await fetch(`/api/amap?keywords=${encodeURIComponent(raw)}`)
      const data = await res.json()
      if (data.status === '1' && Array.isArray(data.tips)) {
        const valid = data.tips.filter((t: AmapTip) => typeof t.location === 'string' && t.location.includes(','))
        setTips(valid)
        if (valid.length > 0) setHint(`找到 ${valid.length} 个地点，请点击下方具体位置精准落点：`)
        else setHint('未找到匹配地址，可换个关键词（如加上区名）再搜')
      } else {
        setHint(`高德提示：${data.info || '查询异常'}`)
      }
    } catch {
      setHint('网络查询波动，请重试')
    } finally {
      setSearching(false)
    }
  }

  const toggleHomeMode = async (nextHome: boolean) => {
    setIsHome(nextHome)
    setError(null)
    setTips([])
    if (nextHome) {
      setPlace('广州')
      setSpot(DEFAULT_HOME_SPOT)
      setSelectedDone(true)
      try {
        const cached = window.localStorage.getItem(HOME_GPS_CACHE_KEY)
        if (cached) {
          const parsed = JSON.parse(cached)
          if (typeof parsed?.lng === 'number' && typeof parsed?.lat === 'number') {
            setGps(parsed)
            setHint('已精准定位：广州市白云区棠溪打铁基西街 · 悠享居')
            return
          }
        }
      } catch {}

      setGps(DEFAULT_HOME_GPS)
      setHint('已自动定位：广州市白云区棠溪打铁基西街 · 悠享居')
      try {
        const res = await fetch(`/api/amap?keywords=${encodeURIComponent('悠享居 棠溪打铁基西街')}`)
        const data = await res.json()
        const match = Array.isArray(data.tips)
          ? data.tips.find((t: AmapTip) => t.name.includes('悠享居') && typeof t.location === 'string' && t.location.includes(','))
          : null
        if (match) {
          const [lngStr, latStr] = match.location.split(',')
          const exact = { lng: Number(lngStr), lat: Number(latStr) }
          if (!Number.isNaN(exact.lng) && !Number.isNaN(exact.lat)) {
            setGps(exact)
            window.localStorage.setItem(HOME_GPS_CACHE_KEY, JSON.stringify(exact))
          }
        }
      } catch {}
    } else {
      setSpot('')
      setSelectedDone(false)
      setHint(null)
    }
  }

  const applyTip = (tip: AmapTip) => {
    const [lngStr, latStr] = (tip.location || '').split(',')
    const lng = Number(lngStr)
    const lat = Number(latStr)
    if (!Number.isNaN(lng) && !Number.isNaN(lat)) {
      const cityMatch = tip.district.match(/([^省]+市)/)?.[1]?.replace('市', '') || '广州'
      setPlace(cityMatch)
      setGps({ lng, lat })
      setSpot(tip.name)
      setSelectedDone(true)
      setTips([])
      const addrStr = typeof tip.address === 'string' ? tip.address : ''
      setHint(`已精准选定：「${tip.name}」（${tip.district}${addrStr ? ' · ' + addrStr : ''}）`)
    }
  }
  const handleBatchUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const compressed = await Promise.all(Array.from(fileList).map((f) => compressImage(f)))
    setPhotos((prev) => [...prev, ...compressed.map((src) => ({ src, caption: '' }))])
  }

  const updateCaption = (index: number, caption: string) => {
    setPhotos((prev) => prev.map((item, i) => (i === index ? { ...item, caption } : item)))
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!date) return setError('请选择日期')
    if (!isHome && !spot.trim()) return setError('请输入并从下拉列表选择地点名称，或点击上方「🏠 回家」')
    const validPhotos = photos.filter((p) => p.src)
    if (!note.trim() && validPhotos.length === 0) return setError('传张照片，或者写句随手记吧')
    onSave({
      id: editingEntry?.id ?? `entry-${Date.now()}`,
      date,
      place: isHome ? '广州' : place,
      spot: isHome ? (spot.trim() || DEFAULT_HOME_SPOT) : spot.trim(),
      isHome,
      x: gps.lng,
      y: gps.lat,
      foods: validPhotos,
      fun: [],
      note: note.trim(),
    })
  }

  const inputClass = 'w-full rounded-2xl border-2 border-[#e8cda6] bg-white/80 px-3.5 py-2.5 text-[15px] text-choco shadow-[inset_0_2px_3px_rgba(180,120,60,0.12)] outline-none transition placeholder:text-[#c9a77d] focus:border-berry focus:ring-4 focus:ring-berry/20'

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <header className="flex items-center gap-3 border-b-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <span className="cookie flex size-10 items-center justify-center rounded-full text-choco"><ImagePlus className="size-5" /></span>
        <div className="flex-1"><h2 className="font-display text-xl text-choco">{isEditing ? '编辑这条记录' : '记录新足迹'}</h2><p className="text-xs text-muted-foreground">高德街道级精准定位，每张照片下方可独立配小字</p></div>
        <button type="button" onClick={onClose} aria-label="关闭" className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"><X className="size-4" /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#fdf3e2] p-1.5">
          <button type="button" onClick={() => void toggleHomeMode(false)} className={cn('rounded-xl py-2 font-display text-sm transition', !isHome ? 'strawberry-icing text-white shadow-sm' : 'text-choco hover:bg-white/60')}>🎡 出门逛街 / 游玩</button>
          <button type="button" onClick={() => void toggleHomeMode(true)} className={cn('flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm transition', isHome ? 'bg-orange-500 text-white shadow-sm' : 'text-choco hover:bg-white/60')}><Home className="size-4" /><span>🏠 回家 · 悠享居</span></button>
        </div>
        <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">日期</span><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} /></label>

        {isHome ? (
          <div className="space-y-1.5 rounded-2xl border-2 border-orange-200 bg-orange-50/70 p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-sm text-orange-700"><Home className="size-4" />已精准定位：广州市白云区棠溪 · 悠享居</span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs text-orange-600 shadow-xs">免搜索直达</span>
            </div>
            <input value={spot} onChange={(e) => setSpot(e.target.value)} placeholder="悠享居（可补充小标题，如：悠享居 · 一起煮火锅）" className={inputClass} />
          </div>
        ) : (
          <div className="space-y-1.5">
            <span className="font-display text-sm text-caramel">地点搜索（输入关键字从下方选择具体位置）</span>
            <div className="flex gap-2">
              <input value={spot} onChange={(e) => { setSpot(e.target.value); setSelectedDone(false) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (spot.trim()) void runSearch(spot.trim()) } }} placeholder="如：白云万象汇、佛山山姆" className={inputClass} />
              <button type="button" disabled={searching} onClick={() => { if (spot.trim()) void runSearch(spot.trim()) }} className="cookie cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm text-choco disabled:opacity-60">
                {searching ? <Loader2 className="size-4 animate-spin text-berry" /> : <Search className="size-4 text-berry" />}
                <span>{searching ? '搜索中' : '搜索'}</span>
              </button>
            </div>
            {hint && (
              <p className="flex items-center gap-1 text-xs font-medium text-berry">
                {selectedDone && <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />}
                <span>{hint}</span>
              </p>
            )}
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
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm text-caramel">照片与配字（每张下方可写一句小字，选填）</span>
            <label htmlFor={`${formId}-multi`} className="cookie cookie-press inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-display text-choco"><Upload className="size-3.5 text-berry" /><span>选照片 ({photos.length})</span></label>
            <input id={`${formId}-multi`} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => handleBatchUpload(e.target.files)} />
          </div>
          {photos.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-[#fdf3e2] p-2.5 sm:grid-cols-3">
              {photos.map((photo, index) => (
                <div key={index} className="flex flex-col gap-1.5 rounded-xl border border-[#e3c59b] bg-white p-1.5">
                  <div className="relative aspect-square overflow-hidden rounded-lg bg-[#f8ebd5]">
                    <img src={photo.src} alt="预览" className="size-full object-cover" />
                    <button type="button" onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== index))} aria-label="移除" className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white"><Trash2 className="size-3.5" /></button>
                  </div>
                  <input
                    value={photo.caption}
                    onChange={(e) => updateCaption(index, e.target.value)}
                    placeholder="配一句小字..."
                    className="w-full rounded-lg border border-[#edd4b0] bg-[#fffaf2] px-2 py-1 text-xs text-choco outline-none placeholder:text-[#c9a77d] focus:border-berry"
                  />
                </div>
              ))}
              <label htmlFor={`${formId}-multi`} className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#d8b482] bg-white/70 text-caramel hover:border-berry hover:text-berry"><Plus className="size-5" /><span className="text-xs">继续添加</span></label>
            </div>
          )}
        </div>
        <label className="block space-y-1.5"><span className="font-display text-sm text-caramel">随手记（选填）</span><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="不想写字可留空，想记点什么都行……" className={cn(inputClass, 'resize-none')} /></label>
        {error && <p role="alert" className="rounded-2xl bg-[#fde4e0] px-3 py-2 text-sm text-destructive">{error}</p>}
      </div>
      <footer className="flex gap-3 border-t-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <button type="button" onClick={onClose} className="cookie cookie-press flex-1 rounded-full px-4 py-2.5 font-display text-choco">再想想</button>
        <button type="submit" className="strawberry-icing cookie-press flex-grow-2 rounded-full px-4 py-2.5 font-display text-white">{isEditing ? '保存修改' : '放进烤箱'}</button>
      </footer>
    </form>
  )
}

async function compressImage(file: File, maxSize = 2000): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.src = url; await img.decode()
    const ratio = Math.min(1, maxSize / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * ratio); canvas.height = Math.round(img.height * ratio)
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.88)
  } finally { URL.revokeObjectURL(url) }
}
