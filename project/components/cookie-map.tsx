'use client'

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, getEntryCoords, regionOf, type DiaryEntry } from '@/lib/diary'
import { StrawberryPin } from './strawberry-pin'
import { cn } from '@/lib/utils'

const MIN_SCALE = 1
const MAX_SCALE = 5.5
const SPRING = { type: 'spring', stiffness: 220, damping: 30 } as const
type Point = { x: number; y: number }
type CookieMapProps = { entries: DiaryEntry[]; activeEntry?: DiaryEntry; hopKey: string; hasSelectedCard: boolean; onSelectEntry: (id: string) => void }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function CookieMap({ entries, activeEntry, hopKey, hasSelectedCard, onSelectEntry }: CookieMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const scale = useMotionValue(1.55)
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
    if (animated) { animate(scale, s, SPRING); animate(x, nx, SPRING); animate(y, ny, SPRING) }
    else { scale.set(s); x.set(nx); y.set(ny) }
  }

  const targetCoords = activeEntry ? getEntryCoords(activeEntry) : { x: 495, y: 375 }
  const targetZoom = activeEntry ? 2.2 : 1.55

  useEffect(() => { focusPoint(targetCoords.x, targetCoords.y, targetZoom, true) }, [activeEntry?.id, hopKey])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const factor = Math.exp(-e.deltaY * 0.002)
      const s = scale.get()
      const next = clamp(s * factor, MIN_SCALE, MAX_SCALE)
      const { left, top } = stageSize()
      const px = e.clientX - left, py = e.clientY - top, ratio = next / s
      scale.set(next); x.set(px - (px - x.get()) * ratio); y.set(py - (py - y.get()) * ratio)
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
  }, [])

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

  return (
    <div ref={viewportRef} className="relative h-full w-full cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing" style={{ containerType: 'size' }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} role="application" aria-label="广东焦糖曲奇地图">
      <div className="flex h-full w-full items-center justify-center p-2 sm:p-4">
        <div ref={stageRef} className="relative" style={{ width: `min(100cqw - 1rem, (100cqh - 1rem) * ${MAP_WIDTH / MAP_HEIGHT})`, aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}>
          <motion.div className="absolute inset-0" style={{ x, y, scale, originX: 0, originY: 0 }}>
            <OriginalCookieSvg visitedRegions={visitedRegions} activeRegion={activeRegion} onSelectEntry={onSelectEntry} />

            {positionedEntries.map(({ entry, coords }) => {
              const isActive = hasSelectedCard && entry.id === activeEntry?.id
              const label = entry.isHome ? `🏠 ${entry.spot || '温暖小家'}` : entry.spot || entry.place
              return (
                <motion.div key={entry.id} className={cn('absolute h-0 w-0', isActive ? 'z-20' : 'z-10')} style={{ left: `${(coords.x / MAP_WIDTH) * 100}%`, top: `${(coords.y / MAP_HEIGHT) * 100}%`, scale: inverseScale, originX: 0, originY: 0 }}>
                  <button type="button" onClick={() => onSelectEntry(entry.id)} onPointerDown={(e) => e.stopPropagation()} className="group absolute left-0 top-0 flex -translate-x-1/2 translate-y-1 flex-col items-center gap-0.5">
                    <span className={cn('block size-3 rounded-full border-2 border-cream bg-choco shadow transition-transform group-hover:scale-125', isActive && 'scale-125 bg-berry')} />
                    <span className={cn('max-w-[105px] truncate whitespace-nowrap rounded-full px-2 py-0.5 font-display text-[11px] text-choco shadow-sm', isActive ? 'strawberry-icing text-white' : 'icing')}>{label}</span>
                  </button>
                </motion.div>
              )
            })}

            {activeEntry && <StrawberryPin place={{ name: activeEntry.spot || activeEntry.place, x: targetCoords.x, y: targetCoords.y }} city={activeEntry.place} isHome={activeEntry.isHome} hopKey={hopKey} inverseScale={inverseScale} />}
          </motion.div>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() * 1.4)} aria-label="放大" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><Plus className="size-4" /></button>
        <button type="button" onClick={() => focusPoint(targetCoords.x, targetCoords.y, scale.get() / 1.4)} aria-label="缩小" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><Minus className="size-4" /></button>
        <button type="button" onClick={() => focusPoint(495, 375, 1.55)} aria-label="重置" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"><LocateFixed className="size-4" /></button>
      </div>
    </div>
  )
}

const THICKNESS = Array.from({ length: 12 }, (_, i) => 12 - i)

function OriginalCookieSvg({ visitedRegions, activeRegion, onSelectEntry }: { visitedRegions: Map<string, string>; activeRegion: string | null; onSelectEntry: (id: string) => void }) {
  return (
    <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <linearGradient id="dough" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#f8dcad" /><stop offset="1" stopColor="#e8b676" /></linearGradient>
        <linearGradient id="dough-baked" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#efc283" /><stop offset="1" stopColor="#d3924c" /></linearGradient>
        <linearGradient id="dough-active" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#ffd0d7" /><stop offset="1" stopColor="#f08aa0" /></linearGradient>
        <pattern id="cookie-speckle" width="44" height="44" patternUnits="userSpaceOnUse">
          <circle cx="8" cy="10" r="1.2" fill="#a8652f" opacity="0.32" /><circle cx="31" cy="7" r="0.9" fill="#a8652f" opacity="0.28" />
          <circle cx="22" cy="27" r="1.4" fill="#8f5326" opacity="0.25" /><circle cx="39" cy="34" r="1" fill="#a8652f" opacity="0.3" />
          <circle cx="13" cy="36" r="0.9" fill="#fff4de" opacity="0.7" /><circle cx="35" cy="19" r="0.9" fill="#fff4de" opacity="0.6" />
        </pattern>
        <filter id="puffy" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="blur" />
          <feSpecularLighting in="blur" surfaceScale="5" specularConstant="0.75" specularExponent="16" lightingColor="#fff4e2" result="spec"><fePointLight x="350" y="-200" z="400" /></feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
          <feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="0" />
        </filter>
        <filter id="drop" x="-15%" y="-15%" width="130%" height="140%"><feDropShadow dx="10" dy="22" stdDeviation="12" floodColor="#7a4320" floodOpacity="0.32" /></filter>
      </defs>
      <g filter="url(#drop)">
        {THICKNESS.map((offset) => (
          <g key={offset} transform={`translate(0 ${offset})`}>
            {MAP_REGIONS.map((region) => (<path key={region.name} d={region.d} fill={offset > 7 ? '#9a5a28' : '#b8763c'} stroke={offset > 7 ? '#9a5a28' : '#b8763c'} strokeWidth="3" strokeLinejoin="round" />))}
          </g>
        ))}
        <g filter="url(#puffy)">
          {MAP_REGIONS.map((region) => {
            const entryId = visitedRegions.get(region.name)
            const isActive = region.name === activeRegion
            return (
              <path
                key={region.name}
                d={region.d}
                fill={isActive ? 'url(#dough-active)' : entryId ? 'url(#dough-baked)' : 'url(#dough)'}
                stroke="#fff3dd"
                strokeWidth="2.5"
                strokeLinejoin="round"
                className={cn(entryId && 'cursor-pointer')}
                onClick={entryId ? () => onSelectEntry(entryId) : undefined}
              />
            )
          })}
          {MAP_REGIONS.map((region) => (<path key={`${region.name}-tex`} d={region.d} fill="url(#cookie-speckle)" pointerEvents="none" />))}
        </g>
      </g>
    </svg>
  )
}
