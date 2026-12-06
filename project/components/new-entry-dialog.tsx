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
const DEFAULT_HOME_GPS = { lng: 113.2558, lat: 23.1852 }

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
      return { lng: editingEntry.x, lat: editingEntry.y ?? 23.1291 }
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

  const toggleHomeMode = (nextHome: boolean) => {
    setIsHome(nextHome)
    setError(null)
    setTips([])
    if (nextHome) {
      setPlace('广州')
      setSpot(DEFAULT_HOME_SPOT)
      setGps(DEFAULT_HOME_GPS)
      setSelectedDone(true)
      setHint('已锁定广州市白云区「悠享居」')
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
