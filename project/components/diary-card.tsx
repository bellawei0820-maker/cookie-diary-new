'use client'

import { CalendarHeart, Home, MapPin, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { formatDate, type DiaryEntry, type Photo } from '@/lib/diary'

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
      <article className="icing flex h-full flex-col items-center justify-center gap-4 rounded-[2rem] p-6 text-center">
        <span className="strawberry-icing flex size-14 items-center justify-center rounded-full text-white shadow-md">
          <Sparkles className="size-7" />
        </span>
        <div className="space-y-1.5">
          <h2 className="font-display text-xl text-choco">欢迎来到我们的情侣日记</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            四座专属甜品城市已经准备好啦！点击下方按钮，记下我们的第一次约会或宅家日常吧。
          </p>
        </div>
        <button
          type="button"
          onClick={() => onCreate(date)}
          className="strawberry-icing cookie-press inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-display text-base text-white"
        >
          <Plus className="size-4" />
          <span>写下第一篇日记</span>
        </button>
      </article>
    )
  }

  // 合并所有照片为一个自由相册；没传照片时自动隐藏，绝不出现“还没传”提示
  const allPhotos: Photo[] = [...(entry.foods ?? []), ...(entry.fun ?? [])].filter((p) => p.src)

  return (
    <article className="icing flex h-full flex-col overflow-hidden rounded-[2rem]">
      <header className="flex items-start gap-3 border-b-2 border-dashed border-[#ecd2ad] px-5 pb-3.5 pt-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-medium text-caramel">
            <CalendarHeart className="size-3.5 text-berry" />
            <span>{formatDate(entry.date)}</span>
            <span>·</span>
            <span>{entry.place}</span>
          </p>
          <h2 className="flex items-center gap-1.5 truncate font-display text-xl text-choco">
            {entry.isHome ? (
              <>
                <Home className="size-5 shrink-0 text-orange-500" />
                <span>{entry.spot || '温暖小家 · 宅家日常'}</span>
              </>
            ) : (
              <>
                <MapPin className="size-5 shrink-0 text-berry" />
                <span>{entry.spot || entry.place}</span>
              </>
            )}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onDelete(entry)}
            aria-label="删除日记"
            title="删除这条记录"
            className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-caramel hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="收起卡片"
            className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco"
          >
            <X className="size-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* 只有真正传了照片才展示相册区，0 张照片时完全隐藏 */}
        {allPhotos.length > 0 && (
          <section aria-label="约会照片" className="space-y-2">
            <div className={allPhotos.length === 1 ? 'grid grid-cols-1' : 'grid grid-cols-2 gap-2.5'}>
              {allPhotos.map((photo, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => onOpenPhoto(allPhotos, index)}
                  className="group overflow-hidden rounded-2xl border-2 border-[#ecd2ad] bg-white text-left shadow-sm transition hover:border-berry"
                >
                  <div className={allPhotos.length === 1 ? 'aspect-[16/10] w-full overflow-hidden' : 'aspect-square w-full overflow-hidden'}>
                    <img
                      src={photo.src}
                      alt={photo.caption || '约会照片'}
                      className="size-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  {photo.caption && (
                    <p className="truncate px-2.5 py-1.5 text-xs text-choco">{photo.caption}</p>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        <section aria-label="约会心得" className="rounded-2xl bg-[#fdf3e2] p-4">
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-choco">{entry.note}</p>
        </section>
      </div>
    </article>
  )
}
