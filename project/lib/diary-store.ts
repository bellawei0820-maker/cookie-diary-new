'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { SEED_ENTRIES, type DiaryEntry, type Photo } from './diary'

const STORAGE_KEY = 'cookie-diary.entries.v2'

let entriesCache: DiaryEntry[] = [...SEED_ENTRIES]
let hasLoadedCloud = false
let isPushing = false
const listeners = new Set<() => void>()

function emitChange() {
  for (const listener of listeners) listener()
}

function sortEntries(list: DiaryEntry[]) {
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

function readLocalCache(): DiaryEntry[] {
  if (typeof window === 'undefined') return [...SEED_ENTRIES]
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return [...SEED_ENTRIES]
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? sortEntries(parsed) : [...SEED_ENTRIES]
  } catch {
    return [...SEED_ENTRIES]
  }
}

function writeLocalCache(entries: DiaryEntry[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {}
}

async function uploadPhotoViaApi(photo: Photo, entryId: string, idx: number): Promise<Photo> {
  if (!photo.src || !photo.src.startsWith('data:')) return photo
  const res = await fetch('/api/cloud', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'upload', dataUrl: photo.src, entryId, idx }),
  })
  const data = await res.json()
  if (!data.ok || !data.url) {
    throw new Error(data.error || '照片上传云端失败')
  }
  return { src: data.url, caption: photo.caption }
}

async function pushEntryToCloud(entry: DiaryEntry) {
  isPushing = true
  try {
    const uploadedFoods = await Promise.all(
      (entry.foods ?? []).map((p, i) => uploadPhotoViaApi(p, entry.id, i)),
    )
    const uploadedFun = await Promise.all(
      (entry.fun ?? []).map((p, i) => uploadPhotoViaApi(p, entry.id, 100 + i)),
    )
    const syncedEntry: DiaryEntry = { ...entry, foods: uploadedFoods, fun: uploadedFun }

    entriesCache = sortEntries(entriesCache.map((e) => (e.id === entry.id ? syncedEntry : e)))
    writeLocalCache(entriesCache)
    emitChange()

    const res = await fetch('/api/cloud', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save',
        row: {
          id: syncedEntry.id,
          date: syncedEntry.date,
          place: syncedEntry.place,
          spot: syncedEntry.spot,
          is_home: Boolean(syncedEntry.isHome),
          x: syncedEntry.x ?? null,
          y: syncedEntry.y ?? null,
          foods: syncedEntry.foods,
          fun: syncedEntry.fun,
          note: syncedEntry.note,
        },
      }),
    })
    const data = await res.json()
    if (!data.ok) {
      window.alert(`同步失败：${data.error}`)
    }
  } catch (err) {
    window.alert(err instanceof Error ? err.message : '照片上传云端失败')
  } finally {
    isPushing = false
  }
}

async function syncFromCloud(force = false) {
  if (isPushing) return
  if (hasLoadedCloud && !force) return
  hasLoadedCloud = true
  const local = readLocalCache()
  if (local.length > 0 && entriesCache.length === 0) {
    entriesCache = local
    emitChange()
  }

  try {
    const res = await fetch(`/api/cloud?t=${Date.now()}`, { cache: 'no-store' })
    const data = await res.json()
    if (!data.ok || !Array.isArray(data.rows)) return

    const cloudList: DiaryEntry[] = (data.rows as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      date: String(r.date),
      place: String(r.place),
      spot: String(r.spot),
      isHome: Boolean(r.is_home),
      x: r.x != null ? Number(r.x) : undefined,
      y: r.y != null ? Number(r.y) : undefined,
      foods: Array.isArray(r.foods) ? (r.foods as Photo[]) : [],
      fun: Array.isArray(r.fun) ? (r.fun as Photo[]) : [],
      note: String(r.note ?? ''),
    }))

    const cloudIds = new Set(cloudList.map((c) => c.id))
    const unsynced = local.filter((l) => !cloudIds.has(l.id))
    const merged = sortEntries([...cloudList, ...unsynced])
    if (JSON.stringify(merged) !== JSON.stringify(entriesCache)) {
      entriesCache = merged
      writeLocalCache(entriesCache)
      emitChange()
    }
    for (const item of unsynced) {
      void pushEntryToCloud(item)
    }
  } catch {}
}

export function useDiaryEntries() {
  useEffect(() => {
    void syncFromCloud(false)
    const timer = window.setInterval(() => { void syncFromCloud(true) }, 10000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncFromCloud(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    () => entriesCache,
    () => SEED_ENTRIES,
  )
}

export function saveEntry(entry: DiaryEntry) {
  const withoutCurrent = entriesCache.filter((item) => item.id !== entry.id)
  entriesCache = sortEntries([...withoutCurrent, entry])
  writeLocalCache(entriesCache)
  emitChange()
  void pushEntryToCloud(entry)
}

export function deleteEntry(id: string) {
  entriesCache = entriesCache.filter((item) => item.id !== id)
  writeLocalCache(entriesCache)
  emitChange()
  void fetch('/api/cloud', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'delete', id }),
  })
}
