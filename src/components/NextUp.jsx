import { motion } from 'framer-motion'
import { ArrowRight, Radio } from 'lucide-react'
import { fmtTime } from '../lib/time'

const pad = (n) => String(n).padStart(2, '0')
const hms = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}
const clock = (ms) => fmtTime(new Date(ms).getHours() * 60 + new Date(ms).getMinutes())

/** High-visibility banner: the next scheduled item and the time left until it starts. */
export default function NextUp({ now, schedule, done, total, isToday = true }) {
  const { current, next } = schedule
  const focus = next ?? current // when nothing follows, spotlight what is running
  const t = now.getTime()
  const pct = total ? Math.round((done / total) * 100) : 0

  return (
    <div className="relative overflow-hidden rounded-2xl border border-accent/25 bg-gradient-to-br from-accent/[0.14] via-accent/[0.05] to-transparent p-4 shadow-glow md:p-5">
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-accent/15 blur-3xl" />

      <p className="relative flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-indigo-200">
        <span className="relative grid h-2 w-2 place-items-center">
          <span className="absolute inset-0 animate-pulseRing rounded-full bg-accent" />
          <span className="h-2 w-2 rounded-full bg-accent" />
        </span>
        {next ? 'Next up' : current ? 'Happening now' : 'All clear'}
      </p>

      {focus ? (
        <motion.div key={focus.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="relative mt-3 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold leading-snug text-zinc-50 md:text-xl">{focus.title}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm tabular-nums text-zinc-400">
              {clock(focus.startMs)}–{clock(focus.endMs)}
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: focus.color ?? '#9aa8f5' }} />
                {focus.source}
              </span>
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-2xl font-light tabular-nums text-zinc-50 md:text-3xl">{hms(next ? next.startMs - t : current.endMs - t)}</p>
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">{next ? 'until start' : 'remaining'}</p>
          </div>
        </motion.div>
      ) : (
        <p className="relative mt-3 text-sm text-zinc-400">Nothing scheduled {isToday ? 'today' : 'for this day'}.</p>
      )}

      {next && current && (
        <p className="relative mt-3 flex items-center gap-2 border-t border-white/[0.07] pt-3 text-xs text-zinc-400">
          <Radio size={12} className="text-sage" />
          Now: <span className="truncate text-zinc-200">{current.title}</span>
          <ArrowRight size={11} className="shrink-0 text-zinc-600" />
          <span className="shrink-0 tabular-nums">ends {clock(current.endMs)}</span>
        </p>
      )}

      {total > 0 && (
      <div className="relative mt-4 flex items-center gap-3">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-accent/70 to-sage/80" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
        </div>
        <span className="text-[11px] tabular-nums text-zinc-500">
          {done}/{total} tasks
        </span>
      </div>
      )}
    </div>
  )
}
