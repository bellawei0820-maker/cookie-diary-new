'use client'

import { motion, type MotionValue } from 'framer-motion'
import { MAP_HEIGHT, MAP_WIDTH, type Place } from '@/lib/diary'

type StrawberryPinProps = {
  place: Place
  city?: string
  hopKey: string
  inverseScale: MotionValue<number>
}

type PinTheme = {
  topLight: string
  mid: string
  dark: string
  rim: string
  icon: 'heart' | 'star' | 'shell' | 'milk' | 'leaf'
}

function getCityTheme(cityName: string): PinTheme {
  if (cityName.includes('广州')) {
    return { topLight: '#ffc2cd', mid: '#f2758c', dark: '#c8435e', rim: '#b8455c', icon: 'heart' }
  }
  if (cityName.includes('深圳')) {
    return { topLight: '#bae6fd', mid: '#38bdf8', dark: '#0284c7', rim: '#0369a1', icon: 'star' }
  }
  if (cityName.includes('佛山') || cityName.includes('顺德')) {
    return { topLight: '#fef08a', mid: '#facc15', dark: '#ca8a04', rim: '#a16207', icon: 'milk' }
  }
  if (cityName.includes('珠海')) {
    return { topLight: '#99f6e4', mid: '#2dd4bf', dark: '#0d9488', rim: '#0f766e', icon: 'shell' }
  }
  if (cityName.includes('潮州') || cityName.includes('汕头')) {
    return { topLight: '#bbf7d0', mid: '#4ade80', dark: '#16a34a', rim: '#15803d', icon: 'leaf' }
  }
  const fallbacks: PinTheme[] = [
    { topLight: '#fecdd3', mid: '#fb7185', dark: '#e11d48', rim: '#be123c', icon: 'heart' },
    { topLight: '#fde68a', mid: '#fbbf24', dark: '#d97706', rim: '#b45309', icon: 'star' },
    { topLight: '#a7f3d0', mid: '#34d399', dark: '#059669', rim: '#047857', icon: 'leaf' },
    { topLight: '#ddd6fe', mid: '#a78bfa', dark: '#7c3aed', rim: '#6d28d9', icon: 'shell' },
  ]
  const code = [...cityName].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  return fallbacks.at(code % fallbacks.length) ?? fallbacks.at(0)!
}

export function StrawberryPin({ place, city, hopKey, inverseScale }: StrawberryPinProps) {
  const theme = getCityTheme(city || place.name)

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
        style={{ borderColor: theme.mid }}
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 1.9], opacity: [0, 0.9, 0] }}
        transition={{ duration: 0.9, delay: 0.45, ease: 'easeOut' }}
      />
      <motion.span
        key={`shadow-${hopKey}`}
        className="absolute -left-4 -top-1.5 h-3 w-8 rounded-[50%] bg-choco/35 blur-[2px]"
        initial={{ scale: 0.3, opacity: 0.15 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 11, delay: 0.1 }}
      />
      <motion.div
        key={`pin-${hopKey}`}
        className="absolute -left-[22px] -top-[64px] h-[66px] w-11"
        style={{ originX: 0.5, originY: 1 }}
        initial={{ y: -95, scale: 0.72, rotate: -14 }}
        animate={{ y: 0, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 150, damping: 10, mass: 0.9 }}
      >
        <svg viewBox="0 0 44 66" className="h-full w-full drop-shadow-[0_4px_3px_rgba(90,50,20,0.35)]">
          <defs>
            <radialGradient id={`pin-grad-${theme.icon}`} cx="0.35" cy="0.3" r="0.75">
              <stop offset="0" stopColor={theme.topLight} />
              <stop offset="0.45" stopColor={theme.mid} />
              <stop offset="1" stopColor={theme.dark} />
            </radialGradient>
            <linearGradient id="pin-stick" x1="0" x2="1">
              <stop offset="0" stopColor="#f3cf98" />
              <stop offset="1" stopColor="#b8763c" />
            </linearGradient>
          </defs>
          <path d="M19 30 L25 30 L23 64 Q22 66 21 64 Z" fill="url(#pin-stick)" stroke="#9a5a28" strokeWidth="1" />
          <circle cx="22" cy="18" r="17" fill={theme.dark} transform="translate(0 2.5)" />
          <circle cx="22" cy="18" r="17" fill={`url(#pin-grad-${theme.icon})`} stroke={theme.rim} strokeWidth="1.5" />
          <ellipse cx="15.5" cy="10.5" rx="5.5" ry="3.5" fill="#fff" opacity="0.6" transform="rotate(-30 15.5 10.5)" />

          {theme.icon === 'heart' && (
            <path
              d="M22 25 C16 20 14 16 17 13.5 C19 12 21 13.5 22 15 C23 13.5 25 12 27 13.5 C30 16 28 20 22 25 Z"
              fill="#fff7ed"
              opacity="0.95"
            />
          )}
          {theme.icon === 'star' && (
            <polygon
              points="22,10 24.4,15 30,15.8 26,19.7 27,25.2 22,22.5 17,25.2 18,19.7 14,15.8 19.6,15"
              fill="#fffbeb"
              opacity="0.95"
            />
          )}
          {theme.icon === 'milk' && (
            <g fill="#fffbeb" opacity="0.95">
              <ellipse cx="22" cy="18" rx="7" ry="4.5" />
              <circle cx="20" cy="17.5" r="1.2" fill="#b45309" />
              <circle cx="24" cy="18.5" r="1.2" fill="#b45309" />
            </g>
          )}
          {theme.icon === 'shell' && (
            <path d="M15 21 Q22 11 29 21 Q22 25 15 21 Z" fill="#f0fdfa" opacity="0.95" />
          )}
          {theme.icon === 'leaf' && (
            <path d="M16 22 Q18 12 28 13 Q26 23 16 22 Z" fill="#f0fdf4" opacity="0.95" />
          )}
        </svg>
      </motion.div>
    </motion.div>
  )
}
