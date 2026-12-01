'use client'

import { useMemo } from 'react'
import { CalendarHeart } from 'lucide-react'
import { parseISODate, type DiaryEntry } from '@/lib/diary'
import { cn } from '@/lib/utils'

type CalendarStripProps = {
  entries: DiaryEntry[]
  selectedDate: string
  today: string
  onSelect: (date: string) => void
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export function CalendarStrip({ entries, selectedDate, onSelect }: CalendarStripProps) {
  const recordedDays = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>()
    for (const entry of entries) {
      const list = map.get(entry.date) ?? []
      list.push(entry)
      map.set(entry.date, list)
    }
    return [...map.entries()].sort((a, b) => a.at(0)!.localeCompare(b.at(0)!))
  }, [entries])

  return (
    <section aria-label="约会足迹日期轴" className="icing flex items-center gap-3 rounded-[1.75rem] px-4 py-2.5">
      <div className="hidden shrink-0 items-center gap-1.5 text-sm text-caramel sm:flex">
        <CalendarHeart className="size-4 text-berry" aria-hidden="true" />
        <span className="font-display">约会日历 ({recordedDays.length}天)</span>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto py-1">
        {recordedDays.length === 0 ? (
          <p className="text-xs text-muted-foreground">还没有记录哦，点击右上角「烤一块新日记」开始吧！</p>
        ) : (
          recordedDays.map(([date, dayEntries]) => {
            const d = parseISODate(date)
            const dayNum = d.getDate()
            const monthLabel = `${d.getMonth() + 1}月`
            const weekday = WEEKDAYS.at(d.getDay()) ?? ''
            const isSelected = date === selectedDate
            const label = dayEntries.map((e) => e.spot || e.place).join(' · ')

            return (
              <button
                key={date}
                type="button"
                onClick={() => onSelect(date)}
                className="group flex shrink-0 flex-col items-center gap-1 focus-visible:outline-none"
              >
                <span className="text-[10px] font-medium text-caramel/80">{monthLabel}</span>
                <span
                  className={cn(
                    'cookie cookie-press relative flex size-12 flex-col items-center justify-center rounded-full text-choco transition-transform',
                    isSelected && 'ring-4 ring-berry scale-105',
                  )}
                >
                  <span className="absolute left-2.5 top-2.5 size-1 rounded-full bg-choco/60" />
                  <span className="absolute right-2.5 top-3.5 size-1.5 rounded-full bg-choco/60" />
                  <span className="absolute bottom-2.5 left-3.5 size-1 rounded-full bg-choco/60" />
                  <span className="font-display text-base leading-none">{dayNum}</span>
                  <span className="mt-0.5 text-[9px] text-caramel">{weekday}</span>
                </span>
                <span
                  className={cn(
                    'max-w-[76px] truncate rounded-full px-2 py-0.5 text-[11px] font-medium',
                    isSelected ? 'strawberry-icing text-white' : 'text-choco',
                  )}
                >
                  {label}
                </span>
              </button>
            )
          })
        )}
      </div>
    </section>
  )
}
