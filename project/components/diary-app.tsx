'use client'

import { useCallback, useState, useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Cookie, Plus } from 'lucide-react'
import { CookieMap } from './cookie-map'
import { CalendarStrip } from './calendar-strip'
import { DiaryCard } from './diary-card'
import { PhotoLightbox } from './photo-lightbox'
import { NewEntryDialog } from './new-entry-dialog'
import { deleteEntry, saveEntry, useDiaryEntries } from '@/lib/diary-store'
import { SEED_ENTRIES, type DiaryEntry, type Photo } from '@/lib/diary'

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
  const latestSeed = SEED_ENTRIES[SEED_ENTRIES.length - 1]

  const [selectedId, setSelectedId] = useState<string>(latestSeed.id)
  const [selectedDate, setSelectedDate] = useState(latestSeed.date)
  const [cardOpen, setCardOpen] = useState(true)
  const [lightbox, setLightbox] = useState<{ photos: Photo[]; index: number | null }>({ photos: [], index: null })
  const [dialog, setDialog] = useState<{ open: boolean; date: string }>({ open: false, date: today })

  const selectedEntry =
    entries.find((entry) => entry.id === selectedId) ?? entries.find((entry) => entry.date === selectedDate)
  const activeEntry = selectedEntry ?? entries[entries.length - 1] ?? latestSeed
  const spotsCount = new Set(entries.map((entry) => entry.spot || entry.place)).size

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
    saveEntry(entry)
    setDialog((current) => ({ ...current, open: false }))
    setSelectedId(entry.id)
    setSelectedDate(entry.date)
    setCardOpen(true)
  }

  const handleDelete = (entry: DiaryEntry) => {
    if (window.confirm(`确定要把 ${entry.date}「${entry.spot || entry.place}」的这块饼干吃掉（删除）吗？`)) {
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
      <header className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-4 sm:px-6">
        <span className="cookie flex size-11 shrink-0 items-center justify-center rounded-full text-choco">
          <Cookie className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl text-choco sm:text-2xl">广东商场与美食饼干日记</h1>
          <p className="hidden text-sm text-muted-foreground sm:block">同一座城也能反复打卡，把每个逛过的商场烤成小饼干</p>
        </div>
        <p className="icing hidden rounded-full px-4 py-1.5 text-sm text-choco md:block">
          已烤 <strong className="font-display text-berry">{entries.length}</strong> 块 · 打卡{' '}
          <strong className="font-display text-berry">{spotsCount}</strong> 个好去处
        </p>
        <button
          type="button"
          onClick={() => setDialog({ open: true, date: selectedEntry ? today : selectedDate })}
          className="strawberry-icing cookie-press inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 font-display text-sm text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/40 sm:text-base"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span className="sm:hidden">烤新日记</span>
          <span className="hidden sm:inline">烤一块新日记</span>
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-3 sm:px-6 lg:flex-row lg:gap-6">
        <section aria-label="广东省地图" className="relative min-h-[30dvh] flex-1">
          <CookieMap
            entries={entries}
            pinPlace={activeEntry.place}
            hopKey={`${activeEntry.id}-${selectedDate}`}
            activePlace={selectedEntry?.place ?? null}
            onSelectPlace={(placeName) => {
              const found = entries.findLast((e) => e.place === placeName)
              if (found) selectEntryById(found.id)
            }}
          />
        </section>

        <AnimatePresence mode="wait" initial={false}>
          {cardOpen && (
            <motion.div
              key={selectedId || selectedDate}
              className="max-h-[46dvh] min-h-0 shrink-0 lg:max-h-none lg:w-[420px] lg:py-2"
              initial={isDesktop ? { opacity: 0, x: 60, rotate: 2 } : { opacity: 0, y: 60 }}
              animate={{ opacity: 1, x: 0, y: 0, rotate: 0 }}
              exit={isDesktop ? { opacity: 0, x: 40, rotate: -1 } : { opacity: 0, y: 40 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            >
              <DiaryCard
                date={selectedDate}
                entry={selectedEntry}
                onClose={() => setCardOpen(false)}
                onOpenPhoto={(photos, index) => setLightbox({ photos, index })}
                onCreate={(date) => setDialog({ open: true, date })}
                onDelete={handleDelete}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="shrink-0 px-3 pb-3 sm:px-6 sm:pb-5">
        <CalendarStrip entries={entries} selectedDate={selectedDate} today={today} onSelect={selectDate} />
      </div>

      <PhotoLightbox photos={lightbox.photos} index={lightbox.index} onIndexChange={setLightboxIndex} />
      <NewEntryDialog
        key={dialog.open ? dialog.date : 'closed'}
        open={dialog.open}
        defaultDate={dialog.date}
        entries={entries}
        onClose={closeDialog}
        onSave={handleSave}
      />
    </main>
  )
}
