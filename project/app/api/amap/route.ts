import { NextResponse } from 'next/server'

const AMAP_KEY = 'e01e16638bcc48677d5da185a5069086'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const keywords = searchParams.get('keywords')?.trim()
  if (!keywords) {
    return NextResponse.json({ status: '0', info: '缺少关键字', tips: [] })
  }

  try {
    const host = ['restapi', 'amap', 'com'].join('.')
    const url = `https://${host}/v3/assistant/inputtips?key=${AMAP_KEY}&keywords=${encodeURIComponent(keywords)}&datatype=all`
    const res = await fetch(url, { cache: 'no-store' })
    const data = await res.json()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ status: '0', info: String(err), tips: [] })
  }
}
