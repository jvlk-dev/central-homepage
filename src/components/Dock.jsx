import { useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { Cloud, Film, GitBranch, Server, Sparkles, Zap } from 'lucide-react'
import { SERVICES } from '../data/mock'

const ICONS = { cloud: Cloud, sparkles: Sparkles, film: Film, git: GitBranch, zap: Zap, server: Server }
const STATUS = { online: 'bg-sage', degraded: 'bg-gold', offline: 'bg-blush' }
const BASE = 46
const MAX = 70

function DockIcon({ service, mouseX, onOpen }) {
  const ref = useRef(null)
  const Icon = ICONS[service.icon]

  // Distance from the pointer to this icon's centre drives the macOS-style magnification.
  const distance = useTransform(mouseX, (x) => {
    const r = ref.current?.getBoundingClientRect()
    return r ? x - r.x - r.width / 2 : Infinity
  })
  const target = useTransform(distance, [-130, 0, 130], [BASE, MAX, BASE])
  const size = useSpring(target, { mass: 0.1, stiffness: 190, damping: 14 })

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={() => onOpen(service)}
      whileTap={{ scale: 0.88 }}
      aria-label={`Open ${service.name}`}
      style={{ width: size, height: size }}
      className="group relative shrink-0 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.1] to-white/[0.03] shadow-[0_8px_20px_-10px_rgba(0,0,0,0.8)]"
    >
      <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-ink-700/95 px-2.5 py-1 text-xs text-zinc-200 opacity-0 shadow-glass transition-opacity group-hover:opacity-100 max-md:hidden">{service.name}</span>
      <span className="grid h-full w-full place-items-center">
        <Icon style={{ color: service.color, width: '46%', height: '46%' }} strokeWidth={1.6} />
      </span>
      <span className={`absolute -bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 translate-y-full rounded-full ${STATUS[service.status]}`} title={service.status} />
    </motion.button>
  )
}

export default function Dock({ onOpen }) {
  const mouseX = useMotionValue(Infinity)

  return (
    <motion.nav
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.5, type: 'spring', damping: 24, stiffness: 180 }}
      aria-label="Quick launch"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div
        onPointerMove={(e) => e.pointerType === 'mouse' && mouseX.set(e.clientX)}
        onPointerLeave={() => mouseX.set(Infinity)}
        className="pointer-events-auto flex h-[4.1rem] items-end gap-2 rounded-[26px] border border-white/10 bg-ink-800/70 px-3 pb-2.5 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.9)] backdrop-blur-2xl md:gap-3 md:px-4"
      >
        {SERVICES.map((s) => (
          <DockIcon key={s.id} service={s} mouseX={mouseX} onOpen={onOpen} />
        ))}
      </div>
    </motion.nav>
  )
}
