'use client'

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { MAP_HEIGHT, MAP_WIDTH, getEntryCoords, regionOf, type DiaryEntry } from '@/lib/diary'
import { StrawberryPin } from './strawberry-pin'
import { cn } from '@/lib/utils'

const MIN_SCALE = 1.0
const MAX_SCALE = 3.5
const SPRING = { type: 'spring', stiffness: 220, damping: 28 } as const
type Point = { x: number; y: number }
type CookieMapProps = { entries: DiaryEntry[]; activeEntry?: DiaryEntry; hopKey: string; hasSelectedCard: boolean; onSelectEntry: (id: string) => void }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

// 将五座城市与两座海岛精准对齐手绘插画上对应的甜品位置
function toPlatterCoords(city: string, raw: { x: number; y: number }) {
  if (city.includes('佛山') || city.includes('顺德')) return { x: 255 + (raw.x - 448) * 0.6, y: 310 + (raw.y - 365) * 0.6 }
  if (city.includes('深圳')) return { x: 545 + (raw.x - 522) * 0.6, y: 325 + (raw.y - 386) * 0.6 }
  if (city.includes('东澳')) return { x: 465, y: 465 }
  if (city.includes('珠海')) return { x: 345 + (raw.x - 458) * 0.6, y: 445 + (raw.y - 412) * 0.6 }
  if (city.includes('南澳')) return { x: 645, y: 245 }
  if (city.includes('汕头')) return { x: 545 + (raw.x - 695) * 0.6, y: 195 + (raw.y - 355) * 0.6 }
  // 广州（正上方草莓泡芙塔）
  return { x: 400 + (raw.x - 468) * 0.7, y: 185 + (raw.y - 350) * 0.7 }
}

export function CookieMap({ entries, activeEntry, hopKey, hasSelectedCard, onSelectEntry }: CookieMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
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
  const targetZoom = activeEntry ? 1.25 : 1.0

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

  const cityBadges = [
    { key: '广州', label: '🍓 广州', x: 400, y: 225 },
    { key: '佛山', label: '🍮 佛山顺德', x: 255, y: 355 },
    { key: '深圳', label: '🫐 深圳', x: 545, y: 370 },
    { key: '珠海', label: '🍑 珠海 · 东澳岛', x: 375, y: 495 },
    { key: '汕头', label: '🍵 汕头 · 南澳岛', x: 575, y: 245 },
  ]

  return (
    <div ref={viewportRef} className="relative h-full w-full cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing" style={{ containerType: 'size' }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} role="application" aria-label="手绘甜品下午茶地图">
      <div className="flex h-full w-full items-center justify-center p-2 sm:p-4">
        <div ref={stageRef} className="relative overflow-hidden rounded-[2rem] border-4 border-[#fffaf0] shadow-[0_12px_32px_rgba(120,65,25,0.18)]" style={{ width: `min(100cqw - 1rem, (100cqh - 1rem) * 1.333)`, aspectRatio: '4 / 3' }}>
          <motion.div className="absolute inset-0" style={{ x, y, scale, originX: 0, originY: 0 }}>
            {/* 加载你上传的真实手绘甜品插画 */}
            <img src="/dessert-map.png" alt="五城手绘甜品地图" draggable={false} className="pointer-events-none size-full object-cover" />

            {/* 精致的糖霜城市铭牌 */}
            {cityBadges.map((b) => {
              const entryId = visitedRegions.get(b.key)
              return (
                <button key={b.key} type="button" onClick={entryId ? () => onSelectEntry(entryId) : undefined} onPointerDown={(e) => e.stopPropagation()} style={{ left: `${(b.x / MAP_WIDTH) * 100}%`, top: `${(b.y / MAP_HEIGHT) * 100}%` }} className={cn('icing absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 font-display text-xs text-choco shadow-sm transition hover:scale-105', entryId ? 'cursor-pointer ring-2 ring-berry/40' : 'cursor-default opacity-85')}>
                  {b.label}
                </button>
              )
            })}

            {positionedEntries.map(({ entry, coords }) => {
              const isActive = hasSelectedCard && entry.id === activeEntry?.id
              const label = entry.isHome ? `🏠 ${entry.spot || '温暖小家'}` : entry.spot || entry.place
              return (
                <motion.div key={entry.id} className={cn('absolute h-0 w-0', isActive ? 'z-20' : 'z-10')} style={{ left: `${(coords.x / MAP_WIDTH) * 100}%`, top: `${(coords.y / MAP_HEIGHT) * 100}%`, scale: inverseScale, originX: 0, originY: 0 }}>
                  <button type="button" onClick={() => onSelectEntry(entry.id)} onPointerDown={(e) => e.stopPropagation()} className="group absolute left-0 top-0 flex -translate-x-1/2 translate-y-1.5 flex-col items-center gap-0.5">
                    <span className={cn('block size-3.5 rounded-full border-2 border-white bg-choco shadow transition-transform group-hover:scale-125', isActive && 'scale-125 bg-berry')} />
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
