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
  const [lockModal, setLockModal] = useState<{ open: boolean; pendingDate: string | null; pendingEdit: DiaryEntry | null }>({
    open: false,
    pendingDate: null,
    pendingEdit: null,
  })
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)

  const [selectedId, setSelectedId] = useState<string>('')
  const [selectedDate, setSelectedDate] = useState(today)
  const [cardOpen, setCardOpen] = useState(true)
  const [lightbox, setLightbox] = useState<{ photos: Photo[]; index: number | null }>({ photos: [], index: null })
  const [dialog, setDialog] = useState<{ open: boolean; date: string; editing: DiaryEntry | null }>({
    open: false,
    date: today,
    editing: null,
  })

  useEffect(() => {
    try {
      if (window.localStorage.getItem(UNLOCK_STORAGE_KEY) === SECRET_CODE) {
        setUnlocked(true)
      }
    } catch {}
  }, [])

  const openPinModal = (pendingDate: string | null = null, pendingEdit: DiaryEntry | null = null) => {
    setPinInput('')
    setPinError(false)
    setLockModal({ open: true, pendingDate, pendingEdit })
  }

  const handleToggleLock = () => {
    if (unlocked) {
      setUnlocked(false)
      try { window.localStorage.removeItem(UNLOCK_STORAGE_KEY) } catch {}
      return
    }
    openPinModal(null, null)
  }

  const verifyPin = (code: string) => {
    if (code.trim() === SECRET_CODE) {
      setUnlocked(true)
      try { window.localStorage.setItem(UNLOCK_STORAGE_KEY, SECRET_CODE) } catch {}
      const { pendingDate, pendingEdit } = lockModal
      setLockModal({ open: false, pendingDate: null, pendingEdit: null })
      if (pendingEdit) {
        setDialog({ open: true, date: pendingEdit.date, editing: pendingEdit })
      } else if (pendingDate) {
        setDialog({ open: true, date: pendingDate, editing: null })
      }
    } else {
      setPinError(true)
    }
  }

  const openCreateDialog = (targetDate: string) => {
    if (!unlocked) {
      openPinModal(targetDate, null)
      return
    }
    setDialog({ open: true, date: targetDate, editing: null })
  }

  const openEditDialog = (entry: DiaryEntry) => {
    if (!unlocked) {
      openPinModal(null, entry)
      return
    }
    setDialog({ open: true, date: entry.date, editing: entry })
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
    setDialog((current) => ({ ...current, open: false, editing: null }))
    setSelectedId(entry.id)
    setSelectedDate(entry.date)
    setCardOpen(true)
  }

  const handleDelete = (entry: DiaryEntry) => {
    if (!unlocked) {
      openPinModal(null, null)
      return
    }
    const name = entry.isHome ? '悠享居' : entry.spot || entry.place
    if (window.confirm(`确定要删除 ${entry.date}「${name}」的这条记录吗？`)) {
      deleteEntry(entry.id)
    }
  }

  const closeDialog = useCallback(() => setDialog((current) => ({ ...current, open: false, editing: null })), [])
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

        <div className="flex shrink-0 items-center gap-2.5">
          <p className="icing hidden rounded-full px-3.5 py-1.5 text-xs text-choco lg:block">
            已记录 <strong className="font-display text-berry">{entries.length}</strong> 次 ·{' '}
            <strong className="font-display text-berry">{spotsCount}</strong> 个足迹
          </p>

          {unlocked && (
            <button
              type="button"
              onClick={() => openCreateDialog(today)}
              className="strawberry-icing cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 font-display text-sm text-white sm:px-4"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>记录新足迹</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleLock}
            aria-label={unlocked ? '已解锁（点击重新上锁）' : '只读锁（点击输入口令解锁）'}
            title={unlocked ? '已解锁（点击重新上锁）' : '只读锁（点击输入口令解锁）'}
            className="cookie cookie-press flex size-9 shrink-0 items-center justify-center rounded-full text-choco"
          >
            {unlocked ? <Unlock className="size-4 text-emerald-600" /> : <Lock className="size-4 text-berry" />}
          </button>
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
              className="max-h-[36dvh] min-h-0 shrink-0 lg:max-h-none lg:w-[420px] lg:py-1"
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
                onEdit={openEditDialog}
                onDelete={handleDelete}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {lockModal.open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-choco/45 p-5 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLockModal({ open: false, pendingDate: null, pendingEdit: null })}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              className="icing w-full max-w-xs rounded-[2rem] p-5 text-center shadow-xl"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-2.5 flex size-11 items-center justify-center rounded-full bg-[#fde5d8] text-berry">
                <Lock className="size-5" />
              </div>
              <h2 className="font-display text-lg text-choco">输入情侣专属口令</h2>
              <p className="mt-1 text-xs text-muted-foreground">输完 4 位口令将自动解锁</p>

              <input
                type="tel"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  const val = e.target.value
                  setPinInput(val)
                  setPinError(false)
                  if (val.length === 4) verifyPin(val)
                }}
                placeholder="••••"
                className="mt-3.5 w-full rounded-2xl border-2 border-[#e8cda6] bg-white px-4 py-2.5 text-center font-display text-xl tracking-[0.4em] text-choco outline-none focus:border-berry"
              />
              {pinError && <p className="mt-1.5 text-xs font-medium text-destructive">口令不对哦，再试一次吧～</p>}

              <button
                type="button"
                onClick={() => setLockModal({ open: false, pendingDate: null, pendingEdit: null })}
                className="cookie cookie-press mt-4 w-full rounded-full py-2.5 font-display text-sm text-choco"
              >
                取消
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <PhotoLightbox photos={lightbox.photos} index={lightbox.index} onIndexChange={setLightboxIndex} />
      <NewEntryDialog
        key={dialog.open ? (dialog.editing?.id ?? dialog.date) : 'closed'}
        open={dialog.open && unlocked}
        defaultDate={dialog.date}
        editingEntry={dialog.editing}
        entries={entries}
        onClose={closeDialog}
        onSave={handleSave}
      />
    </main>
  )
}
