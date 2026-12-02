'use client'

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { MAP_HEIGHT, MAP_WIDTH, getEntryCoords, regionOf, type DiaryEntry } from '@/lib/diary'
import { StrawberryPin } from './strawberry-pin'
import { cn } from '@/lib/utils'

const MIN_SCALE = 1.0
const MAX_SCALE = 3.2
const SPRING = { type: 'spring', stiffness: 260, damping: 22 } as const
type Point = { x: number; y: number }
type CookieMapProps = { entries: DiaryEntry[]; activeEntry?: DiaryEntry; hopKey: string; hasSelectedCard: boolean; onSelectEntry: (id: string) => void }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

// 精准对齐 3D 甜品盘上每一块甜品的中心坐标
function toPlatterCoords(city: string, raw: { x: number; y: number }) {
  if (city.includes('佛山') || city.includes('顺德')) return { x: 245 + (raw.x - 448) * 0.4, y: 295 + (raw.y - 365) * 0.4 }
  if (city.includes('深圳')) return { x: 545 + (raw.x - 522) * 0.4, y: 365 + (raw.y - 386) * 0.4 }
  if (city.includes('东澳')) return { x: 465, y: 472 }
  if (city.includes('珠海')) return { x: 325 + (raw.x - 458) * 0.4, y: 430 + (raw.y - 412) * 0.4 }
  if (city.includes('南澳')) return { x: 665, y: 275 }
  if (city.includes('汕头')) return { x: 560 + (raw.x - 695) * 0.4, y: 215 + (raw.y - 355) * 0.4 }
  return { x: 400 + (raw.x - 468) * 0.5, y: 175 + (raw.y - 350) * 0.5 }
}

export function CookieMap({ entries, activeEntry, hopKey, hasSelectedCard, onSelectEntry }: CookieMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [hoveredCity, setHoveredCity] = useState<string | null>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const scale = useMotionValue(1.0)
  const inverseScale = useTransform(scale, (s) => 1 / s)
  const pointers = useRef(new Map<number, Point>())
  const dragOrigin = useRef<{ start: Point; ox: number; oy: number } | null>(null)

  const visitedRegions = useMemo(() => {
    const regions = new Map<string, string>()
    for (const entry of entries) regions.set(regionOf(entry.place), entry.id)
    return regions
  }, [entries])

  const positionedEntries = useMemo(() => {
    const seen = new Map<string, number>()
    return entries.map((entry) => {
      const base = toPlatterCoords(entry.isHome ? '广州' : entry.spot || entry.place, getEntryCoords(entry))
      const key = `${Math.round(base.x / 18)}-${Math.round(base.y / 18)}`
      const count = seen.get(key) ?? 0
      seen.set(key, count + 1)
      if (count === 0) return { entry, coords: base }
      const angle = (count * 2.1) % (Math.PI * 2)
      const radius = 18 + Math.floor(count / 3) * 14
      return { entry, coords: { x: base.x + Math.cos(angle) * radius, y: base.y + Math.sin(angle) * radius } }
    })
  }, [entries])

  const stageSize = () => {
    const rect = stageRef.current?.getBoundingClientRect()
    return { width: rect?.width ?? 800, height: rect?.height ?? 600, left: rect?.left ?? 0, top: rect?.top ?? 0 }
  }

  const focusPoint = (targetX: number, targetY: number, targetScale: number, animated = true) => {
    const s = clamp(targetScale, MIN_SCALE, MAX_SCALE)
    const { width, height } = stageSize()
    const nx = width / 2 - (targetX / MAP_WIDTH) * width * s
    const ny = height / 2 - (targetY / MAP_HEIGHT) * height * s
    if (animated) { animate(scale, s, SPRING); animate(x, nx, SPRING); animate(y, ny, SPRING) }
    else { scale.set(s); x.set(nx); y.set(ny) }
  }

  const targetCoords = activeEntry ? toPlatterCoords(activeEntry.isHome ? '广州' : activeEntry.spot || activeEntry.place, getEntryCoords(activeEntry)) : { x: 400, y: 310 }
  const targetZoom = activeEntry ? 1.18 : 1.0

  useEffect(() => { focusPoint(targetCoords.x, targetCoords.y, targetZoom, true) }, [activeEntry?.id, hopKey])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    x.stop(); y.stop(); pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    dragOrigin.current = { start: { x: e.clientX, y: e.clientY }, ox: x.get(), oy: y.get() }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragOrigin.current || !pointers.current.has(e.pointerId)) return
    x.set(dragOrigin.current.ox + (e.clientX - dragOrigin.current.start.x))
    y.set(dragOrigin.current.oy + (e.clientY - dragOrigin.current.start.y))
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => { pointers.current.delete(e.pointerId); if (pointers.current.size === 0) dragOrigin.current = null }

  const activeRegion = activeEntry ? regionOf(activeEntry.place) : null

  // 每一块 3D 甜品都支持鼠标/手指悬停或选中时真实向上 3D 弹跳凸起！
  const items = [
    { key: '广州', title: '🍓 广州', x: 400, y: 175, base: '#e11d48', top: 'radial-gradient(circle at 35% 30%, #ffe4e6, #fb7185 60%, #e11d48)', icon: '🍓' },
    { key: '佛山', title: '🍮 佛山顺德', x: 245, y: 295, base: '#b45309', top: 'radial-gradient(circle at 35% 30%, #fef9c3, #fbbf24 65%, #d97706)', icon: '🍮' },
    { key: '深圳', title: '🫐 深圳', x: 545, y: 365, base: '#1d4ed8', top: 'radial-gradient(circle at 35% 30%, #dbeafe, #60a5fa 65%, #2563eb)', icon: '🫐' },
    { key: '珠海', title: '🍑 珠海 · 东澳岛', x: 335, y: 435, base: '#ea580c', top: 'radial-gradient(circle at 35% 30%, #ffedd5, #fdba74 65%, #f97316)', icon: '🍑' },
    { key: '汕头', title: '🍵 汕头 · 南澳岛', x: 575, y: 215, base: '#047857', top: 'radial-gradient(circle at 35% 30%, #d1fae5, #34d399 65%, #059669)', icon: '🍵' },
  ]

  return (
    <div ref={viewportRef} className="relative h-full w-full cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing" style={{ containerType: 'size', perspective: '1000px' }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} role="application" aria-label="3D 立体甜品互动地图">
      <div className="flex h-full w-full items-center justify-center p-2 sm:p-4">
        <div ref={stageRef} className="relative" style={{ width: `min(100cqw - 1rem, (100cqh - 1rem) * 1.25)`, aspectRatio: '1.25 / 1', transform: 'rotateX(16deg)', transformStyle: 'preserve-3d' }}>
          <motion.div className="absolute inset-0" style={{ x, y, scale, originX: 0, originY: 0, transformStyle: 'preserve-3d' }}>
            {/* 3D 立体法式白瓷金边托盘 */}
            <div className="absolute inset-[6%] rounded-[50%] border-[6px] border-[#fffdf9] bg-gradient-to-b from-[#fffaf0] to-[#f3e2c4] shadow-[0_24px_40px_rgba(110,60,20,0.28),inset_0_4px_12px_rgba(255,255,255,0.9)]">
              <div className="absolute inset-3 rounded-[50%] border-2 border-dashed border-[#d9b37c]/70" />
            </div>

            {/* 5 座真·3D 立体悬浮凸起甜品岛 */}
            {items.map((item) => {
              const entryId = visitedRegions.get(item.key)
              const isRaised = hoveredCity === item.key || activeRegion === item.key
              return (
                <motion.div
                  key={item.key}
                  onMouseEnter={() => setHoveredCity(item.key)}
                  onMouseLeave={() => setHoveredCity(null)}
                  onClick={entryId ? () => onSelectEntry(entryId) : undefined}
                  onPointerDown={(e) => e.stopPropagation()}
                  animate={isRaised ? { y: -22, scale: 1.12 } : { y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                  style={{ left: `${(item.x / MAP_WIDTH) * 100}%`, top: `${(item.y / MAP_HEIGHT) * 100}%` }}
                  className={cn('group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center', entryId ? 'cursor-pointer' : 'cursor-pointer')}
                >
                  {/* 3D 立体甜品本体（厚实底座 + 糖霜顶面高光 + 悬浮深投影） */}
                  <div
                    style={{ background: item.top, boxShadow: isRaised ? `0 10px 0 ${item.base}, 0 28px 26px rgba(90,45,15,0.42), inset 0 4px 8px rgba(255,255,255,0.85)` : `0 8px 0 ${item.base}, 0 14px 14px rgba(90,45,15,0.28), inset 0 4px 8px rgba(255,255,255,0.8)` }}
                    className="relative flex h-16 w-24 items-center justify-center rounded-[50%] border-2 border-white/90 text-3xl transition-shadow sm:h-20 sm:w-28 sm:text-4xl"
                  >
                    <span className="drop-shadow-[0_3px_3px_rgba(0,0,0,0.2)]">{item.icon}</span>
                  </div>
                  {/* 100% 精准居中对齐的中文糖霜铭牌 */}
                  <span className={cn('mt-3 whitespace-nowrap rounded-full px-3 py-0.5 font-display text-xs shadow-md transition-colors', isRaised ? 'strawberry-icing text-white' : 'icing text-choco')}>
                    {item.title}
                  </span>
                </motion.div>
              )
            })}

            {positionedEntries.map(({ entry, coords }) => {
              const isActive = hasSelectedCard && entry.id === activeEntry?.id
              const label = entry.isHome ? `🏠 ${entry.spot || '温暖小家'}` : entry.spot || entry.place
              return (
                <motion.div key={entry.id} className={cn('absolute h-0 w-0', isActive ? 'z-30' : 'z-20')} style={{ left: `${(coords.x / MAP_WIDTH) * 100}%`, top: `${(coords.y / MAP_HEIGHT) * 100}%`, scale: inverseScale, originX: 0, originY: 0 }}>
                  <button type="button" onClick={() => onSelectEntry(entry.id)} onPointerDown={(e) => e.stopPropagation()} className="group absolute left-0 top-0 flex -translate-x-1/2 translate-y-2 flex-col items-center gap-0.5">
                    <span className={cn('block size-3 rounded-full border-2 border-white bg-choco shadow transition-transform group-hover:scale-125', isActive && 'scale-125 bg-berry')} />
                    <span className={cn('max-w-[115px] truncate whitespace-nowrap rounded-full px-2.5 py-0.5 font-display text-xs text-choco shadow-sm', isActive ? 'strawberry-icing text-white' : 'icing')}>{label}</span>
                  </button>
                </motion.div>
              )
            })}
            {activeEntry && <StrawberryPin place={{ name: activeEntry.spot || activeEntry.place, x: targetCoords.x, y: targetCoords.y }} city={activeEntry.place} isHome={activeEntry.isHome} hopKey={hopKey} inverseScale={inverseScale} />}
          </motion.div>
        </div>
      </div>
      <div className="absolute bottom-3 left-3 flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() * 1.3)} aria-label="放大" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><Plus className="size-4" /></button>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() / 1.3)} aria-label="缩小" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><Minus className="size-4" /></button>
        <button type="button" onClick={() => focusPoint(400, 310, 1.0)} aria-label="重置" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><LocateFixed className="size-4" /></button>
      </div>
    </div>
  )
}
