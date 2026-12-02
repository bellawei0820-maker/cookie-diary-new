import type { Metadata } from 'next'
import { ZCOOL_KuaiLe, Noto_Sans_SC } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const displayFont = ZCOOL_KuaiLe({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-display',
})

const bodyFont = Noto_Sans_SC({
  weight: ['400', '500', '700'],
  subsets: ['latin'],
  variable: '--font-sans',
})

export const metadata: Metadata = {
  title: '我们的情侣日记 · 甜甜小饼干足迹',
  description: '走过的每座城与宅家日常，烤成甜甜小饼干',
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://w3.org' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🍪</text></svg>",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className={`${displayFont.variable} ${bodyFont.variable}`}>
      <body className="font-sans antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  )
}
