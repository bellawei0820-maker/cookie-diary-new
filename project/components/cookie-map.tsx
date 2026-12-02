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

// 按百分比坐标精准对齐你上传的 dessert-map.png 实图位置（x%, y%）
function getPctCoords(city: string, raw: { x: number; y: number }) {
  if (city.includes('佛山') || city.includes('顺德')) return { px: 28 + (raw.x - 448) * 0.05, py: 44 + (raw.y - 365) * 0.05 }
  if (city.includes('深圳')) return { px: 68 + (raw.x - 522) * 0.05, py: 66 + (raw.y - 386) * 0.05 }
  if (city.includes('东澳')) return { px: 54, py: 82 }
  if (city.includes('珠海')) return { px: 40 + (raw.x - 458) * 0.05, py: 70 + (raw.y - 412) * 0.05 }
  if (city.includes('南澳')) return { px: 88, py: 52 }
  if (city.includes('汕头')) return { px: 76 + (raw.x - 695) * 0.05, py: 36 + (raw.y - 355) * 0.05 }
  return { px: 48 + (raw.x - 468) * 0.06, py: 24 + (raw.y - 350) * 0.06 }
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
      const base = getPctCoords(entry.isHome ? '广州' : entry.spot || entry.place, getEntryCoords(entry))
      const key = `${Math.round(base.px / 3)}-${Math.round(base.py / 3)}`
      const count = seen.get(key) ?? 0
      seen.set(key, count + 1)
      if (count === 0) return { entry, coords: base }
      const angle = (count * 2.1) % (Math.PI * 2)
      const radius = 3 + Math.floor(count / 3) * 2
      return { entry, coords: { px: base.px + Math.cos(angle) * radius, py: base.py + Math.sin(angle) * radius } }
    })
  }, [entries])

  const stageSize = () => {
    const rect = stageRef.current?.getBoundingClientRect()
    return { width: rect?.width ?? 800, height: rect?.height ?? 600, left: rect?.left ?? 0, top: rect?.top ?? 0 }
  }

  const focusPoint = (px: number, py: number, targetScale: number, animated = true) => {
    const s = clamp(targetScale, MIN_SCALE, MAX_SCALE)
    const { width, height } = stageSize()
    const nx = width / 2 - (px / 100) * width * s
    const ny = height / 2 - (py / 100) * height * s
    if (animated) { animate(scale, s, SPRING); animate(x, nx, SPRING); animate(y, ny, SPRING) }
    else { scale.set(s); x.set(nx); y.set(ny) }
  }

  const targetPct = activeEntry ? getPctCoords(activeEntry.isHome ? '广州' : activeEntry.spot || activeEntry.place, getEntryCoords(activeEntry)) : { px: 50, py: 50 }
  const targetZoom = activeEntry ? 1.18 : 1.0

  useEffect(() => { focusPoint(targetPct.px, targetPct.py, targetZoom, true) }, [activeEntry?.id, hopKey])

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

  // 每一款手绘甜品的精确裁剪中心(cx, cy, r)与正下方铭牌坐标(bx, by)
  const desserts = [
    { key: '广州', title: '🍓 广州', cx: 48, cy: 23, r: 16, bx: 48, by: 39 },
    { key: '佛山', title: '🍮 佛山顺德', cx: 28, cy: 44, r: 15, bx: 28, by: 60 },
    { key: '深圳', title: '🫐 深圳', cx: 68, cy: 65, r: 16, bx: 68, by: 82 },
    { key: '珠海', title: '🍑 珠海 · 东澳岛', cx: 42, cy: 73, r: 17, bx: 43, by: 91 },
    { key: '汕头', title: '🍵 汕头 · 南澳岛', cx: 77, cy: 38, r: 17, bx: 77, by: 56 },
  ]

  return (
    <div ref={viewportRef} className="relative h-full w-full cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing" style={{ containerType: 'size', perspective: '1000px' }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} role="application" aria-label="手绘3D甜品地图">
      <div className="flex h-full w-full items-center justify-center p-2 sm:p-4">
        <div ref={stageRef} className="relative overflow-hidden rounded-[2rem] border-4 border-[#fffaf0] shadow-[0_18px_36px_rgba(110,60,20,0.24)]" style={{ width: `min(100cqw - 1rem, (100cqh - 1rem) * 1.12)`, aspectRatio: '1.12 / 1', transform: 'rotateX(10deg)', transformStyle: 'preserve-3d' }}>
          <motion.div className="absolute inset-0" style={{ x, y, scale, originX: 0, originY: 0, transformStyle: 'preserve-3d' }}>
            {/* 底层：完整的宫崎骏手绘瓷盘原画 */}
            <img src="/dessert-map.png" alt="五城手绘甜品地图" draggable={false} className="pointer-events-none size-full object-cover" />

            {/* 5 个独立手绘甜品 3D 凸起层：悬停或餐叉飞过去时，手绘甜品本体直接从画里 3D 浮起！ */}
            {desserts.map((d) => {
              const entryId = visitedRegions.get(d.key)
              const isRaised = hoveredCity === d.key || activeRegion === d.key
              return (
                <div key={d.key}>
                  <motion.div
                    onMouseEnter={() => setHoveredCity(d.key)}
                    onMouseLeave={() => setHoveredCity(null)}
                    onClick={entryId ? () => onSelectEntry(entryId) : undefined}
                    onPointerDown={(e) => e.stopPropagation()}
                    animate={isRaised ? { y: -14, scale: 1.08 } : { y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                    style={{
                      clipPath: `circle(${d.r}% at ${d.cx}% ${d.cy}%)`,
                      transformOrigin: `${d.cx}% ${d.cy}%`,
                      filter: isRaised ? 'drop-shadow(0 16px 14px rgba(80,35,10,0.48)) brightness(1.04)' : 'none',
                    }}
                    className={cn('absolute inset-0 z-10', entryId ? 'cursor-pointer' : 'cursor-pointer')}
                  >
                    <img src="/dessert-map.png" alt={d.title} draggable={false} className="pointer-events-none size-full object-cover" />
                  </motion.div>

                  {/* 100% 精准对齐各自甜品正下方的糖霜铭牌 */}
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredCity(d.key)}
                    onMouseLeave={() => setHoveredCity(null)}
                    onClick={entryId ? () => onSelectEntry(entryId) : undefined}
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{ left: `${d.bx}%`, top: `${d.by}%` }}
                    className={cn('absolute z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 font-display text-xs shadow-md transition-all', isRaised ? 'strawberry-icing scale-105 text-white' : 'icing text-choco opacity-95')}
                  >
                    {d.title}
                  </button>
                </div>
              )
            })}

            {positionedEntries.map(({ entry, coords }) => {
              const isActive = hasSelectedCard && entry.id === activeEntry?.id
              const label = entry.isHome ? `🏠 ${entry.spot || '温暖小家'}` : entry.spot || entry.place
              return (
                <motion.div key={entry.id} className={cn('absolute h-0 w-0', isActive ? 'z-30' : 'z-20')} style={{ left: `${coords.px}%`, top: `${coords.py}%`, scale: inverseScale, originX: 0, originY: 0 }}>
                  <button type="button" onClick={() => onSelectEntry(entry.id)} onPointerDown={(e) => e.stopPropagation()} className="group absolute left-0 top-0 flex -translate-x-1/2 translate-y-2 flex-col items-center gap-0.5">
                    <span className={cn('block size-3 rounded-full border-2 border-white bg-choco shadow transition-transform group-hover:scale-125', isActive && 'scale-125 bg-berry')} />
                    <span className={cn('max-w-[115px] truncate whitespace-nowrap rounded-full px-2.5 py-0.5 font-display text-xs text-choco shadow-sm', isActive ? 'strawberry-icing text-white' : 'icing')}>{label}</span>
                  </button>
                </motion.div>
              )
            })}
            {activeEntry && <StrawberryPin place={{ name: activeEntry.spot || activeEntry.place, x: (targetPct.px / 100) * MAP_WIDTH, y: (targetPct.py / 100) * MAP_HEIGHT }} city={activeEntry.place} isHome={activeEntry.isHome} hopKey={hopKey} inverseScale={inverseScale} />}
          </motion.div>
        </div>
      </div>
      <div className="absolute bottom-3 left-3 flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => focusPoint(targetPct.px, targetPct.py, scale.get() * 1.3)} aria-label="放大" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><Plus className="size-4" /></button>
        <button type="button" onClick={() => focusPoint(targetPct.px, targetPct.py, scale.get() / 1.3)} aria-label="缩小" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><Minus className="size-4" /></button>
        <button type="button" onClick={() => focusPoint(50, 50, 1.0)} aria-label="重置" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><LocateFixed className="size-4" /></button>
      </div>
    </div>
  )
}
