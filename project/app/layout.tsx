import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Noto_Sans_SC, Nunito, ZCOOL_KuaiLe } from 'next/font/google'
import './globals.css'

const nunito = Nunito({ subsets: ['latin'], variable: '--font-nunito' })
const notoSC = Noto_Sans_SC({ weight: ['400', '600', '700'], subsets: ['latin'], variable: '--font-noto-sc', preload: false })
const zcool = ZCOOL_KuaiLe({ weight: '400', subsets: ['latin'], variable: '--font-zcool', preload: false })

export const metadata: Metadata = {
  title: '广东饼干地图日记',
  description: '一份治愈系的广东省 3D 饼干地图手账：用草莓大头针记录每一天的吃喝玩乐。',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f6ead4',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="zh-CN" className={`${nunito.variable} ${notoSC.variable} ${zcool.variable}`}>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
