import { NextResponse } from 'next/server'

const SB_HOST = ['qqneskrulewyslugitpb', 'supabase', 'co'].join('.')
const SB_URL = `https://${SB_HOST}`
const SB_KEY = 'sb_publishable_YbmmcQjCzpUInqDRef9Dwg_Dotxyja2'
const BUCKET = 'diary-photos'

const HEADERS = {
  apikey: SB_KEY,
  Authorization: `Bearer ${SB_KEY}`,
  'Content-Type': 'application/json',
}

export async function GET() {
  try {
    const res = await fetch(`${SB_URL}/rest/v1/diary_entries?select=*&order=date.asc`, {
      headers: HEADERS,
      cache: 'no-store',
    })
    const text = await res.text()
    if (!res.ok) return NextResponse.json({ ok: false, error: `${res.status}: ${text}` }, { status: 500 })
    return NextResponse.json({ ok: true, rows: JSON.parse(text) })
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    if (body.action === 'upload') {
      const base64 = String(body.dataUrl || '').split(',')[1] || ''
      const binary = Buffer.from(base64, 'base64')
      const path = `${body.entryId}-${body.idx}-${Date.now()}.jpg`
      const upRes = await fetch(`${SB_URL}/storage/v1/object/${BUCKET}/${path}`, {
        method: 'POST',
        headers: {
          apikey: SB_KEY,
          Authorization: `Bearer ${SB_KEY}`,
          'Content-Type': 'image/jpeg',
          'x-upsert': 'true',
        },
        body: binary,
      })
      if (!upRes.ok) {
        const errText = await upRes.text()
        return NextResponse.json({ ok: false, error: `照片上传失败(${upRes.status}): ${errText}` }, { status: 500 })
      }
      return NextResponse.json({ ok: true, url: `${SB_URL}/storage/v1/object/public/${BUCKET}/${path}` })
    }

    if (body.action === 'save') {
      const saveRes = await fetch(`${SB_URL}/rest/v1/diary_entries`, {
        method: 'POST',
        headers: { ...HEADERS, Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify(body.row),
      })
      if (!saveRes.ok) {
        const errText = await saveRes.text()
        return NextResponse.json({ ok: false, error: `保存失败(${saveRes.status}): ${errText}` }, { status: 500 })
      }
      return NextResponse.json({ ok: true })
    }

    if (body.action === 'delete') {
      await fetch(`${SB_URL}/rest/v1/diary_entries?id=eq.${encodeURIComponent(body.id)}`, {
        method: 'DELETE',
        headers: HEADERS,
      })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ ok: false, error: '未知操作' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}
