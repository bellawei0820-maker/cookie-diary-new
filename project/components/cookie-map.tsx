'use client'

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import {
  MAP_HEIGHT,
  MAP_REGIONS,
  MAP_WIDTH,
  PLACES,
  getEntryCoords,
  regionOf,
  type DiaryEntry,
} from '@/lib/diary'
import { StrawberryPin } from './strawberry-pin'
import { cn } from '@/lib/utils'

const MIN_SCALE = 1
const MAX_SCALE = 5
const SPRING = { type: 'spring', stiffness: 220, damping: 30 } as const

type Point = { x: number; y: number }
type Gesture =
  | { mode: 'pan'; pointerId: number; start: Point; originX: number; originY: number; moved: boolean }
  | { mode: 'pinch'; startDist: number; startMid: Point; startScale: number; originX: number; originY: number }

type CookieMapProps = {
  entries: DiaryEntry[]
  activeEntry: DiaryEntry
  hopKey: string
  hasSelectedCard: boolean
  onSelectEntry: (id: string) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function CookieMap({ entries, activeEntry, hopKey, hasSelectedCard, onSelectEntry }: CookieMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const scale = useMotionValue(1)
  const inverseScale = useTransform(scale, (s) => 1 / s)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)

  const visitedRegions = useMemo(() => {
    const regions = new Map<string, string>()
    for (const entry of entries) regions.set(regionOf(entry.place), entry.id)
    return regions
  }, [entries])

  const positionedEntries = useMemo(() => {
    const seen = new Map<string, number>()
    return entries.map((entry) => {
      const base = getEntryCoords(entry)
      const key = `${Math.round(base.x / 6)}-${Math.round(base.y / 6)}`
      const count = seen.get(key) ?? 0
      seen.set(key, count + 1)
      if (count === 0) return { entry, coords: base }
      const angle = (count * 2.1) % (Math.PI * 2)
      const radius = 8 + Math.floor(count / 3) * 6
      return {
        entry,
        coords: {
          x: base.x + Math.cos(angle) * radius,
          y: base.y + Math.sin(angle) * radius,
        },
      }
    })
  }, [entries])

  const stageSize = () => {
    const rect = stageRef.current?.getBoundingClientRect()
    return { width: rect?.width ?? 1, height: rect?.height ?? 1, left: rect?.left ?? 0, top: rect?.top ?? 0 }
  }

  const clampPan = (nx: number, ny: number, s: number) => {
    const { width, height } = stageSize()
    return [clamp(nx, width * (0.5 - s), width * 0.5), clamp(ny, height * (0.5 - s), height * 0.5)] as const
  }

  const setView = (nextScale: number, nextX: number, nextY: number, animated: boolean) => {
    const s = clamp(nextScale, MIN_SCALE, MAX_SCALE)
    const [cx, cy] = s === MIN_SCALE ? new Array(2).fill(0) : clampPan(nextX, nextY, s)
    if (animated) {
      animate(scale, s, SPRING)
      animate(x, cx, SPRING)
      animate(y, cy, SPRING)
    } else {
      scale.set(s)
      x.set(cx)
      y.set(cy)
    }
  }

  const zoomAt = (factor: number, point: Point, animated: boolean) => {
    const s = scale.get()
    const next = clamp(s * factor, MIN_SCALE, MAX_SCALE)
    const ratio = next / s
    setView(next, point.x - (point.x - x.get()) * ratio, point.y - (point.y - y.get()) * ratio, animated)
  }

  const zoomAtCenter = (factor: number) => {
    const { width, height } = stageSize()
    zoomAt(factor, { x: width / 2, y: height / 2 }, true)
  }

  const localPoint = (clientX: number, clientY: number): Point => {
    const { left, top } = stageSize()
    return { x: clientX - left, y: clientY - top }
  }

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0022))
      zoomAt(factor, localPoint(event.clientX, event.clientY), false)
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const activePositioned =
    positionedEntries.find((item) => item.entry.id === activeEntry.id)?.coords ?? getEntryCoords(activeEntry)

  useEffect(() => {
    const s = Math.max(scale.get(), 2.2)
    const { width, height } = stageSize()
    setView(
      s,
      width / 2 - (activePositioned.x / MAP_WIDTH) * width * s,
      height / 2 - (activePositioned.y / MAP_HEIGHT) * height * s,
      true,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEntry.id, hopKey])

  const startPinch = () => {
    const [a, b] = [...pointers.current.values()]
    gesture.current = {
      mode: 'pinch',
      startDist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      startMid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      startScale: scale.get(),
      originX: x.get(),
      originY: y.get(),
    }
  }

  const startPan = (pointerId: number, point: Point) => {
    gesture.current = { mode: 'pan', pointerId, start: point, originX: x.get(), originY: y.get(), moved: false }
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    x.stop()
    y.stop()
    scale.stop()
    const point = localPoint(event.clientX, event.clientY)
    pointers.current.set(event.pointerId, point)
    if (pointers.current.size === 1) startPan(event.pointerId, point)
    else if (pointers.current.size === 2) {
      for (const id of pointers.current.keys()) viewportRef.current?.setPointerCapture(id)
      startPinch()
    }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    const point = localPoint(event.clientX, event.clientY)
    pointers.current.set(event.pointerId, point)
    const current = gesture.current
    if (!current) return

    if (current.mode === 'pan' && current.pointerId === event.pointerId) {
      const dx = point.x - current.start.x
      const dy = point.y - current.start.y
      if (!current.moved) {
        if (Math.hypot(dx, dy) < 5) return
        current.moved = true
        viewportRef.current?.setPointerCapture(event.pointerId)
      }
      const [nx, ny] = clampPan(current.originX + dx, current.originY + dy, scale.get())
      x.set(nx)
      y.set(ny)
    } else if (current.mode === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const next = clamp(current.startScale * (dist / current.startDist), MIN_SCALE, MAX_SCALE)
      const ratio = next / current.startScale
      const nx = mid.x - (current.startMid.x - current.originX) * ratio
      const ny = mid.y - (current.startMid.y - current.originY) * ratio
      const [cx, cy] = clampPan(nx, ny, next)
      scale.set(next)
      x.set(cx)
      y.set(cy)
    }
  }

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size === 1) {
      const [[id, point]] = [...pointers.current.entries()]
      startPan(id, point)
      if (gesture.current?.mode === 'pan') gesture.current.moved = true
    } else if (pointers.current.size === 0) {
      gesture.current = null
      if (scale.get() < 1.02) setView(1, 0, 0, true)
    }
  }

  const shortLabel = (entry: DiaryEntry) => {
    if (!entry.spot) return entry.place
    const mainSpot = entry.spot.split(/[·・,，/]/).at(0)?.trim()
    return mainSpot || entry.place
  }

  const pinPlaceObj = {
    name: shortLabel(activeEntry),
    x: activePositioned.x,
    y: activePositioned.y,
  }

  return (
    <div
      ref={viewportRef}
      className="relative h-full w-full cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
      style={{ containerType: 'size' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDoubleClick={(event) => zoomAt(1.8, localPoint(event.clientX, event.clientY), true)}
      role="application"
      aria-label="广东省饼干地图，可拖动与缩放"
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
            <CookieProvinceSvg
              visitedRegions={visitedRegions}
              activeRegion={hasSelectedCard ? regionOf(activeEntry.place) : null}
              onSelectEntry={onSelectEntry}
            />

            {positionedEntries.map(({ entry, coords }) => {
              const isActive = hasSelectedCard && entry.id === activeEntry.id
              return (
                <motion.div
                  key={entry.id}
                  className={cn('absolute h-0 w-0', isActive ? 'z-20' : 'z-10')}
                  style={{
                    left: `${(coords.x / MAP_WIDTH) * 100}%`,
                    top: `${(coords.y / MAP_HEIGHT) * 100}%`,
                    scale: inverseScale,
                    originX: 0,
                    originY: 0,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectEntry(entry.id)}
                    onPointerDown={(event) => event.stopPropagation()}
                    className="group absolute left-0 top-0 flex -translate-x-1/2 translate-y-1 flex-col items-center gap-0.5 focus-visible:outline-none"
                    aria-label={`查看${entry.spot || entry.place}的日记`}
                  >
                    <span
                      className={cn(
                        'relative block size-3.5 rounded-full border-2 border-cream bg-choco shadow-[0_2px_0_#3b2012,0_3px_6px_rgba(60,30,10,0.4)] transition-transform group-hover:scale-125 group-focus-visible:ring-4 group-focus-visible:ring-berry/60',
                        isActive && 'scale-125 bg-berry',
                      )}
                    >
                      <span className="absolute left-0.5 top-0.5 size-1 rounded-full bg-white/50" />
                    </span>
                    <span
                      className={cn(
                        'max-w-[96px] truncate whitespace-nowrap rounded-full px-2 py-0.5 font-display text-[11px] text-choco transition-transform group-hover:-translate-y-0.5',
                        isActive ? 'strawberry-icing text-white' : 'icing opacity-95',
                      )}
                    >
                      {shortLabel(entry)}
                    </span>
                  </button>
                </motion.div>
              )
            })}

            <StrawberryPin place={pinPlaceObj} city={activeEntry.place} hopKey={hopKey} inverseScale={inverseScale} />
          </motion.div>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 flex flex-col gap-2.5" onPointerDown={(e) => e.stopPropagation()}>
        <MapControl label="放大" onClick={() => zoomAtCenter(1.6)}>
          <Plus className="size-4" />
        </MapControl>
        <MapControl label="缩小" onClick={() => zoomAtCenter(1 / 1.6)}>
          <Minus className="size-4" />
        </MapControl>
        <MapControl label="重置视角" onClick={() => setView(1, 0, 0, true)}>
          <LocateFixed className="size-4" />
        </MapControl>
      </div>
      <p className="pointer-events-none absolute bottom-3 right-3 hidden rounded-full bg-cream/80 px-3 py-1 text-xs text-muted-foreground sm:block">
        滚轮或双指缩放查看商场点位 · 拖动查看
      </p>
    </div>
  )
}

function MapControl({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/50"
    >
      {children}
    </button>
  )
}

const THICKNESS = Array.from({ length: 9 }, (_, i) => 9 - i)

function CookieProvinceSvg({
  visitedRegions,
  activeRegion,
  onSelectEntry,
}: {
  visitedRegions: Map<string, string>
  activeRegion: string | null
  onSelectEntry: (id: string) => void
}) {
  return (
    <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <g id="gd-shape">
          {MAP_REGIONS.map((region) => (
            <path key={region.name} d={region.d} />
          ))}
        </g>
        <linearGradient id="dough-top" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#f8dcad" />
          <stop offset="1" stopColor="#e8b676" />
        </linearGradient>
        <linearGradient id="dough-baked" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#efc283" />
          <stop offset="1" stopColor="#d3924c" />
        </linearGradient>
        <linearGradient id="dough-active" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#ffd0d7" />
          <stop offset="1" stopColor="#f08aa0" />
        </linearGradient>
        <pattern id="speckle" width="46" height="46" patternUnits="userSpaceOnUse">
          <circle cx="7" cy="9" r="1.4" fill="#a8652f" opacity="0.35" />
          <circle cx="31" cy="5" r="0.9" fill="#a8652f" opacity="0.3" />
          <circle cx="22" cy="27" r="1.6" fill="#8f5326" opacity="0.28" />
          <circle cx="40" cy="36" r="1.1" fill="#a8652f" opacity="0.32" />
          <circle cx="11" cy="38" r="0.8" fill="#fff4de" opacity="0.7" />
          <circle cx="36" cy="19" r="0.9" fill="#fff4de" opacity="0.6" />
        </pattern>
        <filter id="ground-shadow" x="-10%" y="-10%" width="120%" height="130%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id="puffy" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="blur" />
          <feSpecularLighting
            in="blur"
            surfaceScale="5"
            specularConstant="0.75"
            specularExponent="16"
            lightingColor="#fff4e2"
            result="spec"
          >
            <fePointLight x="250" y="-250" z="420" />
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
          <feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="0" />
        </filter>
      </defs>

      <use href="#gd-shape" fill="#6b3a1c" opacity="0.32" transform="translate(10 22)" filter="url(#ground-shadow)" />
      {THICKNESS.map((offset) => (
        <use
          key={offset}
          href="#gd-shape"
          transform={`translate(0 ${offset})`}
          fill={offset > 6 ? '#9a5a28' : '#b8763c'}
          stroke={offset > 6 ? '#9a5a28' : '#b8763c'}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      ))}

      <g filter="url(#puffy)">
        {MAP_REGIONS.map((region) => {
          const entryId = visitedRegions.get(region.name)
          const isActive = region.name === activeRegion
          return (
            <path
              key={region.name}
              d={region.d}
              fill={isActive ? 'url(#dough-active)' : entryId ? 'url(#dough-baked)' : 'url(#dough-top)'}
              stroke="#fff3dd"
              strokeWidth="2.6"
              strokeLinejoin="round"
              className={cn(
                'transition-[fill] duration-500',
                entryId && 'cursor-pointer hover:brightness-105',
              )}
              onClick={entryId ? () => onSelectEntry(entryId) : undefined}
            >
              <title>{region.name}</title>
            </path>
          )
        })}
        <use href="#gd-shape" fill="url(#speckle)" pointerEvents="none" />
      </g>

      <g pointerEvents="none" className="font-display">
        {PLACES.filter((place) => MAP_REGIONS.some((region) => region.name === place.name)).map((place) =>
          visitedRegions.has(place.name) ? null : (
            <text
              key={place.name}
              x={place.x}
              y={place.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="15"
              fill="#8a5432"
              opacity="0.6"
            >
              {place.name}
            </text>
          ),
        )}
      </g>
    </svg>
  )
}
