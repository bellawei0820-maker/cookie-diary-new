'use client'

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { animate, motion, useMotionValue } from 'framer-motion'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { MAP_HEIGHT, MAP_REGIONS, MAP_WIDTH, PLACES, getEntryCoords, regionOf, type DiaryEntry } from '@/lib/diary'

type CookieMapProps = {
  entries: DiaryEntry[]
  activeEntry?: DiaryEntry
  hopKey: string
  hasSelectedCard?: boolean
  onSelectEntry: (id: string) => void
}

const MIN_ZOOM = 0.85
const MAX_ZOOM = 12

export function CookieMap({ entries, activeEntry, hopKey, hasSelectedCard = true, onSelectEntry }: CookieMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const zoom = useMotionValue(1.55)
  const panX = useMotionValue(0)
  const panY = useMotionValue(0)
  const [zoomText, setZoomText] = useState(1.55)

  const dragOrigin = useRef<{ x: number; y: number } | null>(null)
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null)

  const pinScale = 1 / Math.pow(Math.max(0.85, zoomText), 0.82)
  const activeRegion = activeEntry && hasSelectedCard ? regionOf(activeEntry.place || '') : ''

  const entryList = useMemo(() => {
    return entries.map((entry) => {
      const base = getEntryCoords(entry)
      return {
        entry,
        x: base.x,
        y: base.y,
        isHome: Boolean(entry.isHome),
        label: entry.isHome ? entry.spot || '悠享居' : entry.spot || entry.place,
      }
    })
  }, [entries])

  const clampPan = (nx: number, ny: number, z: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return { x: nx, y: ny }
    const limitX = Math.max(80, rect.width * (z - 0.5))
    const limitY = Math.max(80, rect.height * (z - 0.5))
    return {
      x: Math.max(-limitX, Math.min(limitX, nx)),
      y: Math.max(-limitY, Math.min(limitY, ny)),
    }
  }

  const focusPoint = (mapX: number, mapY: number, targetZoom: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const scaleX = rect.width / MAP_WIDTH
    const scaleY = rect.height / MAP_HEIGHT
    const rawX = (MAP_WIDTH / 2 - mapX) * scaleX * targetZoom
    const rawY = (MAP_HEIGHT / 2 - mapY) * scaleY * targetZoom
    const clamped = clampPan(rawX, rawY, targetZoom)
    animate(zoom, targetZoom, { type: 'spring', stiffness: 180, damping: 24 })
    animate(panX, clamped.x, { type: 'spring', stiffness: 180, damping: 24 })
    animate(panY, clamped.y, { type: 'spring', stiffness: 180, damping: 24 })
    setZoomText(targetZoom)
  }

  useEffect(() => {
    if (activeEntry && hasSelectedCard) {
      const target = getEntryCoords(activeEntry)
      const nextZoom = Math.max(zoom.get(), 3.2)
      focusPoint(target.x, target.y, nextZoom)
    } else {
      focusPoint(495, 375, 1.55)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEntry?.id, hasSelectedCard])

  const setZoomSmooth = (nextZ: number) => {
    const clampedZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZ.toFixed(2))))
    const ratio = clampedZ / zoom.get()
    const clampedP = clampPan(panX.get() * ratio, panY.get() * ratio, clampedZ)
    animate(zoom, clampedZ, { duration: 0.22 })
    animate(panX, clampedP.x, { duration: 0.22 })
    animate(panY, clampedP.y, { duration: 0.22 })
    setZoomText(clampedZ)
  }

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.25 : 0.8
    const clampedZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom.get() * factor))
    const ratio = clampedZ / zoom.get()
    const clampedP = clampPan(panX.get() * ratio, panY.get() * ratio, clampedZ)
    zoom.set(clampedZ)
    panX.set(clampedP.x)
    panY.set(clampedP.y)
    setZoomText(clampedZ)
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    dragOrigin.current = { x: e.clientX - panX.get(), y: e.clientY - panY.get() }
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragOrigin.current) return
    const clamped = clampPan(e.clientX - dragOrigin.current.x, e.clientY - dragOrigin.current.y, zoom.get())
    panX.set(clamped.x)
    panY.set(clamped.y)
  }

  const handlePointerUp = () => {
    dragOrigin.current = null
  }

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      dragOrigin.current = null
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      pinchStart.current = { dist: Math.hypot(dx, dy), zoom: zoom.get() }
    }
  }

  const handleTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStart.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const dist = Math.hypot(dx, dy)
      const nextZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchStart.current.zoom * (dist / pinchStart.current.dist)))
      const ratio = nextZ / zoom.get()
      const clampedP = clampPan(panX.get() * ratio, panY.get() * ratio, nextZ)
      zoom.set(nextZ)
      panX.set(clampedP.x)
      panY.set(clampedP.y)
      setZoomText(nextZ)
    }
  }

  const handleTouchEnd = () => {
    pinchStart.current = null
  }

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative h-full w-full cursor-grab overflow-hidden rounded-[2rem] border-2 border-[#ebd0a8] bg-[#f8ebd5] shadow-[inset_0_3px_12px_rgba(140,84,40,0.12)] active:cursor-grabbing select-none touch-none"
    >
      <motion.div
        style={{ x: panX, y: panY, scale: zoom }}
        className="relative h-full w-full origin-center will-change-transform"
      >
        <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <pattern id="cookie-crumbs" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="5" r="1.1" fill="#c98b4e" opacity="0.28" />
              <circle cx="12" cy="11" r="0.9" fill="#a86a32" opacity="0.24" />
              <circle cx="9" cy="3" r="0.7" fill="#fff2d6" opacity="0.5" />
            </pattern>
            <filter id="cookie-extrude" x="-6%" y="-6%" width="112%" height="116%">
              <feDropShadow dx="0" dy="5" stdDeviation="2.5" floodColor="#b87438" floodOpacity="0.45" />
              <feDropShadow dx="0" dy="2" stdDeviation="0.8" floodColor="#784218" floodOpacity="0.55" />
            </filter>
          </defs>

          <g filter="url(#cookie-extrude)">
            {MAP_REGIONS.map((region) => {
              const isSelected = region.name === activeRegion
              return (
                <g key={region.name}>
                  <path
                    d={region.d}
                    fill={isSelected ? '#f28fa3' : '#f1c688'}
                    stroke="#fff3dd"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <path d={region.d} fill="url(#cookie-crumbs)" pointerEvents="none" />
                </g>
              )
            })}
          </g>

          {PLACES.map((place) => (
            <text
              key={place.name}
              x={place.x}
              y={place.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="11"
              fill="#7c4724"
              opacity="0.55"
              pointerEvents="none"
              className="font-display"
            >
              {place.name}
            </text>
          ))}
        </svg>

        {entryList.map(({ entry, x, y, isHome, label }) => {
          const isCurrent = Boolean(hasSelectedCard && activeEntry?.id === entry.id)

          return (
            <div
              key={entry.id}
              style={{ left: `${(x / MAP_WIDTH) * 100}%`, top: `${(y / MAP_HEIGHT) * 100}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              <div style={{ transform: `scale(${pinScale})` }} className="origin-center">
                <motion.button
                  key={isCurrent ? `active-${hopKey}` : `idle-${entry.id}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelectEntry(entry.id)
                  }}
                  aria-label={`查看 ${entry.date} ${label}`}
                  initial={isCurrent ? { y: 0, scale: 1 } : false}
                  animate={isCurrent ? { y: [0, -14, 0, -5, 0], scale: [1, 1.15, 1] } : { y: 0, scale: 1 }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  className="group relative flex flex-col items-center focus-visible:outline-none"
                >
                  {isCurrent ? (
                    <>
                      <span className="absolute -inset-2.5 rounded-full bg-berry/30 blur-[3px]" aria-hidden="true" />
                      <span className="relative flex size-7 items-center justify-center rounded-full border-2 border-white bg-gradient-to-b from-[#d9914c] to-[#8f4c1c] shadow-[0_3px_0_#592d0e,0_5px_12px_rgba(95,45,10,0.4)]">
                        <span className="size-1.5 rounded-full bg-berry" />
                      </span>
                      <span className="mt-1 whitespace-nowrap rounded-full border border-white/90 bg-berry px-2.5 py-0.5 font-display text-[11px] text-white shadow-sm">
                        {isHome ? `🏠 ${label}` : label}
                      </span>
                    </>
                  ) : (
                    <span
                      title={`${entry.date} · ${label}`}
                      className="block size-3 rounded-full border border-[#d6b180]/40 bg-[#c99559]/25 transition-all hover:scale-150 hover:bg-[#c99559]/75"
                    />
                  )}
                </motion.button>
              </div>
            </div>
          )
        })}
      </motion.div>

      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 z-20 flex flex-col gap-1.5"
      >
        <button
          type="button"
          onClick={() => setZoomSmooth(zoomText * 1.45)}
          aria-label="放大地图"
          className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco shadow-md"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoomSmooth(zoomText * 0.7)}
          aria-label="缩小地图"
          className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco shadow-md"
        >
          <Minus className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeEntry && hasSelectedCard) {
              const target = getEntryCoords(activeEntry)
              focusPoint(target.x, target.y, 3.2)
            } else {
              focusPoint(495, 375, 1.55)
            }
          }}
          aria-label="居中定位"
          className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-berry shadow-md"
        >
          <LocateFixed className="size-4" />
        </button>
      </div>
    </div>
  )
}
