'use client'

import { useSyncExternalStore } from 'react'
import { SEED_ENTRIES, type DiaryEntry } from './diary'

const STORAGE_KEY = 'gd-cookie-diary-v1'
const listeners = new Set<() => void>()
let cache: DiaryEntry[] | null = null

const byDate = (a: DiaryEntry, b: DiaryEntry) => a.date.localeCompare(b.date)

function readEntries(): DiaryEntry[] {
  if (cache) return cache
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as DiaryEntry[]) : null
    cache = Array.isArray(parsed) ? [...parsed].sort(byDate) : SEED_ENTRIES
  } catch {
    cache = SEED_ENTRIES
  }
  return cache
}

function writeEntries(next: DiaryEntry[]) {
  cache = [...next].sort(byDate)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache))
  } catch {
    // Storage may be full or disabled; keep the in-memory copy so the session still works.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cache = null
      listener()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useDiaryEntries() {
  return useSyncExternalStore(subscribe, readEntries, () => SEED_ENTRIES)
}

/** One cookie per day: saving a date that already has a diary replaces it. */
export function saveEntry(entry: DiaryEntry) {
  writeEntries([...readEntries().filter((item) => item.date !== entry.date), entry])
}

export function deleteEntry(id: string) {
  writeEntries(readEntries().filter((item) => item.id !== id))
}
