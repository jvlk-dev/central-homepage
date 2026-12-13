import { motion } from 'framer-motion'
import { Cake, CalendarDays, Gamepad2, Hourglass, Stethoscope, Video } from 'lucide-react'
import Card, { CardHeader } from './Card'
import { EVENTS } from '../data/mock'
import { fmtRelative, fmtTime, minutesOf, splitDuration } from '../lib/time'

const ICONS = { cake: Cake, stethoscope: Stethoscope, video: Video, gamepad: Gamepad2 }

function Unit({ value, label }) {
  return (
    <div className="text-center">
      <div className="relative h-11 min-w-[3.25rem] overflow-hidden rounded-xl border border-white/[0.08] bg-black/25 px-2 md:h-12 md:min-w-[3.75rem]">
        <motion.div key={value} initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }} className="grid h-full place-items-center text-2xl font-semibold tabular-nums text-zinc-50 md:text-[1.7rem]">
          {String(value).padStart(2, '0')}
        </motion.div>
      </div>
      <p className="mt-1.5 text-[10px] uppercase tracking-[0.18em] text-zinc-500">{label}</p>
    </div>
  )
}

export default function CalendarCard({ now, countdown, delay }) {
  const nowMin = minutesOf(now)
  const target = new Date(countdown.target)
  const valid = !Number.isNaN(target.getTime())
  const remaining = valid ? target - now : 0
  const { d, h, m, s } = splitDuration(remaining)

  const timed = EVENTS.filter((e) => !e.allDay)
  const nextId = timed.find((e) => e.end > nowMin)?.id

  return (
    <Card delay={delay} className="p-5 md:p-6" hover={false}>
      <CardHeader icon={CalendarDays} title="Calendar" right={<span className="eyebrow">Nextcloud · synced</span>} />

      {/* highlighted countdown */}
      <motion.div whileHover={{ scale: 1.01 }} className="relative mb-5 overflow-hidden rounded-2xl border border-accent/20 bg-gradient-to-br from-accent/[0.09] to-transparent p-4 shadow-glow">
        <div className="mb-3 flex items-center gap-2 text-sm text-indigo-100">
          <Hourglass size={14} className="text-accent" />
          <span className="font-medium">{countdown.label || 'Countdown'}</span>
        </div>
        {valid && remaining > 0 ? (
          <div className="flex items-start gap-2.5">
            <Unit value={d} label="days" />
            <Unit value={h} label="hours" />
            <Unit value={m} label="min" />
            <Unit value={s} label="sec" />
          </div>
        ) : (
          <p className="text-sm text-zinc-400">{valid ? 'It’s time. Set the next milestone in settings.' : 'Pick a target date in settings.'}</p>
        )}
      </motion.div>

      <ul className="space-y-1.5">
        {EVENTS.map((e) => {
          const Icon = ICONS[e.icon] ?? CalendarDays
          const past = !e.allDay && e.end <= nowMin
          const next = e.id === nextId
          return (
            <motion.li key={e.id} whileHover={{ x: 3 }} className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${next ? 'border-sage/25 bg-sage/[0.07]' : 'border-transparent hover:bg-white/[0.03]'} ${past ? 'opacity-45' : ''}`}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${next ? 'border-sage/30 bg-sage/10 text-sage' : 'border-white/[0.07] bg-white/[0.04] text-zinc-400'}`}>
                <Icon size={16} strokeWidth={1.6} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-medium ${past ? 'line-through' : 'text-zinc-100'}`}>{e.title}</p>
                <p className="truncate text-xs text-zinc-500">{e.note}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm tabular-nums text-zinc-300">{e.allDay ? 'All day' : fmtTime(e.start)}</p>
                {next && <p className="text-[11px] text-sage">{e.start <= nowMin ? 'now' : fmtRelative(e.start - nowMin)}</p>}
              </div>
            </motion.li>
          )
        })}
      </ul>
    </Card>
  )
}
