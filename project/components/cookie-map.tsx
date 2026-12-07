'use client'

import { useEffect, useRef } from 'react'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { type DiaryEntry } from '@/lib/diary'

type CookieMapProps = {
  entries: DiaryEntry[]
  activeEntry?: DiaryEntry
  hopKey: string
  hasSelectedCard?: boolean
  onSelectEntry: (id: string) => void
}

const AMAP_JS_KEY = 'ea7e300bc2ecf11e1c5cde5b33dbbb7f'
const AMAP_SECURITY_CODE = '6942ebac1605b6e82190648f7d8a3d4b'

function resolveEntryLngLat(entry: DiaryEntry): [number, number] {
  if (typeof entry.x === 'number' && typeof entry.y === 'number') {
    if (entry.x > 70 && entry.x < 140 && entry.y > 15 && entry.y < 55) {
      return [entry.x, entry.y]
    }
    const lng = 113.2644 + (entry.x - 466) / 95
    const lat = 23.1291 + (352 - entry.y) / 105
    return [Number(lng.toFixed(6)), Number(lat.toFixed(6))]
  }
  if (entry.isHome) return [113.2498, 23.1922]
  if (entry.place.includes('佛山') || entry.place.includes('顺德')) return [113.1214, 23.0215]
  if (entry.place.includes('深圳')) return [114.0579, 22.5431]
  if (entry.place.includes('珠海')) return [113.5767, 22.2707]
  if (entry.place.includes('汕头')) return [116.6819, 23.3541]
  return [113.2644, 23.1291]
}

declare global {
  interface Window {
    _AMapSecurityConfig?: { securityJsCode: string }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    AMap?: any
  }
}

export function CookieMap({ entries, activeEntry, hasSelectedCard = true, onSelectEntry }: CookieMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersRef = useRef<any[]>([])
  const onSelectRef = useRef(onSelectEntry)
  onSelectRef.current = onSelectEntry

  useEffect(() => {
    let cancelled = false

    const initMap = () => {
      if (cancelled || !mapContainerRef.current || !window.AMap) return
      if (mapInstanceRef.current) return

      const initialCenter = activeEntry && hasSelectedCard ? resolveEntryLngLat(activeEntry) : [113.2644, 23.155]
      const initialZoom = 12

      window.AMap.plugin(['AMap.DistrictSearch'], () => {
        if (cancelled || !mapContainerRef.current || mapInstanceRef.current) return
        const district = new window.AMap.DistrictSearch({
          subdistrict: 0,
          extensions: 'all',
          level: 'country',
        })

        district.search('中国', (_status: string, result: { districtList?: { boundaries?: unknown[] }[] }) => {
          if (cancelled || !mapContainerRef.current || mapInstanceRef.current) return
          const bounds = result?.districtList?.[0]?.boundaries ?? []
          const mask = bounds.map((b) => [b])

          const map = new window.AMap.Map(mapContainerRef.current, {
            mask: mask.length > 0 ? mask : undefined,
            zoom: initialZoom,
            zooms: new Array(4, 19),
            center: initialCenter,
            dragEnable: true,
            zoomEnable: true,
            pinchEnable: true,
            doubleClickZoom: true,
            mapStyle: 'amap://styles/macaron',
            features: ['bg', 'road', 'building', 'point'],
            viewMode: '2D',
          })

          for (const b of bounds) {
            new window.AMap.Polygon({
              path: b,
              strokeColor: '#e2b583',
              strokeWeight: 1,
              strokeOpacity: 0.45,
              fillOpacity: 0,
              bubble: true,
              map,
            })
          }

          mapInstanceRef.current = map
          renderMarkers()
        })
      })
    }

    if (window.AMap) {
      initMap()
    } else {
      window._AMapSecurityConfig = { securityJsCode: AMAP_SECURITY_CODE }
      const existing = document.getElementById('amap-js-sdk') as HTMLScriptElement | null
      if (existing) {
        existing.addEventListener('load', initMap)
      } else {
        const script = document.createElement('script')
        script.id = 'amap-js-sdk'
        const host = ['webapi', 'amap', 'com'].join('.')
        script.src = `https://${host}/maps?v=2.0&key=${AMAP_JS_KEY}`
        script.async = true
        script.onload = initMap
        document.head.appendChild(script)
      }
    }

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const renderMarkers = () => {
    const map = mapInstanceRef.current
    const AMap = window.AMap
    if (!map || !AMap) return

    if (markersRef.current.length > 0) {
      map.remove(markersRef.current)
      markersRef.current = []
    }

    const homeSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`

    for (const entry of entries) {
      const [lng, lat] = resolveEntryLngLat(entry)
      const isCurrent = Boolean(hasSelectedCard && activeEntry?.id === entry.id)
      const label = entry.isHome ? entry.spot || '悠享居' : entry.spot || entry.place
      const safeLabel = label.replace(/[<>&"']/g, '')

      let html = ''
      if (isCurrent) {
        html = `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;border:2.5px solid #fff;background:${entry.isHome ? 'linear-gradient(180deg,#fb923c,#ea580c)' : 'linear-gradient(180deg,#e09b56,#8f4c1c)'};box-shadow:0 3px 0 #592d0e,0 6px 14px rgba(95,45,10,0.45);">
            ${entry.isHome ? homeSvg : '<span style="width:8px;height:8px;border-radius:9999px;background:#e85874;"></span>'}
          </div>
          <span style="margin-top:4px;white-space:nowrap;border-radius:9999px;border:1.5px solid rgba(255,255,255,0.95);background:#e85874;padding:2px 9px;font-size:11px;font-weight:600;color:#fff;box-shadow:0 2px 6px rgba(180,60,80,0.35);">
            ${entry.isHome ? '🏠 ' : ''}${safeLabel}
          </span>
        </div>`
      } else if (entry.isHome) {
        html = `<div title="${entry.date} · ${safeLabel}" style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:9999px;border:2px solid rgba(255,255,255,0.92);background:rgba(249,115,22,0.78);box-shadow:0 2px 6px rgba(154,52,18,0.32);transform:translate(-50%,-50%);cursor:pointer;">${homeSvg}</div>`
      } else {
        html = `<div title="${entry.date} · ${safeLabel}" style="width:14px;height:14px;border-radius:9999px;border:2px solid rgba(255,255,255,0.85);background:rgba(198,131,66,0.62);box-shadow:0 1px 4px rgba(120,66,24,0.28);transform:translate(-50%,-50%);cursor:pointer;"></div>`
      }

      const marker = new AMap.Marker({
        position: [lng, lat],
        content: html,
        offset: new AMap.Pixel(0, 0),
        zIndex: isCurrent ? 200 : entry.isHome ? 90 : 50,
      })

      marker.on('click', () => {
        onSelectRef.current(entry.id)
      })
      markersRef.current.push(marker)
    }

    if (markersRef.current.length > 0) {
      map.add(markersRef.current)
    }
  }

  useEffect(() => {
    renderMarkers()
    const map = mapInstanceRef.current
    if (!map) return

    if (activeEntry && hasSelectedCard) {
      const [lng, lat] = resolveEntryLngLat(activeEntry)
      map.setZoomAndCenter(12, [lng, lat], false, 450)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, activeEntry?.id, hasSelectedCard])

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[2rem] border-4 border-[#e5c291] bg-[#f8ebd5] shadow-[0_6px_0_#cfa36b,inset_0_2px_10px_rgba(140,84,40,0.15)]">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        style={{ filter: 'sepia(0.32) saturate(1.22) hue-rotate(-8deg) brightness(1.01)' }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 opacity-35"
        style={{
          backgroundImage:
            'radial-gradient(#c98b4e 0.85px, transparent 0.85px), radial-gradient(#fff6e5 0.85px, transparent 0.85px)',
          backgroundSize: '20px 20px',
          backgroundPosition: '0 0, 10px 10px',
        }}
      />

      <style jsx global>{`
        .amap-logo, .amap-copyright { opacity: 0.2 !important; transform: scale(0.7); transform-origin: bottom left; }
      `}</style>

      <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => mapInstanceRef.current?.zoomIn()}
          aria-label="放大街道"
          className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco shadow-md"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => mapInstanceRef.current?.zoomOut()}
          aria-label="缩小地图"
          className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco shadow-md"
        >
          <Minus className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            const map = mapInstanceRef.current
            if (!map) return
            if (activeEntry && hasSelectedCard) {
              const [lng, lat] = resolveEntryLngLat(activeEntry)
              map.setZoomAndCenter(12, [lng, lat], false, 400)
            } else {
              map.setZoomAndCenter(12, [113.2644, 23.155], false, 400)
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
