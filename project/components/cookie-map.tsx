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

// 将五座城市的坐标精准映射到法式甜品托盘上的对应甜品位置
function toPlatterCoords(city: string, raw: { x: number; y: number }) {
  if (city.includes('佛山') || city.includes('顺德')) {
    return { x: 432 + (raw.x - 448) * 0.4, y: 378 + (raw.y - 365) * 0.4 }
  }
  if (city.includes('深圳')) {
    return { x: 525 + (raw.x - 522) * 0.4, y: 392 + (raw.y - 386) * 0.4 }
  }
  if (city.includes('东澳')) {
    return { x: 486, y: 446 }
  }
  if (city.includes('珠海')) {
    return { x: 465 + (raw.x - 458) * 0.4, y: 426 + (raw.y - 412) * 0.4 }
  }
  if (city.includes('南澳')) {
    return { x: 582, y: 368 }
  }
  if (city.includes('汕头')) {
    return { x: 556 + (raw.x - 695) * 0.4, y: 356 + (raw.y - 355) * 0.4 }
  }
  // 广州（含回家）
  return { x: 482 + (raw.x - 468) * 0.45, y: 342 + (raw.y - 350) * 0.45 }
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
      aria-label="手绘法式甜品拼盘地图"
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
            <HandcraftedPastryPlatter visitedRegions={visitedRegions} activeRegion={activeRegion} onSelectEntry={onSelectEntry} />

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

function HandcraftedPastryPlatter({ visitedRegions, activeRegion, onSelectEntry }: { visitedRegions: Map<string, string>; activeRegion: string | null; onSelectEntry: (id: string) => void }) {
  const pastries = [
    {
      key: '广州',
      label: '广州',
      lx: 482,
      ly: 356,
      d: 'M454,336 C454,316 476,308 482,322 C488,308 510,316 510,336 C510,352 482,368 482,368 C482,368 454,352 454,336 Z',
      top: 'url(#pastry-gz)',
      side: '#d46a84',
      text: '#881337',
    },
    {
      key: '佛山',
      label: '佛山顺德',
      lx: 432,
      ly: 382,
      d: 'M405,378 C405,360 459,360 459,378 C459,396 405,396 405,378 Z',
      top: 'url(#pastry-fs)',
      side: '#c8823b',
      text: '#78350f',
    },
    {
      key: '深圳',
      label: '深圳',
      lx: 525,
      ly: 396,
      d: 'M496,392 C496,374 554,374 554,392 C554,410 496,410 496,392 Z',
      top: 'url(#pastry-sz)',
      side: '#5e88b5',
      text: '#1e3a8a',
    },
    {
      key: '珠海',
      label: '珠海',
      lx: 465,
      ly: 430,
      d: 'M440,426 C440,411 490,411 490,426 C490,441 440,441 440,426 Z',
      top: 'url(#pastry-zh)',
      side: '#d17b5e',
      text: '#7c2d12',
    },
    {
      key: '汕头',
      label: '汕头',
      lx: 556,
      ly: 358,
      d: 'M532,354 C532,339 580,339 580,354 C580,369 532,369 532,354 Z',
      top: 'url(#pastry-st)',
      side: '#5a9e7c',
      text: '#064e3b',
    },
  ]

  return (
    <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <linearGradient id="pastry-gz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe4ec" /><stop offset="1" stopColor="#f9a8c4" /></linearGradient>
        <linearGradient id="pastry-fs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fef6d8" /><stop offset="1" stopColor="#f5c97b" /></linearGradient>
        <linearGradient id="pastry-sz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e6f2fc" /><stop offset="1" stopColor="#a3c7eb" /></linearGradient>
        <linearGradient id="pastry-zh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffedd5" /><stop offset="1" stopColor="#f6b692" /></linearGradient>
        <linearGradient id="pastry-st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2f7ec" /><stop offset="1" stopColor="#9cd6b8" /></linearGradient>
        <filter id="soft-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="4" floodColor="#6b3a1c" floodOpacity="0.24" />
        </filter>
        <filter id="lift-shadow" x="-25%" y="-25%" width="150%" height="160%">
          <feDropShadow dx="0" dy="12" stdDeviation="6" floodColor="#6b3a1c" floodOpacity="0.36" />
        </filter>
      </defs>

      {/* 法式高定甜品白瓷圆盘 + 金色雕花内圈 */}
      <g pointerEvents="none">
        <ellipse cx="496" cy="386" rx="116" ry="86" fill="#fffdf9" stroke="#ead2af" strokeWidth="2.5" filter="url(#soft-shadow)" />
        <ellipse cx="496" cy="386" rx="106" ry="77" fill="#fdf6ea" stroke="#e2be8d" strokeWidth="1.2" strokeDasharray="3 3" />
      </g>

      {/* 五块圆润饱满的手绘法式甜品（心形草莓马卡龙、双皮奶布丁、蓝莓芝士挞、白桃慕斯、抹茶千层） */}
      {pastries.map((item) => {
        const entryId = visitedRegions.get(item.key)
        const isActive = activeRegion === item.key
        return (
          <motion.g
            key={item.key}
            animate={isActive ? { y: -6, scale: 1.04 } : { y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            filter={isActive ? 'url(#lift-shadow)' : 'url(#soft-shadow)'}
            className={cn(entryId && 'cursor-pointer')}
            onClick={entryId ? () => onSelectEntry(entryId) : undefined}
          >
            {/* 厚实马卡龙饼干底边 */}
            <path d={item.d} transform="translate(0 6)" fill={item.side} />
            <path d={item.d} transform="translate(0 3)" fill="#fff8f0" />
            {/* 蓬松糖霜顶层 */}
            <path d={item.d} fill={item.top} stroke="#ffffff" strokeWidth="2" />
            {/* 奶油挤花内圈 */}
            <path d={item.d} fill="none" stroke="#ffffff" strokeWidth="0.9" strokeDasharray="1.8 2.5" opacity="0.9" />
            <text x={item.lx} y={item.ly} textAnchor="middle" fontSize="6.8" fill={item.text} className="font-display">
              {item.label}
            </text>
          </motion.g>
        )
      })}

      {/* 东澳岛（圆润白桃珍珠小马卡龙） */}
      <motion.g
        animate={activeRegion === '珠海' ? { y: -5, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        filter={activeRegion === '珠海' ? 'url(#lift-shadow)' : 'url(#soft-shadow)'}
      >
        <ellipse cx="496" cy="446" rx="13" ry="7.5" fill="#d17b5e" />
        <ellipse cx="496" cy="444" rx="13" ry="7.5" fill="#fff8f0" />
        <ellipse cx="496" cy="442" rx="13" ry="7.5" fill="url(#pastry-zh)" stroke="#fff" strokeWidth="1.5" />
        <text x="496" y="444.5" textAnchor="middle" fontSize="5.2" fill="#7c2d12" className="font-display">东澳岛</text>
      </motion.g>

      {/* 南澳岛（圆润抹茶海盐小马卡龙） */}
      <motion.g
        animate={activeRegion === '汕头' ? { y: -5, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        filter={activeRegion === '汕头' ? 'url(#lift-shadow)' : 'url(#soft-shadow)'}
      >
        <ellipse cx="584" cy="376" rx="13" ry="7.5" fill="#5a9e7c" />
        <ellipse cx="584" cy="374" rx="13" ry="7.5" fill="#fff8f0" />
        <ellipse cx="584" cy="372" rx="13" ry="7.5" fill="url(#pastry-st)" stroke="#fff" strokeWidth="1.5" />
        <text x="584" y="374.5" textAnchor="middle" fontSize="5.2" fill="#064e3b" className="font-display">南澳岛</text>
      </motion.g>
    </svg>
  )
}
