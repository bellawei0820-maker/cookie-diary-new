'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ImagePlus, Link2, MapPin, Plus, Trash2, Upload, X } from 'lucide-react'
import { PLACES, type DiaryEntry, type Photo } from '@/lib/diary'
import { cn } from '@/lib/utils'

type NewEntryDialogProps = {
  open: boolean
  defaultDate: string
  entries: DiaryEntry[]
  onClose: () => void
  onSave: (entry: DiaryEntry) => void
}

const URL_PATTERN = /^(https?:\/\/|\/|data:image\/)/i
const emptyPhoto = (): Photo => ({ src: '', caption: '' })

export function NewEntryDialog({ open, defaultDate, entries, onClose, onSave }: NewEntryDialogProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex items-end justify-center bg-choco/45 backdrop-blur-[2px] sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-entry-title"
            className="icing flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[2rem] sm:rounded-[2rem]"
            initial={{ y: 80, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 60, scale: 0.96, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            onClick={(event) => event.stopPropagation()}
          >
            <EntryForm defaultDate={defaultDate} entries={entries} onClose={onClose} onSave={onSave} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function EntryForm({ defaultDate, entries, onClose, onSave }: Omit<NewEntryDialogProps, 'open'>) {
  const formId = useId()
  const [date, setDate] = useState(defaultDate)
  const [place, setPlace] = useState('广州')
  const [spot, setSpot] = useState('')
  const [foods, setFoods] = useState<Photo[]>([emptyPhoto()])
  const [fun, setFun] = useState<Photo[]>([emptyPhoto()])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const replacing = entries.some((entry) => entry.date === date)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const clean = (photos: Photo[]) =>
      photos.map((p) => ({ src: p.src.trim(), caption: p.caption.trim() })).filter((p) => p.src)
    const cleanFoods = clean(foods)
    const cleanFun = clean(fun)
    const invalid = [...cleanFoods, ...cleanFun].find((p) => !URL_PATTERN.test(p.src))
    if (!date) return setError('请选择日期')
    if (invalid) return setError(`这个照片链接好像不对：${invalid.src.slice(0, 40)}`)
    if (!note.trim()) return setError('写一句今天的小心得吧')

    onSave({
      id: `entry-${Date.now()}`,
      date,
      place,
      spot: spot.trim(),
      foods: cleanFoods,
      fun: cleanFun,
      note: note.trim(),
    })
  }

  const inputClass =
    'w-full rounded-2xl border-2 border-[#e8cda6] bg-white/80 px-3.5 py-2.5 text-[15px] text-choco shadow-[inset_0_2px_3px_rgba(180,120,60,0.12)] outline-none transition placeholder:text-[#c9a77d] focus:border-berry focus:ring-4 focus:ring-berry/20'

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <header className="flex items-center gap-3 border-b-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <span className="cookie flex size-10 items-center justify-center rounded-full text-choco">
          <ImagePlus className="size-5" aria-hidden="true" />
        </span>
        <div className="flex-1">
          <h2 id="new-entry-title" className="font-display text-xl text-choco">
            烤一块新日记
          </h2>
          <p className="text-xs text-muted-foreground">保存在这台设备的浏览器里，刷新也不会丢</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="cookie cookie-press flex size-9 items-center justify-center rounded-full text-choco"
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="font-display text-sm text-caramel">日期</span>
            <input
              type="date"
              required
              autoFocus
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="font-display text-sm text-caramel">广东城市</span>
            <select value={place} onChange={(event) => setPlace(event.target.value)} className={inputClass}>
              {PLACES.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="-mt-2 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="size-3.5 text-berry" aria-hidden="true" />
          草莓大头针会自动飞到地图上的「{place}」
        </p>
        {replacing && (
          <p className="rounded-2xl bg-accent px-3 py-2 text-xs text-[#b8455c]">这天已经有一块饼干啦，保存后会替换原来的日记。</p>
        )}

        <label className="block space-y-1.5">
          <span className="font-display text-sm text-caramel">具体地点（选填）</span>
          <input
            value={spot}
            onChange={(event) => setSpot(event.target.value)}
            placeholder="例如：陶陶居 · 广州塔"
            className={inputClass}
          />
        </label>

        <PhotoFields
          idPrefix={`${formId}-food`}
          label="【🍜 今天吃的美食】照片"
          photos={foods}
          onChange={setFoods}
          inputClass={inputClass}
        />
        <PhotoFields
          idPrefix={`${formId}-fun`}
          label="【🎡 打卡游玩】照片"
          photos={fun}
          onChange={setFun}
          inputClass={inputClass}
        />

        <label className="block space-y-1.5">
          <span className="font-display text-sm text-caramel">游玩心得</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            placeholder="今天最开心的一件小事是……"
            className={cn(inputClass, 'resize-none')}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-2xl bg-[#fde4e0] px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <footer className="flex gap-3 border-t-2 border-dashed border-[#ecd2ad] px-5 py-4">
        <button
          type="button"
          onClick={onClose}
          className="cookie cookie-press flex-1 rounded-full px-4 py-2.5 font-display text-choco"
        >
          再想想
        </button>
        <button
          type="submit"
          className="strawberry-icing cookie-press flex-[2] rounded-full px-4 py-2.5 font-display text-white"
        >
          放进烤箱
        </button>
      </footer>
    </form>
  )
}

function PhotoFields({
  idPrefix,
  label,
  photos,
  onChange,
  inputClass,
}: {
  idPrefix: string
  label: string
  photos: Photo[]
  onChange: (photos: Photo[]) => void
  inputClass: string
}) {
  const update = (index: number, patch: Partial<Photo>) =>
    onChange(photos.map((photo, i) => (i === index ? { ...photo, ...patch } : photo)))

  const upload = async (index: number, file: File | undefined) => {
    if (!file) return
    update(index, { src: await compressImage(file) })
  }

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 font-display text-sm text-caramel">{label}</legend>
      {photos.map((photo, index) => (
        <div key={index} className="flex gap-2 rounded-2xl bg-[#fdf3e2] p-2">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#e3c59b] bg-white">
            {photo.src && URL_PATTERN.test(photo.src) ? (
              <img src={photo.src} alt="照片预览" className="size-full object-cover" />
            ) : (
              <Link2 className="size-5 text-[#c9a77d]" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <input
              aria-label={`${label} ${index + 1} 链接`}
              value={photo.src.startsWith('data:') ? '（已上传本地图片）' : photo.src}
              readOnly={photo.src.startsWith('data:')}
              onChange={(event) => update(index, { src: event.target.value })}
              placeholder="粘贴照片链接 https://..."
              className={cn(inputClass, 'py-1.5 text-sm')}
            />
            <input
              aria-label={`${label} ${index + 1} 描述`}
              value={photo.caption}
              onChange={(event) => update(index, { caption: event.target.value })}
              placeholder="一句话描述（选填）"
              className={cn(inputClass, 'py-1.5 text-sm')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${idPrefix}-${index}`}
              title="上传本地图片"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-white text-caramel hover:text-choco"
            >
              <Upload className="size-4" aria-hidden="true" />
              <span className="sr-only">上传本地图片</span>
            </label>
            <input
              id={`${idPrefix}-${index}`}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => upload(index, event.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => onChange(photos.length > 1 ? photos.filter((_, i) => i !== index) : [emptyPhoto()])}
              aria-label="删除这张照片"
              className="flex size-8 items-center justify-center rounded-full bg-white text-caramel hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...photos, emptyPhoto()])}
        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-caramel hover:bg-[#fde3c2]"
      >
        <Plus className="size-4" aria-hidden="true" />
        再加一张
      </button>
    </fieldset>
  )
}

/** Shrinks uploads so several photos fit in localStorage's ~5MB budget. */
async function compressImage(file: File, maxSize = 900): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = url
    await image.decode()
    const ratio = Math.min(1, maxSize / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * ratio)
    canvas.height = Math.round(image.height * ratio)
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.78)
  } finally {
    URL.revokeObjectURL(url)
  }
}
