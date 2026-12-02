'use client'

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, getEntryCoords, regionOf, type DiaryEntry } from '@/lib/diary'
import { StrawberryPin } from './strawberry-pin'
import { cn } from '@/lib/utils'

const MIN_SCALE = 2.2
const MAX_SCALE = 6.5
const SPRING = { type: 'spring', stiffness: 220, damping: 30 } as const

// 将汕头与南澳岛向左平移，与广佛顺、深圳、珠海拼成紧凑饱满的五城甜品拼盘
const ST_SHIFT_X = -140
const ST_SHIFT_Y = 18

type Point = { x: number; y: number }
type CookieMapProps = {
  entries: DiaryEntry[]
  activeEntry?: DiaryEntry
  hopKey: string
  hasSelectedCard: boolean
  onSelectEntry: (id: string) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function toDisplayCoords(city: string, raw: { x: number; y: number }) {
  if (city.includes('汕头') || city.includes('南澳')) {
    return { x: raw.x + ST_SHIFT_X, y: raw.y + ST_SHIFT_Y }
  }
  return raw
}

export function CookieMap({ entries, activeEntry, hopKey, hasSelectedCard, onSelectEntry }: CookieMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const scale = useMotionValue(3.1)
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
      const base = toDisplayCoords(entry.place, getEntryCoords(entry))
      const key = `${Math.round(base.x / 5)}-${Math.round(base.y / 5)}`
      const count = seen.get(key) ?? 0
      seen.set(key, count + 1)
      if (count === 0) return { entry, coords: base }
      const angle = (count * 2.1) % (Math.PI * 2)
      const radius = 5 + Math.floor(count / 3) * 4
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
    ? toDisplayCoords(activeEntry.place, getEntryCoords(activeEntry))
    : { x: 495, y: 374 }
  const targetZoom = activeEntry ? 3.3 : 3.1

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
      aria-label="五城高定甜品地图"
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
            <FiveCityDessertSvg visitedRegions={visitedRegions} activeRegion={activeRegion} onSelectEntry={onSelectEntry} />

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

      <div className="absolute bottom-3 left-3 flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() * 1.35)} aria-label="放大" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <Plus className="size-4" />
        </button>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() / 1.35)} aria-label="缩小" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <Minus className="size-4" />
        </button>
        <button type="button" onClick={() => focusPoint(495, 374, 3.1)} aria-label="重置" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <LocateFixed className="size-4" />
        </button>
      </div>
    </div>
  )
}

function getCityStyle(name: string) {
  if (name.startsWith('广州')) return { top: 'url(#skin-gz)', sideDark: '#be185d', sideLight: '#f472b6', shift: 'translate(0 0)' }
  if (name.startsWith('佛山')) return { top: 'url(#skin-fs)', sideDark: '#b45309', sideLight: '#f59e0b', shift: 'translate(0 0)' }
  if (name.startsWith('深圳')) return { top: 'url(#skin-sz)', sideDark: '#1d4ed8', sideLight: '#60a5fa', shift: 'translate(0 0)' }
  if (name.startsWith('珠海')) return { top: 'url(#skin-zh)', sideDark: '#c2410c', sideLight: '#fb923c', shift: 'translate(0 0)' }
  return { top: 'url(#skin-st)', sideDark: '#047857', sideLight: '#34d399', shift: `translate(${ST_SHIFT_X} ${ST_SHIFT_Y})` }
}

const THICKNESS = Array.from({ length: 8 }, (_, i) => 8 - i)

function FiveCityDessertSvg({ visitedRegions, activeRegion, onSelectEntry }: { visitedRegions: Map<string, string>; activeRegion: string | null; onSelectEntry: (id: string) => void }) {
  return (
    <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <linearGradient id="skin-gz" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#ffe4ec" /><stop offset="1" stopColor="#f9a8d4" /></linearGradient>
        <linearGradient id="skin-fs" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#fef9c3" /><stop offset="1" stopColor="#fde047" /></linearGradient>
        <linearGradient id="skin-sz" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#dbeafe" /><stop offset="1" stopColor="#93c5fd" /></linearGradient>
        <linearGradient id="skin-zh" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#ffedd5" /><stop offset="1" stopColor="#fdba74" /></linearGradient>
        <linearGradient id="skin-st" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#d1fae5" /><stop offset="1" stopColor="#6ee7b7" /></linearGradient>
        <filter id="puffy-cake" x="-8%" y="-8%" width="116%" height="116%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="3.5" result="blur" />
          <feSpecularLighting in="blur" surfaceScale="4.5" specularConstant="0.8" specularExponent="18" lightingColor="#ffffff" result="spec">
            <fePointLight x="350" y="-150" z="380" />
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
          <feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0" />
        </filter>
        <filter id="cookie-drop" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="5" dy="12" stdDeviation="6" floodColor="#5c2d16" floodOpacity="0.26" />
        </filter>
        <filter id="cookie-lift" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="7" dy="18" stdDeviation="8" floodColor="#5c2d16" floodOpacity="0.38" />
        </filter>
      </defs>

      <g filter={activeRegion === '珠海' ? 'url(#cookie-lift)' : 'url(#cookie-drop)'} transform={activeRegion === '珠海' ? 'translate(0 -5)' : undefined}>
        <ellipse cx="478" cy="434" rx="11" ry="6" fill="#fb923c" />
        <ellipse cx="478" cy="430" rx="11" ry="6" fill="url(#skin-zh)" stroke="#fff" strokeWidth="1.5" filter="url(#puffy-cake)" />
        <text x="478" y="445" textAnchor="middle" fontSize="6" fill="#9a3412" className="font-display">东澳岛</text>
      </g>

      <g filter={activeRegion === '汕头' ? 'url(#cookie-lift)' : 'url(#cookie-drop)'} transform={activeRegion === '汕头' ? 'translate(0 -5)' : undefined}>
        <ellipse cx={716 + ST_SHIFT_X} cy={356 + ST_SHIFT_Y + 4} rx="12" ry="6.5" fill="#34d399" />
        <ellipse cx={716 + ST_SHIFT_X} cy={356 + ST_SHIFT_Y} rx="12" ry="6.5" fill="url(#skin-st)" stroke="#fff" strokeWidth="1.5" filter="url(#puffy-cake)" />
        <text x={716 + ST_SHIFT_X} y={356 + ST_SHIFT_Y + 15} textAnchor="middle" fontSize="6" fill="#065f46" className="font-display">南澳岛</text>
      </g>

      {MAP_REGIONS.map((region) => {
        const entryId = visitedRegions.get(region.name)
        const isActive = region.name === activeRegion
        const st = getCityStyle(region.name)
        return (
          <motion.g
            key={region.name}
            animate={isActive ? { y: -6, scale: 1.015 } : { y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            filter={isActive ? 'url(#cookie-lift)' : 'url(#cookie-drop)'}
          >
            <g transform={st.shift}>
              {THICKNESS.map((offset) => (
                <path
                  key={offset}
                  d={region.d}
                  transform={`translate(0 ${offset})`}
                  fill={offset > 5 ? st.sideDark : st.sideLight}
                  stroke={offset > 5 ? st.sideDark : st.sideLight}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              ))}
              <g filter="url(#puffy-cake)">
                <path
                  d={region.d}
                  fill={st.top}
                  stroke="#fff8f0"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  className={cn(entryId && 'cursor-pointer')}
                  onClick={entryId ? () => onSelectEntry(entryId) : undefined}
                />
              </g>
            </g>
          </motion.g>
        )
      })}

      <g pointerEvents="none" className="font-display" opacity="0.88">
        <text x="477" y="334" textAnchor="middle" fontSize="7.5" fill="#9d174d">广州</text>
        <text x="437" y="366" textAnchor="middle" fontSize="7.5" fill="#92400e">佛山顺德</text>
        <text x="524" y="388" textAnchor="middle" fontSize="7.5" fill="#1e40af">深圳</text>
        <text x="454" y="418" textAnchor="middle" fontSize="7.5" fill="#9a3412">珠海</text>
        <text x={692 + ST_SHIFT_X} y={352 + ST_SHIFT_Y} textAnchor="middle" fontSize="7.5" fill="#065f46">汕头</text>
      </g>
    </svg>
  )
}
