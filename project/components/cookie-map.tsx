'use client'

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { MAP_HEIGHT, MAP_WIDTH, getEntryCoords, regionOf, type DiaryEntry } from '@/lib/diary'
import { StrawberryPin } from './strawberry-pin'
import { cn } from '@/lib/utils'

const MIN_SCALE = 1.8
const MAX_SCALE = 5.5
const SPRING = { type: 'spring', stiffness: 220, damping: 28 } as const

type Point = { x: number; y: number }
type CookieMapProps = {
  entries: DiaryEntry[]
  activeEntry?: DiaryEntry
  hopKey: string
  hasSelectedCard: boolean
  onSelectEntry: (id: string) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function toPlatterCoords(city: string, raw: { x: number; y: number }) {
  if (city.includes('佛山') || city.includes('顺德')) {
    return { x: 432 + (raw.x - 448) * 0.35, y: 378 + (raw.y - 365) * 0.35 }
  }
  if (city.includes('深圳')) {
    return { x: 525 + (raw.x - 522) * 0.35, y: 392 + (raw.y - 386) * 0.35 }
  }
  if (city.includes('东澳')) {
    return { x: 498, y: 444 }
  }
  if (city.includes('珠海')) {
    return { x: 462 + (raw.x - 458) * 0.35, y: 426 + (raw.y - 412) * 0.35 }
  }
  if (city.includes('南澳')) {
    return { x: 584, y: 372 }
  }
  if (city.includes('汕头')) {
    return { x: 554 + (raw.x - 695) * 0.35, y: 352 + (raw.y - 355) * 0.35 }
  }
  return { x: 482 + (raw.x - 468) * 0.4, y: 340 + (raw.y - 350) * 0.4 }
}

export function CookieMap({ entries, activeEntry, hopKey, hasSelectedCard, onSelectEntry }: CookieMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const scale = useMotionValue(2.55)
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
      const key = `${Math.round(base.x / 6)}-${Math.round(base.y / 6)}`
      const count = seen.get(key) ?? 0
      seen.set(key, count + 1)
      if (count === 0) return { entry, coords: base }
      const angle = (count * 2.1) % (Math.PI * 2)
      const radius = 6 + Math.floor(count / 3) * 4
      return { entry, coords: { x: base.x + Math.cos(angle) * radius, y: base.y + Math.sin(angle) * radius } }
    })
  }, [entries])

  const stageSize = () => {
    const rect = stageRef.current?.getBoundingClientRect()
    return { width: rect?.width ?? 800, height: rect?.height ?? 500, left: rect?.left ?? 0, top: rect?.top ?? 0 }
  }

  const focusPoint = (targetX: number, targetY: number, targetScale: number, animated = true) => {
    const s = clamp(targetScale, MIN_SCALE, MAX_SCALE)
    const { width, height } = stageSize()
    const nx = width / 2 - (targetX / MAP_WIDTH) * width * s
    const ny = height / 2 - (targetY / MAP_HEIGHT) * height * s
    if (animated) {
      animate(scale, s, SPRING)
      animate(x, nx, SPRING)
      animate(y, ny, SPRING)
    } else {
      scale.set(s)
      x.set(nx)
      y.set(ny)
    }
  }

  const targetCoords = activeEntry
    ? toPlatterCoords(activeEntry.isHome ? '广州' : activeEntry.spot || activeEntry.place, getEntryCoords(activeEntry))
    : { x: 495, y: 382 }
  const targetZoom = activeEntry ? 2.85 : 2.55

  useEffect(() => {
    focusPoint(targetCoords.x, targetCoords.y, targetZoom, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEntry?.id, hopKey])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const factor = Math.exp(-e.deltaY * 0.002)
      const s = scale.get()
      const next = clamp(s * factor, MIN_SCALE, MAX_SCALE)
      const { left, top } = stageSize()
      const px = e.clientX - left
      const py = e.clientY - top
      const ratio = next / s
      scale.set(next)
      x.set(px - (px - x.get()) * ratio)
      y.set(py - (py - y.get()) * ratio)
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    x.stop()
    y.stop()
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    dragOrigin.current = { start: { x: e.clientX, y: e.clientY }, ox: x.get(), oy: y.get() }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragOrigin.current || !pointers.current.has(e.pointerId)) return
    x.set(dragOrigin.current.ox + (e.clientX - dragOrigin.current.start.x))
    y.set(dragOrigin.current.oy + (e.clientY - dragOrigin.current.start.y))
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 0) dragOrigin.current = null
  }

  const activeRegion = activeEntry ? regionOf(activeEntry.place) : null

  return (
    <div
      ref={viewportRef}
      className="relative h-full w-full cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
      style={{ containerType: 'size' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      role="application"
      aria-label="精致法式甜品拼盘地图"
    >
      <div className="flex h-full w-full items-center justify-center p-2 sm:p-4">
        <div
          ref={stageRef}
          className="relative"
          style={{
            width: `min(100cqw - 1rem, (100cqh - 1rem) * ${MAP_WIDTH / MAP_HEIGHT})`,
            aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}`,
          }}
        >
          <motion.div className="absolute inset-0" style={{ x, y, scale, originX: 0, originY: 0 }}>
            <RealPatisseriePlatter visitedRegions={visitedRegions} activeRegion={activeRegion} onSelectEntry={onSelectEntry} />

            {positionedEntries.map(({ entry, coords }) => {
              const isActive = hasSelectedCard && entry.id === activeEntry?.id
              const label = entry.isHome ? `🏠 ${entry.spot || '温暖小家'}` : entry.spot || entry.place
              return (
                <motion.div
                  key={entry.id}
                  className={cn('absolute h-0 w-0', isActive ? 'z-20' : 'z-10')}
                  style={{ left: `${(coords.x / MAP_WIDTH) * 100}%`, top: `${(coords.y / MAP_HEIGHT) * 100}%`, scale: inverseScale, originX: 0, originY: 0 }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectEntry(entry.id)}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="group absolute left-0 top-0 flex -translate-x-1/2 translate-y-1.5 flex-col items-center gap-0.5"
                  >
                    <span className={cn('relative block size-3.5 rounded-full border-2 border-cream bg-choco shadow-[0_2px_4px_rgba(80,40,15,0.45)] transition-transform group-hover:scale-125', isActive && 'scale-125 bg-berry')}>
                      <span className="absolute left-0.5 top-0.5 size-1 rounded-full bg-white/70" />
                    </span>
                    <span className={cn('max-w-[105px] truncate whitespace-nowrap rounded-full px-2.5 py-0.5 font-display text-[11px] text-choco shadow-sm', isActive ? 'strawberry-icing text-white' : 'icing')}>
                      {label}
                    </span>
                  </button>
                </motion.div>
              )
            })}

            {activeEntry && (
              <StrawberryPin
                place={{ name: activeEntry.spot || activeEntry.place, x: targetCoords.x, y: targetCoords.y }}
                city={activeEntry.place}
                isHome={activeEntry.isHome}
                hopKey={hopKey}
                inverseScale={inverseScale}
              />
            )}
          </motion.div>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() * 1.35)} aria-label="放大" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <Plus className="size-4" />
        </button>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() / 1.35)} aria-label="缩小" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <Minus className="size-4" />
        </button>
        <button type="button" onClick={() => focusPoint(495, 382, 2.55)} aria-label="重置" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <LocateFixed className="size-4" />
        </button>
      </div>
    </div>
  )
}

function RealPatisseriePlatter({ visitedRegions, activeRegion, onSelectEntry }: { visitedRegions: Map<string, string>; activeRegion: string | null; onSelectEntry: (id: string) => void }) {
  return (
    <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <radialGradient id="choux-gold" cx="0.4" cy="0.3" r="0.7"><stop offset="0" stopColor="#fde68a" /><stop offset="0.7" stopColor="#d97706" /><stop offset="1" stopColor="#92400e" /></radialGradient>
        <radialGradient id="berry-red" cx="0.35" cy="0.3" r="0.7"><stop offset="0" stopColor="#fda4af" /><stop offset="0.5" stopColor="#f43f5e" /><stop offset="1" stopColor="#be123c" /></radialGradient>
        <linearGradient id="pudding-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fef9c3" /><stop offset="1" stopColor="#fde047" /></linearGradient>
        <linearGradient id="caramel-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b45309" /><stop offset="1" stopColor="#78350f" /></linearGradient>
        <linearGradient id="tart-crust" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f59e0b" /><stop offset="1" stopColor="#b45309" /></linearGradient>
        <linearGradient id="peach-cream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe4e6" /><stop offset="1" stopColor="#fda4af" /></linearGradient>
        <linearGradient id="matcha-cake" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#bbf7d0" /><stop offset="1" stopColor="#4ade80" /></linearGradient>
        <filter id="dessert-shadow" x="-25%" y="-25%" width="150%" height="160%">
          <feDropShadow dx="0" dy="5" stdDeviation="3.5" floodColor="#5c2d16" floodOpacity="0.25" />
        </filter>
        <filter id="dessert-lift" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="11" stdDeviation="5.5" floodColor="#5c2d16" floodOpacity="0.38" />
        </filter>
      </defs>

      {/* 法式蕾丝金边瓷盘 */}
      <g pointerEvents="none">
        <ellipse cx="496" cy="388" rx="116" ry="86" fill="#fffdf9" stroke="#ead2af" strokeWidth="2.5" filter="url(#dessert-shadow)" />
        <ellipse cx="496" cy="388" rx="106" ry="77" fill="#fdf6ea" stroke="#e2be8d" strokeWidth="1.2" strokeDasharray="3 3" />
      </g>

      {/* 1. 广州：🍓 草莓奶油泡芙塔 */}
      <motion.g
        animate={activeRegion === '广州' ? { y: -6, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        filter={activeRegion === '广州' ? 'url(#dessert-lift)' : 'url(#dessert-shadow)'}
        className={cn(visitedRegions.get('广州') && 'cursor-pointer')}
        onClick={visitedRegions.get('广州') ? () => onSelectEntry(visitedRegions.get('广州')!) : undefined}
      >
        {/* 黄金酥脆泡芙底座 */}
        <ellipse cx="482" cy="348" rx="22" ry="12" fill="url(#choux-gold)" stroke="#92400e" strokeWidth="1" />
        {/* 一圈蓬松雪白奶油挤花 */}
        <circle cx="466" cy="342" r="5" fill="#fff" />
        <circle cx="473" cy="345" r="5.5" fill="#fffaf0" />
        <circle cx="482" cy="346" r="6" fill="#fff" />
        <circle cx="491" cy="345" r="5.5" fill="#fffaf0" />
        <circle cx="498" cy="342" r="5" fill="#fff" />
        {/* 顶层泡芙盖 + 糖粉 */}
        <ellipse cx="482" cy="336" rx="17" ry="9" fill="url(#choux-gold)" stroke="#b45309" strokeWidth="0.9" />
        {/* 顶部新鲜红草莓 + 绿叶 */}
        <path d="M476,328 C476,321 488,321 488,328 C488,333 482,336 482,336 C482,336 476,333 476,328 Z" fill="url(#berry-red)" />
        <path d="M478,323 L482,325 L486,323 L482,321 Z" fill="#16a34a" />
        <circle cx="480" cy="327" r="0.6" fill="#fff" />
        <circle cx="484" cy="329" r="0.6" fill="#fff" />
        <rect x="469" y="357" width="26" height="10" rx="5" fill="#fff" opacity="0.92" />
        <text x="482" y="364.5" textAnchor="middle" fontSize="6.2" fill="#be123c" className="font-display">广州</text>
      </motion.g>

      {/* 2. 佛山顺德：🍮 顺德焦糖双皮奶布丁碗 */}
      <motion.g
        animate={activeRegion === '佛山' ? { y: -6, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        filter={activeRegion === '佛山' ? 'url(#dessert-lift)' : 'url(#dessert-shadow)'}
        className={cn(visitedRegions.get('佛山') && 'cursor-pointer')}
        onClick={visitedRegions.get('佛山') ? () => onSelectEntry(visitedRegions.get('佛山')!) : undefined}
      >
        {/* 嫩滑布丁杯身 */}
        <path d="M416,374 L420,391 Q432,395 444,391 L448,374 Z" fill="url(#pudding-body)" stroke="#d97706" strokeWidth="1" />
        {/* 琥珀焦糖顶层 */}
        <ellipse cx="432" cy="374" rx="16" ry="7" fill="url(#caramel-top)" />
        <ellipse cx="428" cy="372.5" rx="5" ry="2" fill="#fff" opacity="0.45" />
        {/* 顶部奶油花与红豆点缀 */}
        <circle cx="432" cy="373" r="3.5" fill="#fffbeb" />
        <circle cx="432" cy="371.5" r="1.5" fill="#dc2626" />
        <rect x="415" y="394" width="34" height="10" rx="5" fill="#fff" opacity="0.92" />
        <text x="432" y="401.5" textAnchor="middle" fontSize="6.2" fill="#92400e" className="font-display">佛山顺德</text>
      </motion.g>

      {/* 3. 深圳：🫐 海盐蓝莓芝士挞 */}
      <motion.g
        animate={activeRegion === '深圳' ? { y: -6, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        filter={activeRegion === '深圳' ? 'url(#dessert-lift)' : 'url(#dessert-shadow)'}
        className={cn(visitedRegions.get('深圳') && 'cursor-pointer')}
        onClick={visitedRegions.get('深圳') ? () => onSelectEntry(visitedRegions.get('深圳')!) : undefined}
      >
        {/* 法式花边曲奇挞壳 */}
        <path d="M505,392 L509,404 Q525,408 541,404 L545,392 Z" fill="url(#tart-crust)" stroke="#92400e" strokeWidth="0.9" />
        <ellipse cx="525" cy="392" rx="20" ry="9.5" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" strokeDasharray="2 1.5" />
        {/* 奶白海盐芝士内馅 */}
        <ellipse cx="525" cy="392" rx="16.5" ry="7.5" fill="#f0f9ff" />
        {/* 三颗饱满蓝莓 + 绿叶 */}
