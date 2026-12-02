'use client'

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, getEntryCoords, regionOf, type DiaryEntry } from '@/lib/diary'
import { StrawberryPin } from './strawberry-pin'
import { cn } from '@/lib/utils'

const MIN_SCALE = 2.0
const MAX_SCALE = 6.5
const SPRING = { type: 'spring', stiffness: 220, damping: 30 } as const

// 将汕头与南澳岛精准平移到拼盘右侧黄金位置
const ST_SHIFT_X = -150
const ST_SHIFT_Y = 24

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
  const scale = useMotionValue(2.65)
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
    : { x: 498, y: 378 }
  const targetZoom = activeEntry ? 2.95 : 2.65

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
      aria-label="五城高定法式甜品拼盘地图"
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
            <PatisseriePlatterSvg visitedRegions={visitedRegions} activeRegion={activeRegion} onSelectEntry={onSelectEntry} />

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
        <button type="button" onClick={() => focusPoint(498, 378, 2.65)} aria-label="重置" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
          <LocateFixed className="size-4" />
        </button>
      </div>
    </div>
  )
}

function getPatisserieStyle(name: string) {
  if (name.startsWith('广州')) {
    return { top: 'url(#pat-gz)', sideDark: '#9d435c', sideLight: '#d4748e', icing: '#fff5f7', label: '#881337', shift: 'translate(0 0)' }
  }
  if (name.startsWith('佛山')) {
    return { top: 'url(#pat-fs)', sideDark: '#9a5b25', sideLight: '#cf8b46', icing: '#fffbeb', label: '#78350f', shift: 'translate(0 0)' }
  }
  if (name.startsWith('深圳')) {
    return { top: 'url(#pat-sz)', sideDark: '#47688a', sideLight: '#7a9ec2', icing: '#f0f9ff', label: '#1e3a8a', shift: 'translate(0 0)' }
  }
  if (name.startsWith('珠海')) {
    return { top: 'url(#pat-zh)', sideDark: '#a65e46', sideLight: '#dc8d72', icing: '#fff7ed', label: '#7c2d12', shift: 'translate(0 0)' }
  }
  return { top: 'url(#pat-st)', sideDark: '#4a7c64', sideLight: '#7cb598', icing: '#f0fdf4', label: '#064e3b', shift: `translate(${ST_SHIFT_X} ${ST_SHIFT_Y})` }
}

const THICKNESS = Array.from({ length: 10 }, (_, i) => 10 - i)

function PatisseriePlatterSvg({ visitedRegions, activeRegion, onSelectEntry }: { visitedRegions: Map<string, string>; activeRegion: string | null; onSelectEntry: (id: string) => void }) {
  return (
    <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        {/* 高定莫兰迪法式甜品奶霜渐变（低饱和度、温润高级） */}
        <linearGradient id="pat-gz" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#fce4ec" /><stop offset="1" stopColor="#f4b8c8" /></linearGradient>
        <linearGradient id="pat-fs" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#fef5d4" /><stop offset="1" stopColor="#f2cf8d" /></linearGradient>
        <linearGradient id="pat-sz" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#e3eef8" /><stop offset="1" stopColor="#b5d0e8" /></linearGradient>
        <linearGradient id="pat-zh" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#fdece4" /><stop offset="1" stopColor="#f2bfa8" /></linearGradient>
        <linearGradient id="pat-st" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#e0f2e9" /><stop offset="1" stopColor="#add8c2" /></linearGradient>

        {/* 细腻糖粉与烘焙酥粒纹理 */}
        <pattern id="sugar-crumb" width="32" height="32" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="7" r="0.9" fill="#ffffff" opacity="0.75" />
          <circle cx="24" cy="5" r="0.7" fill="#8b5a2b" opacity="0.22" />
          <circle cx="16" cy="19" r="1.1" fill="#ffffff" opacity="0.65" />
          <circle cx="28" cy="25" r="0.8" fill="#8b5a2b" opacity="0.2" />
          <circle cx="9" cy="27" r="0.7" fill="#ffffff" opacity="0.7" />
        </pattern>

        {/* 蓬松戚风蛋糕立体高光滤镜 */}
        <filter id="chiffon-puff" x="-8%" y="-8%" width="116%" height="116%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="3.8" result="blur" />
          <feSpecularLighting in="blur" surfaceScale="5" specularConstant="0.85" specularExponent="20" lightingColor="#fffaf2" result="spec">
            <fePointLight x="360" y="-180" z="400" />
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
          <feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.52" k4="0" />
        </filter>

        <filter id="platter-shadow" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="4" dy="10" stdDeviation="6" floodColor="#6b3a1c" floodOpacity="0.22" />
        </filter>
        <filter id="cake-lift" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="7" dy="18" stdDeviation="8" floodColor="#5c2d16" floodOpacity="0.38" />
        </filter>
      </defs>

      {/* 底层法式蕾丝花边西点垫纸托盘（营造精致甜品台氛围） */}
      <g pointerEvents="none" opacity="0.85">
        <ellipse cx="498" cy="382" rx="118" ry="86" fill="#fffaf0" stroke="#e8cda6" strokeWidth="1.5" filter="url(#platter-shadow)" />
        <ellipse cx="498" cy="382" rx="112" ry="80" fill="none" stroke="#deb887" strokeWidth="1.2" strokeDasharray="2.5 3.5" />
        <ellipse cx="498" cy="382" rx="106" ry="74" fill="none" stroke="#f3dcc0" strokeWidth="0.8" />
      </g>

      {/* 东澳岛（独立白桃乌龙慕斯小岛 + 奶油海浪糖霜圈） */}
      <motion.g
        animate={activeRegion === '珠海' ? { y: -5 } : { y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        filter={activeRegion === '珠海' ? 'url(#cake-lift)' : 'url(#platter-shadow)'}
      >
        <ellipse cx="486" cy="437" rx="13" ry="7.5" fill="none" stroke="#fff" strokeWidth="1" strokeDasharray="2 2" opacity="0.8" />
        <ellipse cx="486" cy="437" rx="10" ry="5.5" fill="#a65e46" />
        <ellipse cx="486" cy="434" rx="10" ry="5.5" fill="#dc8d72" />
        <ellipse cx="486" cy="432" rx="10" ry="5.5" fill="url(#pat-zh)" stroke="#fff7ed" strokeWidth="1.4" filter="url(#chiffon-puff)" />
        <text x="486" y="446" textAnchor="middle" fontSize="5.8" fill="#7c2d12" className="font-display">东澳岛</text>
      </motion.g>

      {/* 南澳岛（独立抹茶生椰千层小岛 + 奶油海浪糖霜圈） */}
      <motion.g
        animate={activeRegion === '汕头' ? { y: -5 } : { y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        filter={activeRegion === '汕头' ? 'url(#cake-lift)' : 'url(#platter-shadow)'}
      >
        <ellipse cx={718 + ST_SHIFT_X} cy={358 + ST_SHIFT_Y + 3} rx="14" ry="8" fill="none" stroke="#fff" strokeWidth="1" strokeDasharray="2 2" opacity="0.8" />
        <ellipse cx={718 + ST_SHIFT_X} cy={358 + ST_SHIFT_Y + 5} rx="11" ry="6" fill="#4a7c64" />
        <ellipse cx={718 + ST_SHIFT_X} cy={358 + ST_SHIFT_Y + 2} rx="11" ry="6" fill="#7cb598" />
        <ellipse cx={718 + ST_SHIFT_X} cy={358 + ST_SHIFT_Y} rx="11" ry="6" fill="url(#pat-st)" stroke="#f0fdf4" strokeWidth="1.4" filter="url(#chiffon-puff)" />
        <text x={718 + ST_SHIFT_X} y={358 + ST_SHIFT_Y + 14.5} textAnchor="middle" fontSize="5.8" fill="#064e3b" className="font-display">南澳岛</text>
      </motion.g>

      {/* 五座城市高定厚切法式甜品拼盘（10层饼干侧边 + 蓬松戚风高光 + 奶油挤花糖霜边） */}
      {MAP_REGIONS.map((region) => {
        const entryId = visitedRegions.get(region.name)
        const isActive = region.name === activeRegion
        const st = getPatisserieStyle(region.name)
        return (
          <motion.g
            key={region.name}
            animate={isActive ? { y: -6.5, scale: 1.018 } : { y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            filter={isActive ? 'url(#cake-lift)' : 'url(#platter-shadow)'}
          >
            <g transform={st.shift}>
              {THICKNESS.map((offset) => (
                <path
                  key={offset}
                  d={region.d}
                  transform={`translate(0 ${offset})`}
                  fill={offset > 6 ? st.sideDark : st.sideLight}
                  stroke={offset > 6 ? st.sideDark : st.sideLight}
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              ))}
              <g filter="url(#chiffon-puff)">
                <path
                  d={region.d}
                  fill={st.top}
                  stroke={st.icing}
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  className={cn(entryId && 'cursor-pointer')}
                  onClick={entryId ? () => onSelectEntry(entryId) : undefined}
                />
                <path d={region.d} fill="url(#sugar-crumb)" pointerEvents="none" />
                {/* 边缘细腻奶油糖霜挤花虚线装饰 */}
                <path
                  d={region.d}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="0.9"
                  strokeDasharray="1.8 2.6"
                  opacity="0.85"
                  pointerEvents="none"
                />
              </g>
            </g>
          </motion.g>
        )
      })}

      {/* 城市名称标注（优雅小巧，精准居中） */}
      <g pointerEvents="none" className="font-display" opacity="0.85">
        <text x="477" y="334" textAnchor="middle" fontSize="7.2" fill="#881337">广州</text>
        <text x="437" y="366" textAnchor="middle" fontSize="7.2" fill="#78350f">佛山顺德</text>
        <text x="524" y="388" textAnchor="middle" fontSize="7.2" fill="#1e3a8a">深圳</text>
        <text x="454" y="418" textAnchor="middle" fontSize="7.2" fill="#7c2d12">珠海</text>
        <text x={693 + ST_SHIFT_X} y={356 + ST_SHIFT_Y} textAnchor="middle" fontSize="7.2" fill="#064e3b">汕头</text>
      </g>
    </svg>
  )
}
