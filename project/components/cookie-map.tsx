'use client'

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, PLACES, getEntryCoords, regionOf, type DiaryEntry } from '@/lib/diary'
import { StrawberryPin } from './strawberry-pin'
import { cn } from '@/lib/utils'

const MIN_SCALE = 1.4
const MAX_SCALE = 6
const SPRING = { type: 'spring', stiffness: 220, damping: 30 } as const

type Point = { x: number; y: number }
type CookieMapProps = {
  entries: DiaryEntry[]
  activeEntry?: DiaryEntry
  hopKey: string
  hasSelectedCard: boolean
  onSelectEntry: (id: string) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function CookieMap({ entries, activeEntry, hopKey, hasSelectedCard, onSelectEntry }: CookieMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(-220)
  const y = useMotionValue(-180)
  const scale = useMotionValue(1.85)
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
      const base = getEntryCoords(entry)
      const key = `${Math.round(base.x / 5)}-${Math.round(base.y / 5)}`
      const count = seen.get(key) ?? 0
      seen.set(key, count + 1)
      if (count === 0) return { entry, coords: base }
      const angle = (count * 2.1) % (Math.PI * 2)
      const radius = 7 + Math.floor(count / 3) * 5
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

  // 默认居中聚焦在四座城市，选中日记时镜头丝滑飞过去
  const targetCoords = activeEntry ? getEntryCoords(activeEntry) : { x: 545, y: 375 }
  const targetZoom = activeEntry ? 2.5 : 1.75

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
      aria-label="四城高定甜品地图"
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
            <FourCityDessertSvg visitedRegions={visitedRegions} activeRegion={activeRegion} onSelectEntry={onSelectEntry} />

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
                    className="group absolute left-0 top-0 flex -translate-x-1/2 translate-y-1 flex-col items-center gap-0.5"
                  >
                    <span className={cn('block size-3 rounded-full border-2 border-white bg-choco shadow transition-transform group-hover:scale-125', isActive && 'scale-125 bg-berry')} />
                    <span className={cn('max-w-[100px] truncate whitespace-nowrap rounded-full px-2 py-0.5 font-display text-[11px] text-choco shadow-sm', isActive ? 'strawberry-icing text-white' : 'icing')}>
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

      {/* 快捷切换视角按钮 */}
      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => focusPoint(460, 375, 2.3)} className="icing cookie-press rounded-full px-3 py-1 font-display text-xs text-choco">
          🍓 广佛顺 · 珠海东澳岛
        </button>
        <button type="button" onClick={() => focusPoint(695, 355, 2.6)} className="icing cookie-press rounded-full px-3 py-1 font-display text-xs text-choco">
          🌊 汕头 · 南澳岛
        </button>
      </div>

      <div className="absolute bottom-3 left-3 flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() * 1.4)} aria-label="放大" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <Plus className="size-4" />
        </button>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() / 1.4)} aria-label="缩小" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <Minus className="size-4" />
        </button>
        <button type="button" onClick={() => focusPoint(545, 375, 1.75)} aria-label="全景" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <LocateFixed className="size-4" />
        </button>
      </div>
    </div>
  )
}

function getCityFill(name: string) {
  if (name.startsWith('广州')) return 'url(#skin-gz)' // 草莓马卡龙风
  if (name.startsWith('佛山')) return 'url(#skin-fs)' // 双皮奶香草风
  if (name.startsWith('珠海')) return 'url(#skin-zh)' // 白桃乌龙奶盖风
  return 'url(#skin-st)' // 汕头南澳岛：海盐薄荷风
}

function FourCityDessertSvg({ visitedRegions, activeRegion, onSelectEntry }: { visitedRegions: Map<string, string>; activeRegion: string | null; onSelectEntry: (id: string) => void }) {
  return (
    <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <linearGradient id="skin-gz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe4ec" /><stop offset="1" stopColor="#fbcfe8" /></linearGradient>
        <linearGradient id="skin-fs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fefce8" /><stop offset="1" stopColor="#fef08a" /></linearGradient>
        <linearGradient id="skin-zh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1f2" /><stop offset="1" stopColor="#fed7aa" /></linearGradient>
        <linearGradient id="skin-st" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ecfdf5" /><stop offset="1" stopColor="#a7f3d0" /></linearGradient>
        <filter id="lift-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#7c2d12" floodOpacity="0.28" />
        </filter>
        <filter id="base-shadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#78350f" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* 东澳岛（珠海海面专属立体海岛） */}
      <g filter={activeRegion === '珠海' ? 'url(#lift-shadow)' : 'url(#base-shadow)'} transform={activeRegion === '珠海' ? 'translate(0 -4)' : undefined}>
        <ellipse cx="474" cy="432" rx="11" ry="6" fill="url(#skin-zh)" stroke="#fff" strokeWidth="1.5" />
        <text x="474" y="444" textAnchor="middle" fontSize="7.5" fill="#be123c" className="font-display">东澳岛</text>
      </g>

      {/* 南澳岛（汕头海面专属立体海岛） */}
      <g filter={activeRegion === '汕头' ? 'url(#lift-shadow)' : 'url(#base-shadow)'} transform={activeRegion === '汕头' ? 'translate(0 -4)' : undefined}>
        <ellipse cx="716" cy="356" rx="13" ry="6.5" fill="url(#skin-st)" stroke="#fff" strokeWidth="1.5" />
        <text x="716" y="369" textAnchor="middle" fontSize="7.5" fill="#047857" className="font-display">南澳岛</text>
      </g>

      {/* 四座城市高定甜品板块：餐叉飞过去时 3D 弹跳凸起！ */}
      {MAP_REGIONS.map((region) => {
        const entryId = visitedRegions.get(region.name)
        const isActive = region.name === activeRegion
        return (
          <motion.g
            key={region.name}
            animate={isActive ? { y: -7, scale: 1.02 } : { y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            filter={isActive ? 'url(#lift-shadow)' : 'url(#base-shadow)'}
          >
            <path
              d={region.d}
              fill={getCityFill(region.name)}
              stroke="#ffffff"
              strokeWidth={isActive ? '3' : '2'}
              strokeLinejoin="round"
              className={cn(entryId && 'cursor-pointer')}
              onClick={entryId ? () => onSelectEntry(entryId) : undefined}
            />
          </motion.g>
        )
      })}

      {/* 城市名称标注 */}
      <g pointerEvents="none" className="font-display">
        {PLACES.map((p) => (
          <text key={p.name} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize="11" fill="#7c2d12" opacity="0.75">
            {p.name}
          </text>
        ))}
      </g>
    </svg>
  )
}
