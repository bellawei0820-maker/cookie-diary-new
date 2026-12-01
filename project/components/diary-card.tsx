'use client'

import { CookingPot, MapPin, Plus, Trash2, X } from 'lucide-react'
import { formatDate, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type DiaryCardProps = {
  date: string
  entry: DiaryEntry | undefined
  onClose: () => void
  onOpenPhoto: (photos: Photo[], index: number) => void
  onCreate: (date: string) => void
  onDelete: (entry: DiaryEntry) => void
}

export function DiaryCard({ date, entry, onClose, onOpenPhoto, onCreate, onDelete }: DiaryCardProps) {
  return (
    <article
      aria-labelledby="diary-card-title"
      className="icing relative flex max-h-full flex-col overflow-hidden rounded-[2rem]"
    >
      <span aria-hidden="true" className="absolute left-1/2 top-0 h-6 w-28 -translate-x-1/2 -translate-y-2 rotate-[-2deg] rounded-sm bg-berry/30" />

      <header className="flex items-start gap-3 border-b-2 border-dashed border-[#ecd2ad] px-5 pb-3 pt-5">
        <div className="min-w-0 flex-1">
          <h2 id="diary-card-title" className="font-display text-xl leading-snug text-choco sm:text-2xl">
            {formatDate(date)}
            {entry && <span className="text-caramel"> · {entry.place}</span>}
          </h2>
          {entry?.spot && (
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-3.5 shrink-0 text-berry" aria-hidden="true" />
              <span className="truncate">{entry.spot}</span>
            </p>
          )}
        </div>
        {entry && (
          <button
            type="button"
            onClick={() => onDelete(entry)}
            aria-label="删除这篇日记"
            title="删除这篇日记"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-destructive focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/40"
          >
            <Trash2 className="size-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="收起日记卡片"
          className="cookie cookie-press flex size-9 shrink-0 items-center justify-center rounded-full text-choco focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/50"
        >
          <X className="size-4" />
        </button>
      </header>

      {entry ? (
        <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-6 pt-4">
          <PhotoRail title="【🍜 今天吃的美食】" photos={entry.foods} tone="food" onOpen={onOpenPhoto} />
          <PhotoRail title="【🎡 打卡游玩】" photos={entry.fun} tone="fun" onOpen={onOpenPhoto} />
          <section aria-label="游玩心得">
            <h3 className="mb-1 font-display text-sm text-caramel">今日心得</h3>
            <p className="lined-paper whitespace-pre-wrap text-[15px] text-choco">{entry.note}</p>
          </section>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <span className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-[#e3c59b] bg-[#fdf3e2] text-caramel">
            <CookingPot className="size-7" aria-hidden="true" />
          </span>
          <p className="font-display text-lg text-choco">这一天的饼干还没有烤哦</p>
          <p className="text-sm text-muted-foreground">把今天的吃喝玩乐放进烤箱，留下一块香香的回忆吧。</p>
          <button
            type="button"
            onClick={() => onCreate(date)}
            className="strawberry-icing cookie-press mt-2 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-display text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/40"
          >
            <Plus className="size-4" aria-hidden="true" />
            为这天烤一块日记
          </button>
        </div>
      )}
    </article>
  )
}

function PhotoRail({
  title,
  photos,
  tone,
  onOpen,
}: {
  title: string
  photos: Photo[]
  tone: 'food' | 'fun'
  onOpen: (photos: Photo[], index: number) => void
}) {
  return (
    <section aria-label={title}>
      <h3
        className={cn(
          'mb-2 inline-flex rounded-full px-3 py-1 font-display text-sm',
          tone === 'food' ? 'bg-[#fde3c2] text-[#9a5a28]' : 'bg-[#fbdbe1] text-[#b8455c]',
        )}
      >
        {title}
      </h3>
      {photos.length === 0 ? (
        <p className="text-sm text-muted-foreground">这一栏还空着呢～</p>
      ) : (
        <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2">
          {photos.map((photo, index) => (
            <li key={`${photo.src}-${index}`} className="w-44 shrink-0 snap-start sm:w-48">
              <button
                type="button"
                onClick={() => onOpen(photos, index)}
                className={cn(
                  'group block w-full rounded-2xl bg-white p-1.5 pb-2 text-left shadow-[0_4px_0_#e3c59b,0_8px_14px_rgba(110,60,25,0.15)] transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-berry/50',
                  index % 2 === 0 ? 'rotate-[-1.5deg]' : 'rotate-[1.5deg]',
                )}
                aria-label={`放大查看：${photo.caption || '照片'}`}
              >
                <img
                  src={photo.src || '/placeholder.svg'}
                  alt={photo.caption || '日记照片'}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-xl object-cover"
                />
                {photo.caption && <span className="mt-1.5 block truncate px-1 text-xs text-choco/80">{photo.caption}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
