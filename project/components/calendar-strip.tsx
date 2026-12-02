'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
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

  // 生成标准 7 列月历网格（包含月初空白占位）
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
    <aside
      aria-label="迷你约会月历"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return
        const diff = e.changedTouches[0].clientX - touchStartX.current
        if (Math.abs(diff) > 36) shiftMonth(diff < 0 ? 1 : -1)
        touchStartX.current = null
      }}
      className="icing w-[228px] select-none rounded-[1.5rem] p-3 shadow-[0_8px_24px_rgba(110,60,20,0.16)] backdrop-blur-sm sm:w-[248px]"
    >
      {/* 顶部月份切换栏 */}
      <div className="mb-2 flex items-center justify-between border-b border-dashed border-[#e5c69b] pb-1.5">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="上个月"
          className="cookie cookie-press flex size-6 items-center justify-center rounded-full text-choco"
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <div className="text-center">
          <span className="font-display text-xs text-choco sm:text-sm">
            {yearStr}年{Number(monthStr)}月
          </span>
          <span className="ml-1.5 rounded-full bg-[#fdf3e2] px-1.5 py-0.5 text-[10px] text-caramel">
            {entries.length}天
          </span>
        </div>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="下个月"
          className="cookie cookie-press flex size-6 items-center justify-center rounded-full text-choco"
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>

      {/* 星期表头 */}
      <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-medium text-caramel">
        {WEEK_HEADERS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      {/* 标准 7 列紧凑日期网格（有记录自动变为深焦糖曲奇色） */}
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
              onClick={() => onSelect(cell.iso)}
              title={hasRecord ? `${cell.iso} · 有约会记录` : cell.iso}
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
              {isToday && !isSelected && (
                <span className="absolute -bottom-0.5 size-1 rounded-full bg-berry" />
              )}
            </button>
          )
        })}
      </div>
    </aside>
  )
}
