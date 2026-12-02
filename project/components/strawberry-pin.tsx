'use client'

import { motion, type MotionValue } from 'framer-motion'
import { MAP_HEIGHT, MAP_WIDTH, type Place } from '@/lib/diary'

type StrawberryPinProps = {
  place: Place
  city?: string
  isHome?: boolean
  hopKey: string
  inverseScale: MotionValue<number>
}

type ForkTheme = {
  handleTop: string
  handleBot: string
  metal: string
  accent: string
  style: 'strawberry' | 'pudding' | 'blueberry' | 'peach' | 'seasalt'
}

// 五城专属高定甜品餐叉主题
function getForkTheme(cityName: string): ForkTheme {
  if (cityName.includes('佛山') || cityName.includes('顺德')) {
    return { handleTop: '#fde047', handleBot: '#d97706', metal: '#fef3c7', accent: '#b45309', style: 'pudding' } // 佛山顺德：焦糖布丁珍珠叉
  }
  if (cityName.includes('深圳')) {
    return { handleTop: '#93c5fd', handleBot: '#2563eb', metal: '#eff6ff', accent: '#1d4ed8', style: 'blueberry' } // 深圳：海盐蓝莓星光叉
  }
  if (cityName.includes('珠海') || cityName.includes('东澳')) {
    return { handleTop: '#fed7aa', handleBot: '#fb7185', metal: '#fff1f2', accent: '#e11d48', style: 'peach' } // 珠海东澳岛：白桃珍珠月牙叉
  }
  if (cityName.includes('汕头') || cityName.includes('南澳')) {
    return { handleTop: '#99f6e4', handleBot: '#0284c7', metal: '#f0f9ff', accent: '#0369a1', style: 'seasalt' } // 汕头南澳岛：银白海盐贝壳叉
  }
  return { handleTop: '#fda4af', handleBot: '#e11d48', metal: '#ffe4e6', accent: '#be123c', style: 'strawberry' } // 广州：玫瑰金草莓爱心叉
}

export function StrawberryPin({ place, city, isHome, hopKey, inverseScale }: StrawberryPinProps) {
  const theme = getForkTheme(city || place.name)

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute z-30 h-0 w-0"
      style={{ scale: inverseScale, originX: 0, originY: 0 }}
      initial={false}
      animate={{
        left: `${(place.x / MAP_WIDTH) * 100}%`,
        top: `${(place.y / MAP_HEIGHT) * 100}%`,
      }}
      transition={{ type: 'spring', stiffness: 75, damping: 13, mass: 0.95 }}
    >
      <motion.span
        key={`ripple-${hopKey}`}
        className="absolute -left-6 -top-3 h-6 w-12 rounded-[50%] border-2"
        style={{ borderColor: isHome ? '#f97316' : theme.handleBot }}
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 1.9], opacity: [0, 0.9, 0] }}
        transition={{ duration: 0.9, delay: 0.4, ease: 'easeOut' }}
      />
      <motion.span
        key={`shadow-${hopKey}`}
        className="absolute -left-4 -top-1.5 h-3 w-8 rounded-[50%] bg-choco/30 blur-[2px]"
        initial={{ scale: 0.3, opacity: 0.15 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 11, delay: 0.1 }}
      />
      <motion.div
        key={`pin-${hopKey}`}
        className="absolute -left-[22px] -top-[68px] h-[70px] w-11"
        style={{ originX: 0.5, originY: 1 }}
        initial={{ y: -90, scale: 0.75, rotate: -12 }}
        animate={{ y: 0, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 150, damping: 10, mass: 0.9 }}
      >
        {isHome ? (
          <svg viewBox="0 0 44 70" className="h-full w-full drop-shadow-[0_4px_4px_rgba(120,60,20,0.35)]">
            <path d="M20 44 L24 44 L22.5 68 Q22 70 21.5 68 Z" fill="#d97706" />
            <path d="M18 11 Q16 7 19 4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
            <path d="M25 10 Q23 6 26 3" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
            <rect x="11" y="25" width="22" height="19" rx="3" fill="#fff7ed" stroke="#ea580c" strokeWidth="1.6" />
            <path d="M7 26 L22 13 L37 26 Z" fill="#f97316" stroke="#c2410c" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M22 36 C18.5 33 17.5 30.5 19.2 29 C20.3 28 21.4 29 22 29.8 C22.6 29 23.7 28 24.8 29 C26.5 30.5 25.5 33 22 36 Z" fill="#f43f5e" />
          </svg>
        ) : (
          <svg viewBox="0 0 44 70" className="h-full w-full drop-shadow-[0_4px_4px_rgba(90,50,20,0.35)]">
            <defs>
              <linearGradient id={`fork-handle-${theme.style}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={theme.handleTop} />
                <stop offset="1" stopColor={theme.handleBot} />
              </linearGradient>
            </defs>
            <path
              d="M15 40 L15 54 Q15 58 18 58 L18 68 L19.5 68 L19.5 58 L21.2 58 L21.2 68 L22.8 68 L22.8 58 L24.5 58 L24.5 68 L26 68 L26 58 Q29 58 29 54 L29 40 L26.5 40 L26.5 52 L24.5 52 L24.5 40 L22.8 40 L22.8 52 L21.2 52 L21.2 40 L19.5 40 L19.5 52 L17.5 52 L17.5 40 Z"
              fill={theme.metal}
              stroke={theme.accent}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <rect x="18" y="22" width="8" height="20" rx="4" fill={`url(#fork-handle-${theme.style})`} stroke={theme.accent} strokeWidth="1.2" />
            <circle cx="22" cy="14" r="11" fill={`url(#fork-handle-${theme.style})`} stroke={theme.accent} strokeWidth="1.4" />
            <ellipse cx="18" cy="9.5" rx="3.5" ry="2" fill="#fff" opacity="0.65" transform="rotate(-25 18 9.5)" />
            {theme.style === 'strawberry' && (
              <path d="M22 19 C17.5 15.5 16 12.5 18.2 10.8 C19.6 9.8 21.2 10.8 22 12 C22.8 10.8 24.4 9.8 25.8 10.8 C28 12.5 26.5 15.5 22 19 Z" fill="#fff" />
            )}
            {theme.style === 'pudding' && (
              <g fill="#fff">
                <ellipse cx="22" cy="14.5" rx="5" ry="3" />
                <circle cx="20.5" cy="14.2" r="0.9" fill="#92400e" />
                <circle cx="23.5" cy="14.8" r="0.9" fill="#92400e" />
              </g>
            )}
            {theme.style === 'blueberry' && (
              <polygon points="22,8 23.8,12 28.2,12.5 25,15.5 25.8,19.8 22,17.7 18.2,19.8 19,15.5 15.8,12.5 20.2,12" fill="#fff" />
            )}
            {theme.style === 'peach' && (
              <path d="M24 9.5 A5.5 5.5 0 1 0 24 18.5 A4 4 0 1 1 24 9.5 Z" fill="#fff" />
            )}
            {theme.style === 'seasalt' && (
              <path d="M16.5 16 Q22 9 27.5 16 Q22 19 16.5 16 Z" fill="#fff" />
            )}
          </svg>
        )}
      </motion.div>
    </motion.div>
  )
}
