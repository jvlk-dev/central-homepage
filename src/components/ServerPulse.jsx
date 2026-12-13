import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, ChevronDown, Cpu, GitPullRequest, HardDrive, MemoryStick } from 'lucide-react'
import Card from './Card'
import { CONTAINERS } from '../data/mock'

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

function Meter({ icon: Icon, label, value }) {
  const tone = value > 85 ? 'bg-blush' : value > 65 ? 'bg-gold' : 'bg-sage'
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-zinc-400">
          <Icon size={12} /> {label}
        </span>
        <span className="tabular-nums text-zinc-300">{Math.round(value)}%</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div className={`h-full rounded-full ${tone}`} animate={{ width: `${value}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      </div>
    </div>
  )
}

export default function ServerPulse({ delay }) {
  const [expanded, setExpanded] = useState(false)
  const [stats, setStats] = useState({ cpu: 18, ram: 46, disk: 63 })

  // Mock telemetry: a gentle random walk so the card feels alive.
  useEffect(() => {
    const id = setInterval(() => {
      setStats((s) => ({
        cpu: clamp(s.cpu + (Math.random() - 0.5) * 12, 4, 70),
        ram: clamp(s.ram + (Math.random() - 0.5) * 3, 38, 60),
        disk: s.disk,
      }))
    }, 3000)
    return () => clearInterval(id)
  }, [])

  const healthy = CONTAINERS.filter((c) => c.status === 'up').length

  return (
    <Card delay={delay} className="p-5 md:p-6" hover={false}>
      <div className="mb-4 flex items-center justify-between">
        <p className="eyebrow">Server pulse</p>
        <Activity size={14} className="text-zinc-600" />
      </div>

      <button onClick={() => setExpanded((e) => !e)} aria-expanded={expanded} className="flex w-full items-center gap-3 rounded-2xl border border-sage/20 bg-sage/[0.07] px-4 py-3 text-left transition-colors hover:bg-sage/[0.11]">
        <span className="relative grid h-2.5 w-2.5 shrink-0 place-items-center">
          <span className="absolute inset-0 animate-pulseRing rounded-full bg-sage" />
          <span className="relative h-2.5 w-2.5 rounded-full bg-sage" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-zinc-100">All Systems Operational</span>
          <span className="block text-xs text-zinc-400">
            {healthy} containers healthy
          </span>
        </span>
        <ChevronDown size={16} className={`shrink-0 text-zinc-500 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="grid grid-cols-2 gap-x-4 gap-y-1.5 overflow-hidden pt-3 text-xs">
            {CONTAINERS.map((c) => (
              <li key={c.name} className="flex items-center justify-between gap-2 text-zinc-400">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sage" />
                  <span className="truncate">{c.name}</span>
                </span>
                <span className="tabular-nums text-zinc-600">{c.uptime}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      <div className="mt-5 space-y-3">
        <Meter icon={Cpu} label="CPU" value={stats.cpu} />
        <Meter icon={MemoryStick} label="Memory" value={stats.ram} />
        <Meter icon={HardDrive} label="Storage" value={stats.disk} />
      </div>

      <motion.a href="#" onClick={(e) => e.preventDefault()} whileHover={{ x: 2 }} className="mt-5 flex items-start gap-3 rounded-2xl border border-gold/20 bg-gold/[0.06] px-4 py-3 transition-colors hover:bg-gold/10">
        <GitPullRequest size={15} className="mt-0.5 shrink-0 text-gold" />
        <span className="text-xs leading-relaxed text-zinc-300">
          <span className="font-medium text-gold">Notice · </span>
          Weekly maintenance script scheduled for Sunday
          <span className="mt-0.5 block text-zinc-500">gitea · ops/maintenance #42</span>
        </span>
      </motion.a>
    </Card>
  )
}
