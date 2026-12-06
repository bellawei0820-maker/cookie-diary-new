'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarHeart, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { toISODate, type DiaryEntry } from '@/lib/diary'
import { cn } from '@/lib/utils'

type CalendarStripProps = {
  entries: DiaryEntry[]
  selectedDate: string
  today: string
  onSelect: (date: string) => void
}

const WEEK_HEADERS = ['日', '一', '二', '三', '四', '五', '六']

export function CalendarStrip({ entries, selectedDate, today, onSelect }: CalendarStripProps) {
  const [viewMonth, setViewMonth] = useState(() => selectedDate.slice(0, 7))
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    if (selectedDate && !selectedDate.startsWith(viewMonth)) {
      setViewMonth(selectedDate.slice(0, 7))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate])

  const entriesByDate = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>()
    for (const entry of entries) {
      const list = map.get(entry.date) ?? []
      list.push(entry)
      map.set(entry.date, list)
    }
    return map
  }, [entries])

  const activeDaysInMonth = useMemo(() => {
    const days = new Set<number>()
    for (const entry of entries) {
      if (entry.date.startsWith(viewMonth)) {
        days.add(Number(entry.date.slice(8, 10)))
      }
    }
    return Array.from(days).sort((a, b) => a - b)
  }, [entries, viewMonth])

  const calendarCells = useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number)
    const firstDay = new Date(y, m - 1, 1).getDay()
    const daysCount = new Date(y, m, 0).getDate()
    const cells: Array<{ iso: string; day: number } | null> = Array.from({ length: firstDay }, () => null)
    for (let d = 1; d <= daysCount; d++) {
      cells.push({ iso: toISODate(new Date(y, m - 1, d)), day: d })
    }
    return cells
  }, [viewMonth])

  const shiftMonth = (delta: number) => {
    const [y, m] = viewMonth.split('-').map(Number)
    const next = new Date(y, m - 1 + delta, 1)
    setViewMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`)
  }

  const [yearStr, monthStr] = viewMonth.split('-')

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return
        const diff = e.changedTouches[0].clientX - touchStartX.current
        if (Math.abs(diff) > 36) shiftMonth(diff < 0 ? 1 : -1)
        touchStartX.current = null
      }}
      className="flex flex-col items-start gap-1.5 select-none"
    >
      {/* 主胶囊框（手机端像图二一样小巧紧凑待在左上角） */}
      <aside
        aria-label="迷你约会月历"
        className="icing w-fit rounded-[1.4rem] px-3 py-2 shadow-[0_6px_18px_rgba(110,60,20,0.15)] backdrop-blur-sm sm:w-[248px] sm:p-3"
      >
        <button
          type="button"
          onClick={() => setMobileExpanded((v) => !v)}
          className="flex items-center gap-1.5 text-left sm:hidden"
        >
          <CalendarHeart className="size-3.5 text-berry" />
          <span className="font-display text-xs text-choco">
            {yearStr}.{Number(monthStr)}月
          </span>
          <span className="rounded-full bg-[#fdf3e2] px-1.5 py-0.5 text-[10px] text-berry">
            {activeDaysInMonth.length}天
          </span>
          {mobileExpanded ? <ChevronUp className="size-3.5 text-caramel" /> : <ChevronDown className="size-3.5 text-caramel" />}
        </button>

        <div className={cn('mt-2 w-[216px] sm:mt-0 sm:block sm:w-auto', mobileExpanded ? 'block' : 'hidden')}>
          <div className="mb-2 flex items-center justify-between border-b border-dashed border-[#e5c69b] pb-1.5">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="上个月" className="cookie cookie-press flex size-6 items-center justify-center rounded-full text-choco">
              <ChevronLeft className="size-3.5" />
            </button>
            <div className="text-center">
              <span className="font-display text-xs text-choco sm:text-sm">
                {yearStr}年{Number(monthStr)}月
              </span>
              <span className="ml-1.5 rounded-full bg-[#fdf3e2] px-1.5 py-0.5 text-[10px] text-caramel">
                {activeDaysInMonth.length}天
              </span>
            </div>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="下个月" className="cookie cookie-press flex size-6 items-center justify-center rounded-full text-choco">
              <ChevronRight className="size-3.5" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-medium text-caramel">
            {WEEK_HEADERS.map((w) => (<span key={w}>{w}</span>))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {calendarCells.map((cell, idx) => {
              if (!cell) return <span key={`empty-${idx}`} className="size-6 sm:size-7" />
              const hasRecord = (entriesByDate.get(cell.iso)?.length ?? 0) > 0
              const isSelected = cell.iso === selectedDate
              const isToday = cell.iso === today

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onSelect(cell.iso)
                    setMobileExpanded(false)
                  }}
                  title={hasRecord ? `${cell.iso} · 有记录` : cell.iso}
                  className={cn(
                    'relative mx-auto flex size-6 items-center justify-center rounded-full text-[11px] transition-transform hover:scale-110 sm:size-7',
                    isSelected
                      ? 'strawberry-icing font-display text-white shadow-sm'
                      : hasRecord
                        ? 'bg-gradient-to-b from-[#b8763c] to-[#7c4318] font-display text-white shadow-[0_2px_0_#592d0e]'
                        : 'text-choco/80 hover:bg-[#fae8cb]',
                  )}
                >
                  {cell.day}
                  {isToday && !isSelected && <span className="absolute -bottom-0.5 size-1 rounded-full bg-berry" />}
                </button>
              )
            })}
          </div>
        </div>
      </aside>

      {/* 手机端折叠时：在左上角竖着排一列小焦糖日期豆豆，不挡中间地图 */}
      {!mobileExpanded && activeDaysInMonth.length > 0 && (
        <div className="flex flex-col gap-1.5 pl-1 sm:hidden">
          {activeDaysInMonth.map((d) => {
            const iso = `${viewMonth}-${String(d).padStart(2, '0')}`
            const isSel = iso === selectedDate
            return (
              <button
                key={d}
                type="button"
                onClick={() => onSelect(iso)}
                className={cn(
                  'flex size-7 items-center justify-center rounded-full border border-white/80 font-display text-[11px] shadow-md transition-transform active:scale-95',
                  isSel
                    ? 'strawberry-icing text-white scale-105'
                    : 'bg-gradient-to-b from-[#b8763c] to-[#7c4318] text-white/95',
                )}
              >
                {d}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
