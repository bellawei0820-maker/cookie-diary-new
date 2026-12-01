'use client'

import { useEffect, useMemo, useRef } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { parseISODate, toISODate, type DiaryEntry } from '@/lib/diary'
import { cn } from '@/lib/utils'

type CalendarStripProps = {
  entries: DiaryEntry[]
  selectedDate: string
  today: string
  onSelect: (date: string) => void
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']
const CHIPS = [
  'left-[22%] top-[24%] h-2 w-2.5 rotate-12',
  'right-[20%] top-[30%] h-2.5 w-2 -rotate-12',
  'left-[30%] bottom-[22%] h-2 w-2 rotate-45',
  'right-[28%] bottom-[26%] h-1.5 w-2 -rotate-6',
]

function buildDays(entries: DiaryEntry[], today: string) {
  const dates = [...entries.map((entry) => entry.date), today].sort()
  const start = parseISODate(dates[0])
  start.setDate(start.getDate() - 3)
  const end = parseISODate(dates[dates.length - 1])
  end.setDate(end.getDate() + 6)
  const days: string[] = []
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    days.push(toISODate(cursor))
  }
  return days
}

export function CalendarStrip({ entries, selectedDate, today, onSelect }: CalendarStripProps) {
  const listRef = useRef<HTMLUListElement>(null)
  const byDate = useMemo(() => new Map(entries.map((entry) => [entry.date, entry])), [entries])
  const days = useMemo(() => buildDays(entries, today), [entries, today])

  useEffect(() => {
    const button = listRef.current?.querySelector<HTMLElement>(`[data-date="${selectedDate}"]`)
    button?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [selectedDate, days])

  const scrollBy = (direction: number) => {
    listRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' })
  }

  return (
    <nav aria-label="饼干日历" className="relative">
      <div className="icing relative mx-auto flex max-w-6xl items-center gap-1 rounded-[1.75rem] px-1 sm:px-2">
        <ScrollButton label="向前滑动" onClick={() => scrollBy(-1)}>
          <ChevronLeft className="size-4" />
        </ScrollButton>
        <ul
          ref={listRef}
          className="no-scrollbar flex flex-1 snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-smooth px-2 pb-3 pt-5 sm:gap-3"
        >
          {days.map((date, index) => {
            const day = parseISODate(date)
            const entry = byDate.get(date)
            const isSelected = date === selectedDate
            const showMonth = index === 0 || day.getDate() === 1
            return (
              <li key={date} className="relative shrink-0 snap-center">
                {showMonth && (
                  <span className="absolute -top-4 left-1 whitespace-nowrap font-display text-xs text-caramel">
                    {day.getMonth() + 1}月
                  </span>
                )}
                <motion.button
                  type="button"
                  data-date={date}
                  onClick={() => onSelect(date)}
                  aria-pressed={isSelected}
                  aria-label={`${day.getMonth() + 1}月${day.getDate()}日${entry ? `，${entry.place}的日记` : '，还没有日记'}`}
                  animate={{ y: isSelected ? -5 : 0, scale: isSelected ? 1.06 : 1 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 18 }}
                  className="flex w-14 flex-col items-center gap-1 rounded-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/50 sm:w-16"
                >
                  <span
                    className={cn(
                      'relative flex size-12 flex-col items-center justify-center rounded-full sm:size-14',
                      entry
                        ? 'cookie'
                        : 'border-2 border-dashed border-[#e3c59b] bg-gradient-to-b from-[#fdf3e2] to-[#f5e3c4] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),0_3px_0_#e6cba3]',
                      isSelected && 'ring-4 ring-berry/60 ring-offset-2 ring-offset-cream',
                    )}
                  >
                    {entry &&
                      CHIPS.map((chip) => (
                        <span
                          key={chip}
                          className={cn(
                            'absolute rounded-[45%] bg-choco shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]',
                            chip,
                          )}
                        />
                      ))}
                    <span
                      className={cn(
                        'relative font-display text-lg leading-none sm:text-xl',
                        entry ? 'text-choco drop-shadow-[0_1px_0_rgba(255,240,215,0.9)]' : 'text-[#c19a6b]',
                      )}
                    >
                      {day.getDate()}
                    </span>
                    <span className={cn('relative text-[10px] leading-none', entry ? 'text-choco/75' : 'text-[#c9a77d]')}>
                      周{WEEKDAYS[day.getDay()]}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'max-w-full truncate text-[11px] leading-tight',
                      entry ? 'font-semibold text-choco' : 'text-[#c9a77d]',
                      date === today && !entry && 'font-semibold text-berry',
                    )}
                  >
                    {entry ? entry.place : date === today ? '今天' : '·'}
                  </span>
                </motion.button>
              </li>
            )
          })}
        </ul>
        <ScrollButton label="向后滑动" onClick={() => scrollBy(1)}>
          <ChevronRight className="size-4" />
        </ScrollButton>
      </div>
    </nav>
  )
}

function ScrollButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="cookie cookie-press hidden size-8 shrink-0 items-center justify-center rounded-full text-choco focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/50 sm:flex"
    >
      {children}
    </button>
  )
}
