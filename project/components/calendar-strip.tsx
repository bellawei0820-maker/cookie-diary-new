'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarHeart, ChevronLeft, ChevronRight } from 'lucide-react'
import { parseISODate, toISODate, type DiaryEntry } from '@/lib/diary'
import { cn } from '@/lib/utils'

type CalendarStripProps = {
  entries: DiaryEntry[]
  selectedDate: string
  today: string
  onSelect: (date: string) => void
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export function CalendarStrip({ entries, selectedDate, today, onSelect }: CalendarStripProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef(new Map<string, HTMLButtonElement>())

  // 当前展示的月份（默认跟随当前选中的日期所在月份）
  const [viewMonth, setViewMonth] = useState(() => selectedDate.slice(0, 7))

  useEffect(() => {
    if (selectedDate && !selectedDate.startsWith(viewMonth)) {
      setViewMonth(selectedDate.slice(0, 7))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate])

  // 统计每天的约会记录
  const entriesByDate = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>()
    for (const entry of entries) {
      const list = map.get(entry.date) ?? []
      list.push(entry)
      map.set(entry.date, list)
    }
    return map
  }, [entries])

  // 生成当前月份完整每一天（1 号 ~ 月底）
  const monthDays = useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number)
    const daysCount = new Date(y, m, 0).getDate()
    return Array.from({ length: daysCount }, (_, i) => {
      const d = new Date(y, m - 1, i + 1)
      return {
        iso: toISODate(d),
        dayNum: i + 1,
        weekday: WEEKDAYS[d.getDay()],
      }
    })
  }, [viewMonth])

  // 自动将选中的日期丝滑滑动到视野中央
  useEffect(() => {
    const target = itemRefs.current.get(selectedDate)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }
  }, [selectedDate, viewMonth])

  const shiftMonth = (delta: number) => {
    const [y, m] = viewMonth.split('-').map(Number)
    const next = new Date(y, m - 1 + delta, 1)
    setViewMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`)
  }

  const [yearStr, monthStr] = viewMonth.split('-')

  return (
    <section aria-label="完整约会月历" className="icing flex items-center gap-2 rounded-[2rem] px-3 py-2.5 sm:px-4">
      {/* 左侧月份切换与标题 */}
      <div className="flex shrink-0 items-center gap-1 border-r-2 border-dashed border-[#ecd2ad] pr-2.5">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="上个月"
          className="cookie cookie-press flex size-7 items-center justify-center rounded-full text-choco"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="flex flex-col items-center px-1 text-center">
          <span className="flex items-center gap-1 font-display text-xs text-berry sm:text-sm">
            <CalendarHeart className="size-3.5 shrink-0" />
            <span>
              {yearStr}.{Number(monthStr)}月
            </span>
          </span>
          <span className="text-[10px] text-caramel">共 {entries.length} 天记录</span>
        </div>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="下个月"
          className="cookie cookie-press flex size-7 items-center justify-center rounded-full text-choco"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {/* 完整月历横向可滑动轨道 */}
      <div
        ref={scrollRef}
        className="flex min-w-0 flex-1 touch-pan-x items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {monthDays.map(({ iso, dayNum, weekday }) => {
          const dayEntries = entriesByDate.get(iso) ?? []
          const hasRecord = dayEntries.length > 0
          const isSelected = iso === selectedDate
          const isToday = iso === today
          const firstEntry = dayEntries[0]
          const tagText = firstEntry ? (firstEntry.isHome ? '🏠 在家' : firstEntry.spot || firstEntry.place) : weekday

          return (
            <button
              key={iso}
              ref={(el) => {
                if (el) itemRefs.current.set(iso, el)
                else itemRefs.current.delete(iso)
              }}
              type="button"
              onClick={() => onSelect(iso)}
              className={cn(
                'group flex shrink-0 flex-col items-center gap-1 rounded-2xl px-1.5 py-1 transition-transform',
                isSelected ? 'scale-105' : 'hover:scale-105',
              )}
            >
              {/* 圆饼干日期按钮：有记录为深色曲奇，无记录为浅奶油色 */}
              <span
                className={cn(
                  'relative flex size-10 items-center justify-center rounded-full font-display text-sm transition-all',
                  isSelected
                    ? 'strawberry-icing text-white ring-2 ring-berry/40'
                    : hasRecord
                      ? 'bg-gradient-to-b from-[#b8763c] to-[#7c4318] text-white shadow-[0_3px_0_#592d0e,0_4px_8px_rgba(90,45,15,0.25)]'
                      : 'border border-[#e6cba5] bg-[#fdf3e2] text-choco/75 hover:bg-[#fae8cb]',
                )}
              >
                {dayNum}
                {isToday && !isSelected && (
                  <span className="absolute -top-0.5 right-0 size-2 rounded-full border border-white bg-berry" title="今天" />
                )}
              </span>

              {/* 下方标签：有记录显示地点，无记录显示星期几 */}
              <span
                className={cn(
                  'max-w-[54px] truncate rounded-full px-1.5 py-0.5 text-[10px] leading-none',
                  isSelected
                    ? 'strawberry-icing font-display text-white'
                    : hasRecord
                      ? 'bg-[#7c4318] font-display text-white'
                      : 'text-muted-foreground',
                )}
              >
                {tagText}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
