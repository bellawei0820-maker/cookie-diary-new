'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { SEED_ENTRIES, type DiaryEntry, type Photo } from './diary'

const SUPABASE_URL = 'https://supabase.co'
const SUPABASE_KEY = 'sb_publishable_YbmmcQjCzpUInqDRef9Dwg_Dotxyja2'
const BUCKET = 'diary-photos'
const STORAGE_KEY = 'cookie-diary.entries.v2'

const HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json',
}

let entriesCache: DiaryEntry[] = [...SEED_ENTRIES]
let hasLoadedCloud = false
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

// 将单张 base64 照片自动上传到 Supabase 云端相册并返回永久网址
async function uploadPhotoToCloud(photo: Photo, entryId: string, idx: number): Promise<Photo> {
  if (!photo.src || !photo.src.startsWith('data:')) return photo
  try {
    const res = await fetch(photo.src)
    const blob = await res.blob()
    const path = `${entryId}-${idx}-${Date.now()}.jpg`
    const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'image/jpeg',
        'x-upsert': 'true',
      },
      body: blob,
    })
    if (!uploadRes.ok) return photo
    const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`
    return { src: publicUrl, caption: photo.caption }
  } catch {
    return photo
  }
}

async function pushEntryToCloud(entry: DiaryEntry) {
  const uploadedFoods = await Promise.all(
    (entry.foods ?? []).map((p, i) => uploadPhotoToCloud(p, entry.id, i)),
  )
  const uploadedFun = await Promise.all(
    (entry.fun ?? []).map((p, i) => uploadPhotoToCloud(p, entry.id, 100 + i)),
  )
  const syncedEntry: DiaryEntry = { ...entry, foods: uploadedFoods, fun: uploadedFun }

  entriesCache = sortEntries(entriesCache.map((e) => (e.id === entry.id ? syncedEntry : e)))
  writeLocalCache(entriesCache)
  emitChange()

  await fetch(`${SUPABASE_URL}/rest/v1/diary_entries`, {
    method: 'POST',
    headers: { ...HEADERS, Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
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
    }),
  })
}

async function syncFromCloud() {
  if (hasLoadedCloud) return
  hasLoadedCloud = true
  const local = readLocalCache()
  if (local.length > 0) {
    entriesCache = local
    emitChange()
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/diary_entries?select=*&order=date.asc`, {
      headers: HEADERS,
      cache: 'no-store',
    })
    if (!res.ok) return
    const rows = await res.json()
    const cloudList: DiaryEntry[] = (rows as Record<string, unknown>[]).map((r) => ({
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

    // 若本地有云端尚未同步的旧记录，自动补传到云端
    const cloudIds = new Set(cloudList.map((c) => c.id))
    const unsynced = local.filter((l) => !cloudIds.has(l.id))
    entriesCache = sortEntries([...cloudList, ...unsynced])
    writeLocalCache(entriesCache)
    emitChange()
    for (const item of unsynced) {
      void pushEntryToCloud(item)
    }
  } catch {}
}

export function useDiaryEntries() {
  useEffect(() => {
    void syncFromCloud()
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
  void fetch(`${SUPABASE_URL}/rest/v1/diary_entries?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: HEADERS,
  })
}
