import { useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarClock, Hourglass, Pencil, Plus, Timer } from 'lucide-react'
import Card, { CardHeader } from './Card'
import { resolveCountdown } from '../lib/countdowns'
import { fmtDateCz, fmtClock, splitDuration } from '../lib/time'

function Unit({ value, label }) {
  return (
    <div className="min-w-0 flex-1 text-center">
      <div className="relative h-11 overflow-hidden rounded-xl border border-white/[0.08] bg-black/25">
        <motion.div key={value} initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }} className="grid h-full place-items-center text-xl font-semibold tabular-nums text-zinc-50">
          {String(value).padStart(2, '0')}
        </motion.div>
      </div>
      <p className="mt-1.5 text-[10px] uppercase tracking-[0.16em] text-zinc-500">{label}</p>
    </div>
  )
}

function Tile({ cd, info, now, onEdit }) {
  const remaining = info.target ? info.target - now : 0
  const live = info.target && remaining > 0
  const { d, h, m, s } = splitDuration(remaining)
  const Kind = info.kind === 'event' ? CalendarClock : Timer

  return (
    <motion.div layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} whileHover={{ y: -2 }} className="group relative overflow-hidden rounded-2xl border border-accent/15 bg-gradient-to-br from-accent/[0.07] to-transparent p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-100">{info.label}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500">
            <Kind size={11} />
            {info.kind === 'event' ? 'Calendar event' : 'Custom date'}
          </p>
        </div>
        <button onClick={() => onEdit(cd)} aria-label={`Edit ${info.label}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-zinc-500 transition-colors hover:bg-white/10 hover:text-zinc-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100">
          <Pencil size={13} />
        </button>
      </div>

      {live ? (
        <div className="flex gap-2">
          <Unit value={d} label="days" />
          <Unit value={h} label="hrs" />
          <Unit value={m} label="min" />
          <Unit value={s} label="sec" />
        </div>
      ) : (
        <p className="grid h-[4.1rem] place-items-center rounded-xl border border-dashed border-white/10 text-sm text-zinc-500">{info.missing ? 'Pick a target in Edit' : 'Reached'}</p>
      )}

      {info.target && (
        <p className="mt-3 truncate text-xs tabular-nums text-zinc-500">
          {fmtDateCz(info.target)} · {fmtClock(info.target).slice(0, 5)}
        </p>
      )}
    </motion.div>
  )
}

/** Multiple countdowns side by side, soonest first. Bound to a calendar event or a custom date. */
export default function Countdowns({ now, countdowns, events, onAdd, onEdit, delay }) {
  const tiles = useMemo(() => {
    const t = now.getTime()
    return countdowns
      .map((cd) => ({ cd, info: resolveCountdown(cd, events, now) }))
      .sort((a, b) => (a.info.target && a.info.target > t ? a.info.target - t : Infinity) - (b.info.target && b.info.target > t ? b.info.target - t : Infinity))
    // The order only needs to change when the set changes or a timer expires; re-sorting each second is cheap and keeps it correct.
  }, [countdowns, events, now])

  return (
    <Card delay={delay} className="p-5 md:p-6" hover={false}>
      <CardHeader
        icon={Hourglass}
        title="Countdowns"
        right={
          <button onClick={onAdd} className="btn !px-3 !py-1.5 text-xs">
            <Plus size={14} />
            Add
          </button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {tiles.map(({ cd, info }) => (
            <Tile key={cd.id} cd={cd} info={info} now={now} onEdit={onEdit} />
          ))}
        </AnimatePresence>
        <motion.button layout onClick={onAdd} whileHover={{ y: -2 }} className="grid min-h-[9.5rem] place-items-center rounded-2xl border border-dashed border-white/10 text-zinc-500 transition-colors hover:border-white/25 hover:text-zinc-200">
          <span className="flex flex-col items-center gap-2 text-xs">
            <span className="grid h-9 w-9 place-items-center rounded-full border border-white/10">
              <Plus size={16} />
            </span>
            {tiles.length ? 'New countdown' : 'No countdowns yet. Create one'}
          </span>
        </motion.button>
      </div>
    </Card>
  )
}
