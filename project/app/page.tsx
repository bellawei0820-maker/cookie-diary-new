import { connection } from 'next/server'
import { DiaryApp } from '@/components/diary-app'

export default async function Page() {
  await connection()
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
  return <DiaryApp today={today} />
}
