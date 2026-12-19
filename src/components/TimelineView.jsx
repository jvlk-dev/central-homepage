import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Dumbbell, Maximize2, Plus } from 'lucide-react'
import CheckCircle from './CheckCircle'
import { BLOCK_TYPES } from '../data/options'
import { DAY_END, DAY_START, addDays, dateKey, fmtDateCz, fmtTime, minutesOf, parseKey } from '../lib/time'

export const SLOT = 30 // minutes per row
export const PREVIEW_HOURS = 4
const SLOT_H = 48 // px per row
const SLOTS = Array.from({ length: (DAY_END - DAY_START) / SLOT }, (_, i) => DAY_START + i * SLOT)
const yOf = (min) => ((min - DAY_START) / SLOT) * SLOT_H
const DAY_MS = 86_400_000
const ROLL_THRESHOLD = 42

const TONES = {
  accent: { box: 'border-accent/25 bg-accent/[0.09] hover:bg-accent/[0.14]', bar: 'bg-accent', check: '#9aa8f5' },
  sage: { box: 'border-sage/25 bg-sage/[0.08] hover:bg-sage/[0.13]', bar: 'bg-sage', check: '#86c9ad' },
  gold: { box: 'border-gold/25 bg-gold/[0.08] hover:bg-gold/[0.13]', bar: 'bg-gold', check: '#e2bd7c' },
}

const dayRollVariants = {
  enter: (direction) => ({ y: direction >= 0 ? '100%' : '-100%', opacity: 0.25 }),
  center: { y: '0%', opacity: 1 },
  exit: (direction) => ({ y: direction >= 0 ? '-100%' : '100%', opacity: 0.15 }),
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

/** Click or drag a roll banner past the threshold to move one day up/down. */
function RollBanner({ delta, label, onRoll, align }) {
  const gesture = useRef({ y: null, dragging: false })
  const suppressClick = useRef(false)

  const resetGesture = () => { gesture.current = { y: null, dragging: false } }

  const handlePointerUp = (e) => {
    if (gesture.current.y == null) return
    const dy = e.clientY - gesture.current.y
    const moved = gesture.current.dragging || Math.abs(dy) > 8
    resetGesture()
    if (!moved) return
    suppressClick.current = true
    setTimeout(() => { suppressClick.current = false }, 60)
    const thresholdPassed = delta > 0 ? dy < -ROLL_THRESHOLD : dy > ROLL_THRESHOLD
    if (thresholdPassed) onRoll()
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (suppressClick.current) return
        onRoll()
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        // Mouse pointer events do not capture implicitly like touch does; without capture,
        // moving past the threshold leaves the button and the release is never observed.
        e.currentTarget.setPointerCapture?.(e.pointerId)
        gesture.current = { y: e.clientY, dragging: false }
      }}
      onPointerMove={(e) => {
        if (gesture.current.y == null) return
        if (Math.abs(e.clientY - gesture.current.y) > 8) gesture.current.dragging = true
      }}
      onPointerUp={handlePointerUp}
      onPointerCancel={resetGesture}
      onLostPointerCapture={resetGesture}
      className={`flex w-full touch-pan-x select-none items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/10 bg-zinc-900/50 py-2 text-[11px] text-zinc-400 transition-colors hover:border-amber-400/30 hover:bg-amber-500/[0.07] hover:text-amber-200 ${align === 'top' ? 'mb-1.5' : 'mt-1.5'}`}
    >
      {label}
    </button>
  )
}

export function timelineDayBadge(currentDate, today) {
  const daysFromToday = Math.round((parseKey(currentDate) - parseKey(today)) / DAY_MS)
  return daysFromToday < 0
    ? `◀ Past: ${fmtDateCz(parseKey(currentDate))} (${daysFromToday} days)`
    : daysFromToday > 0
      ? `▶ Future: ${fmtDateCz(parseKey(currentDate))} (+${daysFromToday} days)`
      : ''
}

const TimelineView = forwardRef(function TimelineView(
  {
    mode = 'full',
    now,
    today,
    date,
    blocks,
    events = [],
    timelineCalendar = '',
    onToggle,
    onAdd,
    onEdit,
    onToggleEvent,
    onEditEvent,
    onNavigate,
    onOpenTimeline,
  },
  ref,
) {
  const isFull = mode === 'full'
  const rootRef = useRef(null)
  const scroller = useRef(null)
  const scrollFrame = useRef(null)
  const scrollIntent = useRef('now')
  const rollLock = useRef(false)
  const todayKey = today || dateKey(now)
  const viewDate = date || todayKey
  const [direction, setDirection] = useState(0)
  const prevDate = useRef(viewDate)

  useEffect(() => {
    if (prevDate.current === viewDate) return
    const diff = Math.round((parseKey(viewDate) - parseKey(prevDate.current)) / DAY_MS)
    if (diff) setDirection(diff > 0 ? 1 : -1)
    prevDate.current = viewDate
  }, [viewDate])

  const nowMin = minutesOf(now)
  const daysFromToday = Math.round((parseKey(viewDate) - parseKey(todayKey)) / DAY_MS)
  const isToday = daysFromToday === 0
  const timelineMode = !!timelineCalendar

  const prevKey = dateKey(addDays(parseKey(viewDate), -1))
  const nextKey = dateKey(addDays(parseKey(viewDate), 1))

  const activeEvents = useMemo(
    () => events.filter((e) => !e.date || e.date === viewDate),
    [events, viewDate],
  )
  const allDayEvents = useMemo(() => (timelineMode ? activeEvents.filter((e) => e.allDay) : []), [activeEvents, timelineMode])

  // In calendar mode the grid is fed strictly by events from the designated timeline calendar.
  const items = useMemo(() => {
    if (!timelineMode) return blocks
    return activeEvents
      .filter((e) => !e.allDay)
      .map((e, i) => {
        const rawStart = e.start ?? DAY_START
        const start = Math.max(DAY_START, Math.min(rawStart, DAY_END - 1))
        const rawEnd = e.end ?? rawStart + 60
        const end = Math.max(start + 1, Math.min(DAY_END, rawEnd))
        return { id: e.id || `${e.uid ?? 'event'}-${i}`, title: e.title, start, dur: end - start, done: !!e.is_completed, type: 'work', event: e }
      })
    }, [blocks, activeEvents, timelineMode])

  const laidOut = useMemo(() => layoutBlocks(items), [items])
  const done = (timelineMode ? [...items.map((b) => b.done), ...allDayEvents.map((e) => !!e.is_completed)] : blocks.filter((b) => b.done)).filter(Boolean).length
  const total = timelineMode ? items.length + allDayEvents.length : blocks.length
  const workoutMins = timelineMode ? 0 : blocks.filter((b) => b.type === 'workout').reduce((s, b) => s + b.dur, 0)

  const previewSpan = PREVIEW_HOURS * 60
  const firstItemStart = items.length ? Math.min(...items.map((b) => b.start)) : DAY_START
  const windowAnchor = isToday ? Math.floor(nowMin / SLOT) * SLOT : Math.floor(firstItemStart / SLOT) * SLOT
  const windowStart = Math.min(Math.max(windowAnchor, DAY_START), DAY_END - previewSpan)
  const windowEnd = windowStart + previewSpan
  const previewSlots = useMemo(() => SLOTS.filter((min) => min >= windowStart && min < windowEnd), [windowStart, windowEnd])
  const windowHeight = previewSlots.length * SLOT_H
  const previewMinutes = windowEnd - windowStart
  const previewHours = previewMinutes / 60
  const previewHeading = !isToday
    ? 'Day preview'
    : previewMinutes >= 60
      ? `Next ${Number.isInteger(previewHours) ? previewHours : previewHours.toFixed(1)} ${previewHours === 1 ? 'hour' : 'hours'}`
      : `Next ${previewMinutes} min`

  const previewLayout = useMemo(() => {
    if (isFull) return []
    const visible = []
    for (const b of items) {
      const visStart = Math.max(b.start, windowStart)
      const visEnd = Math.min(b.start + b.dur, windowEnd)
      if (visEnd <= visStart) continue
      visible.push({ ...b, start: visStart, dur: visEnd - visStart, realStart: b.start, realDur: b.dur, original: b })
    }
    return layoutBlocks(visible)
  }, [isFull, items, windowStart, windowEnd])

  const laterItems = useMemo(
    () => (isFull ? [] : items.filter((b) => b.start >= windowEnd).sort((a, b) => a.start - b.start)),
    [isFull, items, windowEnd],
  )

  const scrollToNow = useCallback((smooth = true) => {
    if (!isFull) return
    const el = scroller.current
    if (!el) return
    const target = Math.max(0, yOf(Math.min(Math.max(minutesOf(new Date()), DAY_START), DAY_END)) - el.clientHeight / 3)
    el.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'auto' })
  }, [isFull])

  // An exiting day may detach its node after the new day attaches, so ignore null callbacks.
  const setScroller = useCallback((node) => {
    if (!node) return
    scroller.current = node
    const intent = scrollIntent.current
    if (intent === 'top') node.scrollTop = 0
    else if (intent === 'bottom') node.scrollTop = node.scrollHeight
  }, [])

  const applyScrollIntent = useCallback(() => {
    if (!isFull) {
      scrollIntent.current = 'now'
      return
    }
    const el = scroller.current
    if (!el) return
    const intent = scrollIntent.current
    if (intent === 'bottom') el.scrollTop = el.scrollHeight
    else if (intent === 'top') el.scrollTop = 0
    else if (isToday) scrollToNow(intent === 'now-smooth')
    else el.scrollTop = 0
    scrollIntent.current = 'now'
  }, [isFull, isToday, scrollToNow])

  useEffect(() => {
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(applyScrollIntent)
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [viewDate, applyScrollIntent])

  const rollDay = (delta) => {
    if (rollLock.current) return
    rollLock.current = true
    setTimeout(() => { rollLock.current = false }, 420)
    setDirection(delta)
    scrollIntent.current = delta > 0 ? 'top' : 'bottom'
    onNavigate?.(dateKey(addDays(parseKey(viewDate), delta)))
  }

  useEffect(() => {
    if (!isFull) return undefined
    const root = rootRef.current
    const el = scroller.current
    const frame = scrollFrame.current
    if (!root || !el || !frame) return undefined

    // Native wheel scrolling latches to the scroller hit at gesture start; during a day roll
    // that node is translated away and replaced, which stalls scrolling until the latch clears.
    // Drive the active scroller ourselves so wheel scrolling is independent of hit testing.
    const onWheel = (e) => {
      if (e.defaultPrevented || e.ctrlKey) return
      const active = scroller.current
      if (!active) return
      const rect = scrollFrame.current?.getBoundingClientRect()
      if (!rect) return
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? active.clientHeight : 1
      const delta = e.deltaY * unit
      if (!delta) return
      e.preventDefault()
      const atTop = active.scrollTop <= 1
      const atBottom = active.scrollTop + active.clientHeight >= active.scrollHeight - 1
      if ((atTop && delta < 0) || (atBottom && delta > 0)) {
        if (!rollLock.current) rollDay(delta > 0 ? 1 : -1)
        return
      }
      active.scrollTop += delta
    }

    let touch = null
    const onTouchStart = (e) => {
      if (e.touches.length !== 1) {
        touch = null
        return
      }
      touch = { y: e.touches[0].clientY, scrollTop: el.scrollTop, consumed: false }
    }
    const onTouchMove = (e) => {
      if (!touch || touch.consumed || e.touches.length !== 1 || rollLock.current) return
      const scrollDelta = touch.y - e.touches[0].clientY
      if (!scrollDelta) return
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight)
      const desired = touch.scrollTop + scrollDelta
      const overDown = desired - maxScroll
      const overUp = -desired
      const atTop = el.scrollTop <= 1
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1
      if ((atBottom && scrollDelta > 0) || (atTop && scrollDelta < 0)) e.preventDefault()
      if (overDown >= ROLL_THRESHOLD) {
        touch.consumed = true
        e.preventDefault()
        rollDay(1)
      } else if (overUp >= ROLL_THRESHOLD) {
        touch.consumed = true
        e.preventDefault()
        rollDay(-1)
      }
    }
    const clearTouch = () => { touch = null }

    root.addEventListener('wheel', onWheel, { passive: false, capture: true })
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', clearTouch)
    el.addEventListener('touchcancel', clearTouch)
    return () => {
      root.removeEventListener('wheel', onWheel, { capture: true })
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', clearTouch)
      el.removeEventListener('touchcancel', clearTouch)
    }
  }, [viewDate, isFull, onNavigate])

  const jumpToToday = () => {
    if (isToday) return
    setDirection(daysFromToday < 0 ? 1 : -1)
    scrollIntent.current = 'now-smooth'
    onNavigate?.(todayKey)
  }

  const nextFree = useCallback(
    () => Math.min(DAY_END - SLOT, Math.max(DAY_START, Math.ceil(nowMin / SLOT) * SLOT)),
    [nowMin],
  )

  useImperativeHandle(ref, () => ({
    scrollToNow,
    nextFree,
    getAddTarget: () => ({ start: isToday ? nextFree() : Math.min(DAY_END - SLOT, Math.max(DAY_START, 9 * 60)), date: viewDate }),
  }), [scrollToNow, nextFree, isToday, viewDate])

  const renderRows = (slots) =>
    slots.map((min) => {
      const hour = min % 60 === 0
      const past = isToday && min + SLOT <= nowMin
      return (
        <button
          key={min}
          onClick={() => onAdd(min, viewDate)}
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
    })

  const renderBlock = ({ block: b, col, cols }, offsetMin, containerHeight) => {
    const tone = TONES[BLOCK_TYPES[b.type]?.tone ?? 'accent']
    const h = Math.max(22, (b.dur / SLOT) * SLOT_H - 3)
    const top = Math.min(yOf(b.start) - yOf(offsetMin) + 1, containerHeight - h - 1)
    const compact = h < 56
    const realStart = b.realStart ?? b.start
    const realDur = b.realDur ?? b.dur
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
        onClick={() => (timelineMode ? onEditEvent?.(b.event) : onEdit(b.original ?? b))}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), timelineMode ? onEditEvent?.(b.event) : onEdit(b.original ?? b))}
        className={`pointer-events-auto absolute cursor-pointer overflow-hidden rounded-xl border transition-colors md:backdrop-blur-sm ${tone.box}`}
        style={{ top, height: h, left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }}
      >
        <span className={`absolute inset-y-0 left-0 w-[3px] ${tone.bar}`} />
        <div className={`flex h-full gap-2.5 pl-3.5 pr-2.5 ${compact ? 'items-center' : 'items-start pt-2.5'}`}>
          <CheckCircle checked={b.done} onChange={() => (timelineMode ? onToggleEvent?.(b.event) : onToggle(b.id))} label={`Mark ${b.title} ${b.done ? 'incomplete' : 'done'}`} size={20} tone={tone.check} />
          <div className="min-w-0 flex-1">
            <p className={`truncate text-[13px] font-medium leading-tight ${b.done ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>{b.title}</p>
            <p className="mt-0.5 truncate text-[11px] tabular-nums text-zinc-500">
              {fmtTime(realStart)}–{fmtTime(realStart + realDur)} · {realDur} min
            </p>
          </div>
          {b.type === 'workout' && !compact && <Dumbbell size={14} className="mt-0.5 shrink-0 text-gold/80" />}
        </div>
      </motion.div>
    )
  }

  const renderBlockLayer = (laid, offsetMin, containerHeight, showNow) => (
    <div className="pointer-events-none absolute bottom-0 left-14 right-0 top-0">
      <AnimatePresence initial={false}>
        {laid.map((entry) => renderBlock(entry, offsetMin, containerHeight))}
      </AnimatePresence>

      {/* current-time indicator (today only) */}
      {showNow && (
        <div data-now-indicator className="pointer-events-none absolute -left-14 right-0 z-10 flex items-center" style={{ top: yOf(nowMin) - yOf(offsetMin) }}>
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
  )

  const dayPanel = (
    <motion.div
      key={viewDate}
      custom={direction}
      variants={dayRollVariants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      ref={setScroller}
      className="absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2"
    >
      <RollBanner delta={-1} align="top" label={`↑ Roll into ${fmtDateCz(parseKey(prevKey))}`} onRoll={() => rollDay(-1)} />

      <div className="relative w-full min-w-0" style={{ height: SLOTS.length * SLOT_H }}>
        {renderRows(SLOTS)}
        {renderBlockLayer(laidOut, DAY_START, SLOTS.length * SLOT_H, isToday && nowMin >= DAY_START && nowMin < DAY_END)}
      </div>

      <RollBanner delta={1} align="bottom" label={`↓ Roll into ${fmtDateCz(parseKey(nextKey))}`} onRoll={() => rollDay(1)} />
    </motion.div>
  )

  return (
    <div ref={rootRef} className={isFull ? 'relative flex min-h-0 flex-1 flex-col' : 'flex flex-col'}>
      {timelineMode && allDayEvents.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {allDayEvents.map((e) => (
            <div key={e.id || e.uid} className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-300">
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
          {timelineMode
            ? `No events in this calendar for ${isToday ? 'today' : fmtDateCz(parseKey(viewDate))}. Tap a time slot to add one.`
            : isToday
              ? 'No blocks scheduled for today. Tap a time slot to add one.'
              : 'No blocks scheduled for this day. Tap a time slot to add one.'}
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

      {isFull ? (
        <>
          <div ref={scrollFrame} className="relative -mx-2 min-h-0 flex-1 overflow-hidden rounded-2xl">
            <AnimatePresence initial={false} custom={direction}>{dayPanel}</AnimatePresence>
          </div>

          {!isToday && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-4">
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                onClick={jumpToToday}
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-zinc-950/90 px-4 py-2 text-xs font-medium text-amber-100 shadow-[0_0_15px_rgba(245,158,11,0.15)] transition-colors hover:bg-amber-500/15"
              >
                <span aria-hidden>⚡</span>
                Jump to Today
              </motion.button>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">{previewHeading}</p>

          {previewSlots.length > 0 ? (
            <div className="relative -mx-2 overflow-hidden rounded-2xl px-2">
              <div className="relative w-full min-w-0" style={{ height: windowHeight }}>
                {renderRows(previewSlots)}
                {renderBlockLayer(previewLayout, windowStart, windowHeight, isToday && nowMin >= windowStart && nowMin < windowEnd)}
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-white/10 px-3.5 py-2.5 text-xs text-zinc-500">
              {isToday ? 'No more time slots today. Open the full timeline to check the day.' : 'No time slots in this preview. Open the full timeline to check the day.'}
            </p>
          )}

          {laterItems.length > 0 && (
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">
              <span className="font-medium text-zinc-400">{isToday ? 'Later today:' : 'Later that day:'}</span>{' '}
              {laterItems.map((b, i) => (
                <span key={`${b.id}-${i}`}>
                  {i > 0 && ' · '}
                  {fmtTime(b.start)} {b.title}
                </span>
              ))}
            </p>
          )}

          <button
            type="button"
            onClick={onOpenTimeline}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10"
          >
            <Maximize2 size={14} />
            Open full timeline
          </button>
        </>
      )}
    </div>
  )
})

export default TimelineView
