import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { dayToneFor } from '../lib/dayTone'
import { monthGrid } from '../lib/events'
import { fmtDateCz, fmtDayMonth, fmtMonthYear, parseKey } from '../lib/time'

const WEEKDAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']
const navBtn = 'grid h-8 w-8 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100'

/** Calendar button next to Settings: shows the viewed date and opens a month grid to jump to any day. */
export default function DayPicker({ viewedDate, today, isToday, onPickDay, onToday }) {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => {
    const d = parseKey(viewedDate)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const d = parseKey(viewedDate)
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
  }, [open, viewedDate])

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const grid = useMemo(() => monthGrid(month.getFullYear(), month.getMonth()), [month])
  const goMonth = (delta) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1))
  const label = isToday ? 'Today' : fmtDayMonth(parseKey(viewedDate))
  const tone = dayToneFor(viewedDate, today)
  const pickerTone = tone?.picker ?? 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-white/10 md:bg-white/[0.05]'

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Pick a day: ${isToday ? 'Today' : fmtDateCz(parseKey(viewedDate))}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex h-11 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors md:px-3.5 md:backdrop-blur-xl ${pickerTone}`}
      >
        <CalendarDays size={16} />
        <span className="hidden tabular-nums sm:inline">{label}</span>
      </button>

      {open && (
        <div role="dialog" aria-label="Pick a day" className="fixed left-1/2 top-[4.5rem] z-40 w-[min(18rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-2xl border border-white/10 bg-ink-800/95 p-3 shadow-2xl backdrop-blur-2xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:translate-x-0">
          <div className="mb-2 flex items-center justify-between gap-1">
            <button type="button" onClick={() => goMonth(-1)} aria-label="Previous month" className={navBtn}>
              <ChevronLeft size={15} />
            </button>
            <p className="text-sm font-medium text-zinc-200">{fmtMonthYear(month)}</p>
            <button type="button" onClick={() => goMonth(1)} aria-label="Next month" className={navBtn}>
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[10px] uppercase tracking-wider text-zinc-600">
            {WEEKDAYS.map((d) => (
              <span key={d} className="pb-1">
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {grid.map((cell) => {
              const isTodayCell = cell.key === today
              const isViewed = cell.key === viewedDate
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    onPickDay(cell.key)
                    setOpen(false)
                  }}
                  aria-label={fmtDateCz(cell.date)}
                  aria-pressed={isViewed}
                  className="group relative mx-auto flex h-9 w-full max-w-[2.5rem] items-center justify-center rounded-xl"
                >
                  {isViewed && <span className={`absolute inset-0.5 rounded-xl ${tone?.cell ?? 'bg-accent/20 ring-1 ring-accent/40'}`} />}
                  <span className={`relative text-[13px] tabular-nums transition-colors ${isTodayCell ? 'font-semibold text-accent' : cell.inMonth ? 'text-zinc-200 group-hover:text-white' : 'text-zinc-700'}`}>{cell.date.getDate()}</span>
                  {isTodayCell && !isViewed && <span className="absolute inset-0.5 rounded-xl ring-1 ring-accent/30" />}
                </button>
              )
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-white/[0.06] pt-2">
            <span className="truncate text-[11px] text-zinc-500">{isToday ? 'Today' : fmtDateCz(parseKey(viewedDate))}</span>
            <button
              type="button"
              onClick={() => {
                onToday()
                setOpen(false)
              }}
              className="rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:bg-white/10"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
