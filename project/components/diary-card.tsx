'use client'

import { Home, MapPin, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { formatDate, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type DiaryCardProps = {
  date: string
  entry?: DiaryEntry
  onClose: () => void
  onOpenPhoto: (photos: Photo[], index: number) => void
  onCreate: (date: string) => void
  onEdit: (entry: DiaryEntry) => void
  onDelete: (entry: DiaryEntry) => void
}

export function DiaryCard({ date, entry, onClose, onOpenPhoto, onCreate, onEdit, onDelete }: DiaryCardProps) {
  if (!entry) {
    return (
      <article className="icing relative flex h-full flex-col justify-between rounded-[2rem] p-6">
        <span className="strawberry-icing absolute left-1/2 top-0 h-2.5 w-24 -translate-x-1/2 rounded-b-full opacity-90" aria-hidden="true" />
        <button type="button" onClick={onClose} aria-label="收起卡片" className="cookie cookie-press absolute right-4 top-4 flex size-8 items-center justify-center rounded-full text-choco">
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
  const spotName = entry.isHome ? entry.spot || '悠享居' : entry.spot || ''
  const hasNote = Boolean(entry.note && entry.note.trim())

  return (
    <article aria-label={`${entry.date} 随手记`} className="icing relative flex h-full min-h-0 flex-col overflow-hidden rounded-[2rem]">
      {/* 顶部粉色草莓糖霜小刘海 */}
      <span className="strawberry-icing pointer-events-none absolute left-1/2 top-0 z-10 h-2.5 w-28 -translate-x-1/2 rounded-b-full shadow-xs" aria-hidden="true" />

      {/* 紧凑一行：日期 + 精致小地点 + 编辑/删除/关闭 */}
      <header className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[#ecd2ad] px-4 pb-2.5 pt-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
          <h2 className="shrink-0 font-display text-base text-choco">
            {formatDate(entry.date)}
            {!entry.isHome && entry.place ? ` · ${entry.place}` : ''}
          </h2>
          <span className="inline-flex min-w-0 items-center gap-0.5 truncate text-xs text-caramel">
            {entry.isHome ? (
              <>
                <Home className="size-3 shrink-0 text-orange-500" aria-hidden="true" />
                <span className="truncate">{spotName}</span>
              </>
            ) : (
              <>
                <MapPin className="size-3 shrink-0 text-berry" aria-hidden="true" />
                <span className="truncate">{spotName || entry.place}</span>
              </>
            )}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(entry)}
            aria-label="编辑这条记录"
            title="编辑这条记录"
            className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-caramel hover:text-berry"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(entry)}
            aria-label="删除这条记录"
            title="删除这条记录"
            className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-caramel hover:text-destructive"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="收起卡片"
            className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 [scrollbar-gutter:stable]">
        {allPhotos.length > 0 && (
          <section aria-label="照片列表">
            <div className={cn('grid gap-2.5', allPhotos.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
              {allPhotos.map((photo, index) => (
                <div
                  key={`${photo.src.slice(0, 24)}-${index}`}
                  className="overflow-hidden rounded-2xl border-2 border-[#f1d9b5] bg-white p-1.5 shadow-[0_3px_0_#d7b07a] transition hover:-translate-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenPhoto(allPhotos, index)}
                    className="group relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#f8ebd5]"
                  >
                    <img
                      src={photo.src}
                      alt={photo.caption || `照片 ${index + 1}`}
                      className="size-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </button>
                  {photo.caption && (
                    <p className="mt-1 truncate px-1 text-center text-xs text-choco/90">{photo.caption}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {hasNote && (
          <section aria-label="随手记" className="rounded-2xl border-2 border-[#eed3ab] bg-[#fff8ec] px-3.5 py-2.5 shadow-[inset_0_2px_4px_rgba(180,120,60,0.08)]">
            <p className="mb-1 font-display text-xs text-caramel">✍️ 随手记</p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-choco">{entry.note}</p>
          </section>
        )}
      </div>
    </article>
  )
}
