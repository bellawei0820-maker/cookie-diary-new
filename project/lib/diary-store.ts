'use client'

import { useSyncExternalStore } from 'react'
import { SEED_ENTRIES, type DiaryEntry } from './diary'

const STORAGE_KEY = 'gd-cookie-diary-v2'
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
    // ignore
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

/** 按独立 ID 保存，同一城市、同一天去多个商场都不会再互相覆盖 */
export function saveEntry(entry: DiaryEntry) {
  writeEntries([...readEntries().filter((item) => item.id !== entry.id), entry])
}

export function deleteEntry(id: string) {
  writeEntries(readEntries().filter((item) => item.id !== id))
}
