'use client'

import { motion, type MotionValue } from 'framer-motion'
import { MAP_HEIGHT, MAP_WIDTH, type Place } from '@/lib/diary'

type StrawberryPinProps = {
  place: Place
  hopKey: string
  inverseScale: MotionValue<number>
}

const SPRINKLES = [
  { x: 15, y: 13, r: -30, c: '#fff6d6' },
  { x: 27, y: 10, r: 20, c: '#8fd3c9' },
  { x: 31, y: 20, r: -60, c: '#fff6d6' },
  { x: 19, y: 23, r: 45, c: '#f9d36b' },
  { x: 24, y: 16, r: 80, c: '#ffffff' },
]

export function StrawberryPin({ place, hopKey, inverseScale }: StrawberryPinProps) {
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute z-20 h-0 w-0"
      style={{ scale: inverseScale, originX: 0, originY: 0 }}
      initial={false}
      animate={{
        left: `${(place.x / MAP_WIDTH) * 100}%`,
        top: `${(place.y / MAP_HEIGHT) * 100}%`,
      }}
      transition={{ type: 'spring', stiffness: 70, damping: 13, mass: 1 }}
    >
      <motion.span
        key={`ripple-${hopKey}`}
        className="absolute -left-6 -top-3 h-6 w-12 rounded-[50%] border-2 border-berry/70"
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 1.8], opacity: [0, 0.9, 0] }}
        transition={{ duration: 0.9, delay: 0.55, ease: 'easeOut' }}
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
        initial={{ y: -90, scale: 0.75, rotate: -14 }}
        animate={{ y: 0, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 150, damping: 10, mass: 0.9 }}
      >
        <svg viewBox="0 0 44 66" className="h-full w-full drop-shadow-[0_4px_3px_rgba(90,50,20,0.35)]">
          <defs>
            <radialGradient id="pin-berry" cx="0.35" cy="0.3" r="0.75">
              <stop offset="0" stopColor="#ffc2cd" />
              <stop offset="0.45" stopColor="#f2758c" />
              <stop offset="1" stopColor="#c8435e" />
            </radialGradient>
            <linearGradient id="pin-stick" x1="0" x2="1">
              <stop offset="0" stopColor="#f3cf98" />
              <stop offset="1" stopColor="#b8763c" />
            </linearGradient>
          </defs>
          <path d="M19 30 L25 30 L23 64 Q22 66 21 64 Z" fill="url(#pin-stick)" stroke="#9a5a28" strokeWidth="1" />
          <circle cx="22" cy="18" r="17" fill="#a63a52" transform="translate(0 2.5)" />
          <circle cx="22" cy="18" r="17" fill="url(#pin-berry)" stroke="#b8455c" strokeWidth="1.5" />
          <ellipse cx="15.5" cy="10.5" rx="5.5" ry="3.5" fill="#fff" opacity="0.65" transform="rotate(-30 15.5 10.5)" />
          {SPRINKLES.map((s) => (
            <rect
              key={`${s.x}-${s.y}`}
              x={s.x - 2.5}
              y={s.y - 1}
              width="5"
              height="2"
              rx="1"
              fill={s.c}
              transform={`rotate(${s.r} ${s.x} ${s.y})`}
            />
          ))}
        </svg>
      </motion.div>
    </motion.div>
  )
}
