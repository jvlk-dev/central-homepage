import { useCallback, useEffect, useMemo, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarClock, Dumbbell, LocateFixed, Plus } from 'lucide-react'
import Card, { CardHeader } from './Card'
import CheckCircle from './CheckCircle'
import { BLOCK_TYPES } from '../data/options'
import { ROW_HEIGHT } from '../lib/layout'
import { DAY_END, DAY_START, fmtTime, minutesOf } from '../lib/time'

export const SLOT = 30 // minutes per row
const SLOT_H = 48 // px per row
const SLOTS = Array.from({ length: (DAY_END - DAY_START) / SLOT }, (_, i) => DAY_START + i * SLOT)
const yOf = (min) => ((min - DAY_START) / SLOT) * SLOT_H

const TONES = {
  accent: { box: 'border-accent/25 bg-accent/[0.09] hover:bg-accent/[0.14]', bar: 'bg-accent', check: '#9aa8f5' },
  sage: { box: 'border-sage/25 bg-sage/[0.08] hover:bg-sage/[0.13]', bar: 'bg-sage', check: '#86c9ad' },
  gold: { box: 'border-gold/25 bg-gold/[0.08] hover:bg-gold/[0.13]', bar: 'bg-gold', check: '#e2bd7c' },
}

/** Side-by-side columns for overlapping blocks (like Teams / Outlook). */
function layoutBlocks(blocks) {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || b.dur - a.dur)
  const out = []
  let cluster = []
  let clusterEnd = 0

  const flush = () => {
    const colEnds = []
    const placed = cluster.map((b) => {
      let col = colEnds.findIndex((end) => end <= b.start)
      if (col === -1) col = colEnds.length
      colEnds[col] = b.start + b.dur
      return { block: b, col }
    })
    placed.forEach((p) => out.push({ ...p, cols: colEnds.length }))
    cluster = []
  }

  for (const b of sorted) {
    if (cluster.length && b.start >= clusterEnd) flush()
    clusterEnd = cluster.length ? Math.max(clusterEnd, b.start + b.dur) : b.start + b.dur
    cluster.push(b)
  }
  if (cluster.length) flush()
  return out
}

export default function Schedule({ now, blocks, events = [], timelineCalendar = '', onToggle, onAdd, onEdit, onToggleEvent, onEditEvent, delay }) {
  const scroller = useRef(null)
  const nowMin = minutesOf(now)
  const inRange = nowMin >= DAY_START && nowMin < DAY_END
  const timelineMode = !!timelineCalendar
  const allDayEvents = useMemo(() => (timelineMode ? events.filter((e) => e.allDay) : []), [events, timelineMode])

  // In calendar mode the grid is fed strictly by events from the designated timeline calendar.
  const items = useMemo(() => {
    if (!timelineMode) return blocks
    return events
      .filter((e) => !e.allDay)
      .map((e, i) => {
        const rawStart = e.start ?? DAY_START
        const start = Math.max(DAY_START, Math.min(rawStart, DAY_END - 1))
        const rawEnd = e.end ?? rawStart + 60
        const end = Math.max(start + 1, Math.min(DAY_END, rawEnd))
        return { id: e.id || `${e.uid ?? 'event'}-${i}`, title: e.title, start, dur: end - start, done: !!e.is_completed, type: 'work', event: e }
      })
  }, [blocks, events, timelineMode])

  const laidOut = useMemo(() => layoutBlocks(items), [items])
  const done = (timelineMode ? [...items.map((b) => b.done), ...allDayEvents.map((e) => !!e.is_completed)] : blocks.filter((b) => b.done)).filter(Boolean).length
  const total = timelineMode ? items.length + allDayEvents.length : blocks.length
  const workoutMins = timelineMode ? 0 : blocks.filter((b) => b.type === 'workout').reduce((s, b) => s + b.dur, 0)

  const scrollToNow = useCallback((smooth = true) => {
    const el = scroller.current
    if (!el) return
    const target = Math.max(0, yOf(Math.min(Math.max(minutesOf(new Date()), DAY_START), DAY_END)) - el.clientHeight / 3)
    el.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  useEffect(() => scrollToNow(false), [scrollToNow])

  const nextFree = () => Math.min(DAY_END - SLOT, Math.max(DAY_START, Math.ceil(nowMin / SLOT) * SLOT))

  return (
    <Card delay={delay} className={`flex flex-col p-5 md:p-6 ${ROW_HEIGHT}`} hover={false}>
      <CardHeader
        icon={CalendarClock}
        title="Today’s timeline"
        right={
          <div className="flex items-center gap-2">
            <button onClick={() => scrollToNow()} aria-label="Jump to now" className="grid h-8 w-8 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100">
              <LocateFixed size={14} />
            </button>
            <button onClick={() => onAdd(nextFree())} className="btn !px-3 !py-1.5 text-xs">
              <Plus size={14} />
              Add
            </button>
          </div>
        }
      />

      {timelineMode && allDayEvents.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {allDayEvents.map((e) => (
            <div key={e.id || e.uid} className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-sm">
              <CheckCircle checked={!!e.is_completed} onChange={() => onToggleEvent?.(e)} label={`Mark ${e.title} ${e.is_completed ? 'incomplete' : 'done'}`} size={16} />
              <button type="button" onClick={() => onEditEvent?.(e)} className="max-w-[12rem] truncate hover:text-white">
                {e.title}
              </button>
              <span className="text-zinc-500">All day</span>
            </div>
          ))}
        </div>
      )}

      {total === 0 ? (
        <p className="mb-3 rounded-xl border border-dashed border-white/10 px-3.5 py-2.5 text-xs text-zinc-500">
          {timelineMode ? 'No events in this calendar for today. Tap a time slot to add one.' : 'No blocks scheduled for today. Tap a time slot to add one.'}
        </p>
      ) : (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <span className="chip">
            {done}/{total} done
          </span>
          {workoutMins > 0 && (
            <span className="chip">
              <Dumbbell size={12} className="text-gold" />
              {workoutMins} min workout
            </span>
          )}
        </div>
      )}

      <div ref={scroller} className="relative -mx-2 h-[480px] min-h-0 overflow-y-auto overscroll-contain rounded-2xl px-2 lg:h-auto lg:flex-1">
        <div className="relative" style={{ height: SLOTS.length * SLOT_H }}>
          {/* 30-minute grid — every row is a button that creates a task */}
          {SLOTS.map((min) => {
            const hour = min % 60 === 0
            const past = inRange && min + SLOT <= nowMin
            return (
              <button
                key={min}
                onClick={() => onAdd(min)}
                aria-label={`Add task at ${fmtTime(min)}`}
                style={{ height: SLOT_H }}
                className={`group relative flex w-full items-start border-t text-left transition-colors hover:bg-white/[0.03] ${hour ? 'border-white/[0.08]' : 'border-dashed border-white/[0.04]'} ${past ? 'opacity-55' : ''}`}
              >
                <span className={`w-14 shrink-0 pt-1.5 text-[11px] tabular-nums ${hour ? 'text-zinc-500' : 'text-zinc-700'}`}>{fmtTime(min)}</span>
                <span className="mt-1.5 flex items-center gap-1 rounded-md px-1.5 text-[11px] text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  <Plus size={11} /> Add at {fmtTime(min)}
                </span>
              </button>
            )
          })}

          {/* blocks */}
          <div className="pointer-events-none absolute bottom-0 left-14 right-0 top-0">
            <AnimatePresence initial={false}>
              {laidOut.map(({ block: b, col, cols }) => {
                const tone = TONES[BLOCK_TYPES[b.type]?.tone ?? 'accent']
                const h = Math.max(22, (b.dur / SLOT) * SLOT_H - 3)
                const top = Math.min(yOf(b.start) + 1, SLOTS.length * SLOT_H - h - 1)
                const compact = h < 56
                return (
                  <motion.div
                    key={b.id}
                    layout
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: b.done ? 0.55 : 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.25 }}
                    whileHover={{ scale: 1.01 }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Edit ${b.title}`}
                    onClick={() => (timelineMode ? onEditEvent?.(b.event) : onEdit(b))}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), timelineMode ? onEditEvent?.(b.event) : onEdit(b))}
                    className={`pointer-events-auto absolute cursor-pointer overflow-hidden rounded-xl border backdrop-blur-sm transition-colors ${tone.box}`}
                    style={{ top, height: h, left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }}
                  >
                    <span className={`absolute inset-y-0 left-0 w-[3px] ${tone.bar}`} />
                    <div className={`flex h-full gap-2.5 pl-3.5 pr-2.5 ${compact ? 'items-center' : 'items-start pt-2.5'}`}>
                      <CheckCircle checked={b.done} onChange={() => (timelineMode ? onToggleEvent?.(b.event) : onToggle(b.id))} label={`Mark ${b.title} ${b.done ? 'incomplete' : 'done'}`} size={20} tone={tone.check} />
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-[13px] font-medium leading-tight ${b.done ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>{b.title}</p>
                        <p className="mt-0.5 truncate text-[11px] tabular-nums text-zinc-500">
                          {fmtTime(b.start)}–{fmtTime(b.start + b.dur)} · {b.dur} min
                        </p>
                      </div>
                      {b.type === 'workout' && !compact && <Dumbbell size={14} className="mt-0.5 shrink-0 text-gold/80" />}
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>

            {/* current-time indicator */}
            {inRange && (
              <div className="pointer-events-none absolute -left-14 right-0 z-10 flex items-center" style={{ top: yOf(nowMin) }}>
                <span className="w-14 -translate-y-1/2 pr-1.5 text-right">
                  <span className="rounded-md bg-blush/90 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-ink-950">{fmtTime(nowMin)}</span>
                </span>
                <span className="relative -ml-px h-2 w-2 -translate-y-1/2 rounded-full bg-blush">
                  <span className="absolute inset-0 animate-pulseRing rounded-full bg-blush" />
                </span>
                <span className="h-px flex-1 -translate-y-1/2 bg-gradient-to-r from-blush/80 to-blush/0" />
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
