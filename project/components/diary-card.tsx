'use client'

import { CalendarHeart, Home, MapPin, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { formatDate, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type DiaryCardProps = {
  date: string
  entry?: DiaryEntry
  onClose: () => void
  onOpenPhoto: (photos: Photo[], index: number) => void
  onCreate: (date: string) => void
  onDelete: (entry: DiaryEntry) => void
}

export function DiaryCard({ date, entry, onClose, onOpenPhoto, onCreate, onDelete }: DiaryCardProps) {
  if (!entry) {
    return (
      <article className="icing relative flex h-full flex-col justify-between rounded-[2rem] p-6">
        <button type="button" onClick={onClose} aria-label="收起卡片" className="cookie cookie-press absolute right-4 top-4 flex size-9 items-center justify-center rounded-full text-choco">
          <X className="size-4" aria-hidden="true" />
        </button>
        <div className="my-auto flex flex-col items-center gap-3 text-center">
          <span className="strawberry-icing flex size-14 items-center justify-center rounded-full text-white">
            <Sparkles className="size-7" aria-hidden="true" />
          </span>
          <h2 className="font-display text-xl text-choco">欢迎来到我们的情侣日记</h2>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            专属焦糖曲奇地图已经准备好啦！点击下方按钮，记下我们走过的每座城与宅家日常吧。
          </p>
          <button
            type="button"
            onClick={() => onCreate(date)}
            className="strawberry-icing cookie-press mt-2 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-display text-sm text-white"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>写下第一篇随手记</span>
          </button>
        </div>
      </article>
    )
  }

  const allPhotos: Photo[] = [...(entry.foods ?? []), ...(entry.fun ?? [])].filter((p) => Boolean(p?.src))
  const displayTitle = entry.isHome ? entry.spot || '悠享居' : entry.spot || entry.place
  const hasNote = Boolean(entry.note && entry.note.trim())

  return (
    <article aria-label={`${entry.date} ${displayTitle} 随手记`} className="icing flex h-full min-h-0 flex-col overflow-hidden rounded-[2rem]">
      <header className="flex items-start gap-3 border-b-2 border-dashed border-[#ecd2ad] px-5 pb-3.5 pt-5">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fde5d8] px-2.5 py-0.5 font-display text-xs text-berry">
              <CalendarHeart className="size-3.5" aria-hidden="true" />
              {formatDate(entry.date)}
            </span>
            {entry.isHome ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 font-display text-xs text-orange-700">
                <Home className="size-3" aria-hidden="true" />
                在家日常
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#faecd4] px-2.5 py-0.5 font-display text-xs text-caramel">
                <MapPin className="size-3" aria-hidden="true" />
                {entry.place}
              </span>
            )}
          </div>
          <h2 className="font-display text-xl leading-snug text-choco sm:text-2xl">{displayTitle}</h2>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onDelete(entry)}
            aria-label="删除这条记录"
            title="删除这条记录"
            className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-caramel hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="收起卡片"
            className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 [scrollbar-gutter:stable]">
        {allPhotos.length > 0 && (
          <section aria-label="相册" className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm text-caramel">📸 相册 ({allPhotos.length}张)</h3>
              <span className="text-[11px] text-muted-foreground">点击查看大图</span>
            </div>
            <div className={cn('grid gap-2.5', allPhotos.length === 1 ? 'grid-cols-1' : allPhotos.length <= 4 ? 'grid-cols-2' : 'grid-cols-3')}>
              {allPhotos.map((photo, index) => (
                <button
                  key={`${photo.src.slice(0, 24)}-${index}`}
                  type="button"
                  onClick={() => onOpenPhoto(allPhotos, index)}
                  className="group relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-[#f1d9b5] bg-[#f8ebd5] text-left shadow-[0_3px_0_#d7b07a] transition hover:-translate-y-0.5"
                >
                  <img src={photo.src} alt={photo.caption || `照片 ${index + 1}`} className="size-full object-cover transition duration-300 group-hover:scale-105" />
                </button>
              ))}
            </div>
          </section>
        )}

        {hasNote && (
          <section aria-label="随手记" className="rounded-2xl border-2 border-[#eed3ab] bg-[#fff8ec] px-4 py-3.5 shadow-[inset_0_2px_4px_rgba(180,120,60,0.08)]">
            <p className="mb-1 font-display text-xs text-caramel">✍️ 随手记</p>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-choco">{entry.note}</p>
          </section>
        )}
      </div>
    </article>
  )
}
