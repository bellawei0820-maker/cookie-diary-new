'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Heart, Lock, Plus, Unlock } from 'lucide-react'
import { CookieMap } from './cookie-map'
import { CalendarStrip } from './calendar-strip'
import { DiaryCard } from './diary-card'
import { PhotoLightbox } from './photo-lightbox'
import { NewEntryDialog } from './new-entry-dialog'
import { deleteEntry, saveEntry, useDiaryEntries } from '@/lib/diary-store'
import { type DiaryEntry, type Photo } from '@/lib/diary'

const SECRET_CODE = '1103'
const UNLOCK_STORAGE_KEY = 'couple-diary.unlocked.v1'
const DESKTOP_QUERY = '(min-width: 1024px)'

function useIsDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(DESKTOP_QUERY)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  )
}

export function DiaryApp({ today }: { today: string }) {
  const entries = useDiaryEntries()
  const isDesktop = useIsDesktop()

  const [unlocked, setUnlocked] = useState(false)
  const [selectedId, setSelectedId] = useState<string>('')
  const [selectedDate, setSelectedDate] = useState(today)
  const [cardOpen, setCardOpen] = useState(true)
  const [lightbox, setLightbox] = useState<{ photos: Photo[]; index: number | null }>({ photos: [], index: null })
  const [dialog, setDialog] = useState<{ open: boolean; date: string }>({ open: false, date: today })

  useEffect(() => {
    try {
      if (window.localStorage.getItem(UNLOCK_STORAGE_KEY) === SECRET_CODE) {
        setUnlocked(true)
      }
    } catch {}
  }, [])

  const handleToggleLock = () => {
    if (unlocked) {
      setUnlocked(false)
      try { window.localStorage.removeItem(UNLOCK_STORAGE_KEY) } catch {}
      return
    }
    const input = window.prompt('请输入你们的情侣专属口令以解锁编辑权限：')
    if (input === null) return
    if (input.trim() === SECRET_CODE) {
      setUnlocked(true)
      try { window.localStorage.setItem(UNLOCK_STORAGE_KEY, SECRET_CODE) } catch {}
    } else {
      window.alert('口令不对哦～目前为只读保护模式')
    }
  }

  const openCreateDialog = (targetDate: string) => {
    if (!unlocked) {
      const input = window.prompt('当前为只读保护模式，请输入情侣专属口令解锁：')
      if (input?.trim() !== SECRET_CODE) {
        if (input !== null) window.alert('口令不对哦～无法新增或修改日记')
        return
      }
      setUnlocked(true)
      try { window.localStorage.setItem(UNLOCK_STORAGE_KEY, SECRET_CODE) } catch {}
    }
    setDialog({ open: true, date: targetDate })
  }

  const selectedEntry =
    entries.find((entry) => entry.id === selectedId) ??
    entries.find((entry) => entry.date === selectedDate) ??
    entries[entries.length - 1]
  const spotsCount = new Set(entries.map((entry) => (entry.isHome ? '悠享居' : entry.spot || entry.place))).size

  const selectDate = (date: string) => {
    const dayEntries = entries.filter((item) => item.date === date)
    setSelectedDate(date)
    if (dayEntries.length > 0) {
      const currentIndex = dayEntries.findIndex((item) => item.id === selectedId)
      const nextEntry = dayEntries[(currentIndex + 1) % dayEntries.length]
      setSelectedId(nextEntry.id)
    } else {
      setSelectedId('')
    }
    setCardOpen(true)
  }

  const selectEntryById = (id: string) => {
    const target = entries.find((item) => item.id === id)
    if (target) {
      setSelectedId(target.id)
      setSelectedDate(target.date)
      setCardOpen(true)
    }
  }

  const handleSave = (entry: DiaryEntry) => {
    if (!unlocked) return
    saveEntry(entry)
    setDialog((current) => ({ ...current, open: false }))
    setSelectedId(entry.id)
    setSelectedDate(entry.date)
    setCardOpen(true)
  }

  const handleDelete = (entry: DiaryEntry) => {
    if (!unlocked) {
      window.alert('当前为只读保护模式，请先点击右上角「🔒 只读锁」输入口令后再操作')
      return
    }
    const name = entry.isHome ? '悠享居' : entry.spot || entry.place
    if (window.confirm(`确定要删除 ${entry.date}「${name}」的这条约会记录吗？`)) {
      deleteEntry(entry.id)
    }
  }

  const closeDialog = useCallback(() => setDialog((current) => ({ ...current, open: false })), [])
  const setLightboxIndex = useCallback(
    (index: number | null) => setLightbox((current) => ({ ...current, index })),
    [],
  )

  return (
    <main className="baking-paper flex h-dvh flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="strawberry-icing flex size-10 shrink-0 items-center justify-center rounded-full text-white sm:size-11">
            <Heart className="size-5 fill-current sm:size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl text-choco sm:text-2xl">情侣日记</h1>
            <p className="hidden truncate text-xs text-muted-foreground md:block">
              走过的每座城与宅家日常，烤成甜甜小饼干
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <p className="icing hidden rounded-full px-3.5 py-1.5 text-xs text-choco lg:block">
            已记录 <strong className="font-display text-berry">{entries.length}</strong> 次 ·{' '}
            <strong className="font-display text-berry">{spotsCount}</strong> 个足迹
          </p>

          <button
            type="button"
            onClick={handleToggleLock}
            title={unlocked ? '点击重新锁定为只读模式' : '输入口令解锁编辑'}
            className="cookie cookie-press inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-2 font-display text-xs text-choco sm:text-sm"
          >
            {unlocked ? <Unlock className="size-3.5 text-emerald-600" /> : <Lock className="size-3.5 text-berry" />}
            <span>{unlocked ? '已解锁' : '只读锁'}</span>
          </button>

          {unlocked && (
            <button
              type="button"
              onClick={() => openCreateDialog(today)}
              className="strawberry-icing cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 font-display text-sm text-white sm:px-4"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>记录新约会</span>
            </button>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-3 sm:px-6 sm:pb-5 lg:flex-row lg:gap-6">
        <section aria-label="专属情侣地图" className="relative min-h-[34dvh] flex-1">
          <CookieMap
            entries={entries}
            activeEntry={selectedEntry}
            hopKey={`${selectedEntry?.id ?? 'empty'}-${selectedDate}`}
            hasSelectedCard={Boolean(selectedEntry)}
            onSelectEntry={selectEntryById}
          />

          <div className="absolute left-2 top-2 z-30 sm:left-3 sm:top-3">
            <CalendarStrip
              entries={entries}
              selectedDate={selectedEntry?.date ?? selectedDate}
              today={today}
              onSelect={selectDate}
            />
          </div>
        </section>

        <AnimatePresence mode="wait" initial={false}>
          {cardOpen && (
            <motion.div
              key={selectedEntry?.id || 'welcome'}
              className="max-h-[46dvh] min-h-0 shrink-0 lg:max-h-none lg:w-[420px] lg:py-1"
              initial={isDesktop ? { opacity: 0, x: 60, rotate: 2 } : { opacity: 0, y: 60 }}
              animate={{ opacity: 1, x: 0, y: 0, rotate: 0 }}
              exit={isDesktop ? { opacity: 0, x: 40, rotate: -1 } : { opacity: 0, y: 40 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            >
              <DiaryCard
                date={selectedEntry?.date ?? selectedDate}
                entry={selectedEntry}
                onClose={() => setCardOpen(false)}
                onOpenPhoto={(photos, index) => setLightbox({ photos, index })}
                onCreate={(date) => openCreateDialog(date)}
                onDelete={handleDelete}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <PhotoLightbox photos={lightbox.photos} index={lightbox.index} onIndexChange={setLightboxIndex} />
      <NewEntryDialog
        key={dialog.open ? dialog.date : 'closed'}
        open={dialog.open && unlocked}
        defaultDate={dialog.date}
        entries={entries}
        onClose={closeDialog}
        onSave={handleSave}
      />
    </main>
  )
}
