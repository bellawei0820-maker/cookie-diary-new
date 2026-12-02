'use client'

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react'
import { type Photo } from '@/lib/diary'

type PhotoLightboxProps = {
  photos: Photo[]
  index: number | null
  onIndexChange: (index: number | null) => void
}

export function PhotoLightbox({ photos, index, onIndexChange }: PhotoLightboxProps) {
  const isOpen = index !== null && photos[index] !== undefined
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const dragStart = useRef<{ x: number; y: number } | null>(null)
  const pinchStartDist = useRef<number | null>(null)
  const pinchStartScale = useRef(1)

  const resetZoom = () => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
  }

  useEffect(() => {
    resetZoom()
  }, [index])

  useEffect(() => {
    if (!isOpen || index === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onIndexChange(null)
      if (e.key === 'ArrowLeft') onIndexChange((index - 1 + photos.length) % photos.length)
      if (e.key === 'ArrowRight') onIndexChange((index + 1) % photos.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, index, photos.length, onIndexChange])

  const clampScale = (next: number) => Math.max(1, Math.min(5, Number(next.toFixed(2))))

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const next = clampScale(scale + (e.deltaY < 0 ? 0.35 : -0.35))
    setScale(next)
    if (next === 1) setOffset({ x: 0, y: 0 })
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (scale <= 1) return
    e.stopPropagation()
    dragStart.current = { x: e.clientX - offset.x, y: e.clientY - offset.y }
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart.current || scale <= 1) return
    setOffset({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y })
  }

  const handlePointerUp = () => {
    dragStart.current = null
  }

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      pinchStartDist.current = Math.hypot(dx, dy)
      pinchStartScale.current = scale
    }
  }

  const handleTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDist.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const dist = Math.hypot(dx, dy)
      const next = clampScale(pinchStartScale.current * (dist / pinchStartDist.current))
      setScale(next)
      if (next === 1) setOffset({ x: 0, y: 0 })
    }
  }

  const handleTouchEnd = () => {
    pinchStartDist.current = null
  }

  return (
    <AnimatePresence>
      {isOpen && index !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="照片大图预览"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-sm select-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => onIndexChange(null)}
        >
          {/* 顶部缩放与关闭工具栏 */}
          <div
            className="absolute left-4 right-4 top-4 z-20 flex items-center justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs text-white/90 backdrop-blur-md">
              {index + 1} / {photos.length} · {Math.round(scale * 100)}%
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = clampScale(scale - 0.5)
                  setScale(next)
                  if (next === 1) setOffset({ x: 0, y: 0 })
                }}
                aria-label="缩小"
                className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <ZoomOut className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setScale((s) => clampScale(s + 0.5))}
                aria-label="放大"
                className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <ZoomIn className="size-4" />
              </button>
              {scale > 1 && (
                <button
                  type="button"
                  onClick={resetZoom}
                  aria-label="恢复原大小"
                  className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                >
                  <RotateCcw className="size-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onIndexChange(null)}
                aria-label="关闭大图"
                className="flex size-9 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>

          {/* 左右切换按钮 */}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onIndexChange((index - 1 + photos.length) % photos.length)
                }}
                aria-label="上一张"
                className="absolute left-3 top-1/2 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30 sm:left-5"
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onIndexChange((index + 1) % photos.length)
                }}
                aria-label="下一张"
                className="absolute right-3 top-1/2 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30 sm:right-5"
              >
                <ChevronRight className="size-6" />
              </button>
            </>
          )}

          {/* 支持双指缩放、滚轮无级缩放、双击放大与拖拽平移的图片容器 */}
          <div
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={() => (scale > 1 ? resetZoom() : setScale(2.4))}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="flex max-h-[82dvh] max-w-[92vw] touch-none items-center justify-center overflow-visible"
            style={{ cursor: scale > 1 ? 'grab' : 'zoom-in' }}
          >
            <img
              src={photos[index].src}
              alt={photos[index].caption || `照片 ${index + 1}`}
              draggable={false}
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
                transition: dragStart.current || pinchStartDist.current ? 'none' : 'transform 0.16s ease-out',
              }}
              className="max-h-[82dvh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
            />
          </div>

          <p className="pointer-events-none absolute bottom-4 text-center text-xs text-white/60">
            手机双指捏合 · 电脑滚轮或双击照片可无级放大看细节
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
