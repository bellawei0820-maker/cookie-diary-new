'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { Photo } from '@/lib/diary'

type PhotoLightboxProps = {
  photos: Photo[]
  index: number | null
  onIndexChange: (index: number | null) => void
}

export function PhotoLightbox({ photos, index, onIndexChange }: PhotoLightboxProps) {
  const isOpen = index !== null && photos[index] !== undefined
  const photo = isOpen ? photos[index] : null

  useEffect(() => {
    if (!isOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onIndexChange(null)
      if (event.key === 'ArrowRight') onIndexChange(((index ?? 0) + 1) % photos.length)
      if (event.key === 'ArrowLeft') onIndexChange(((index ?? 0) - 1 + photos.length) % photos.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, index, photos.length, onIndexChange])

  return (
    <AnimatePresence>
      {photo && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="照片预览"
          className="fixed inset-0 z-50 flex items-center justify-center bg-choco/60 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => onIndexChange(null)}
        >
          <motion.figure
            key={photo.src + index}
            className="icing relative max-w-3xl rounded-[2rem] p-3 pb-4"
            initial={{ scale: 0.85, y: 30, rotate: -2 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            exit={{ scale: 0.9, y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={photo.src || '/placeholder.svg'}
              alt={photo.caption || '日记照片'}
              className="max-h-[70dvh] w-auto max-w-full rounded-3xl object-contain"
            />
            {photo.caption && (
              <figcaption className="mt-3 text-center font-display text-base text-choco">{photo.caption}</figcaption>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => onIndexChange(null)}
              aria-label="关闭预览"
              className="cookie cookie-press absolute -right-2 -top-2 flex size-10 items-center justify-center rounded-full text-choco focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/50"
            >
              <X className="size-5" />
            </button>
            {photos.length > 1 && (
              <div className="mt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onIndexChange(((index ?? 0) - 1 + photos.length) % photos.length)}
                  aria-label="上一张"
                  className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-sm text-muted-foreground">
                  {(index ?? 0) + 1} / {photos.length}
                </span>
                <button
                  type="button"
                  onClick={() => onIndexChange(((index ?? 0) + 1) % photos.length)}
                  aria-label="下一张"
                  className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            )}
          </motion.figure>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
