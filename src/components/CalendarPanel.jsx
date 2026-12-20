import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Cloud, CloudOff, Repeat } from 'lucide-react'
import Card from './Card'
import { eventsOn, monthGrid, timeLabel, upcoming } from '../lib/events'
import { ROW_HEIGHT } from '../lib/layout'
import { addDays, dateKey, fmtDateCz, fmtDayMonth, fmtMonthYear, parseKey } from '../lib/time'

const WEEKDAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']
const FALLBACK = '#9aa8f5'

function EventCard({ event, calendar, dateLabel, onClick }) {
  const color = calendar?.color ?? FALLBACK
  return (
    <motion.button layout type="button" onClick={onClick} whileHover={{ x: 2 }} title={event.readOnly ? 'Synced from Nextcloud' : undefined} className="flex w-full items-stretch gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3 text-left transition-colors hover:bg-white/[0.05]">
      <span className="w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-zinc-100">
          {event.title}
          {event.yearly && <Repeat size={11} className="shrink-0 text-zinc-600" aria-label="Repeats yearly" />}
          {event.readOnly && <Cloud size={11} className="shrink-0 text-zinc-600" aria-label="Synced from Nextcloud" />}
        </p>
        {event.note && <p className="mt-0.5 truncate text-xs text-zinc-500">{event.note}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between gap-1.5">
        <p className="text-xs tabular-nums text-zinc-300">
          {dateLabel && <span className="mr-1.5 text-zinc-500">{dateLabel}</span>}
          {timeLabel(event)}
        </p>
        <span className="rounded-full border px-2 py-0.5 text-[10px] font-medium" style={{ color, borderColor: `color-mix(in srgb, ${color} 30%, transparent)`, backgroundColor: `color-mix(in srgb, ${color} 10%, transparent)` }}>
          {calendar?.label ?? 'Calendar'}
        </span>
      </div>
    </motion.button>
  )
}

/** Month calendar with calendar tabs and a day agenda. Fills the same fixed height as the timeline. */
export default function CalendarPanel({ now, today, viewedDate, events, calendars, syncError, onAdd, onEdit, onChangeDate, onToday, tone, delay }) {
  const todayKey = today ?? dateKey(now)
  const selected = viewedDate ?? todayKey
  const isToday = selected === todayKey
  const [month, setMonth] = useState(() => {
    const d = parseKey(selected)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [tabId, setTabId] = useState('all')

  // The visible month follows the global viewed day (side navigation and the Day Picker move both).
  useEffect(() => {
    const d = parseKey(selected)
    setMonth((m) => (m.getFullYear() === d.getFullYear() && m.getMonth() === d.getMonth() ? m : new Date(d.getFullYear(), d.getMonth(), 1)))
  }, [selected])

  const tab = tabId === 'all' || calendars.some((c) => c.id === tabId) ? tabId : 'all' // a deleted calendar falls back to All
  const calOf = (e) => calendars.find((c) => c.id === e.calendarId)

  const grid = useMemo(() => monthGrid(month.getFullYear(), month.getMonth()), [month])
  const dots = useMemo(() => {
    const out = {}
    for (const cell of grid) out[cell.key] = eventsOn(events, cell.key, tab).map((e) => calendars.find((c) => c.id === e.calendarId)?.color ?? FALLBACK)
    return out
  }, [grid, events, calendars, tab])

  const dayEvents = eventsOn(events, selected, tab)
  const coming = useMemo(
    () => (isToday ? upcoming(events, addDays(parseKey(selected), 1), 45, tab).slice(0, 8) : []),
    [events, selected, tab, isToday],
  )

  const goMonth = (delta) => {
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1)
    const todayDate = parseKey(todayKey)
    const isTodayMonth = next.getFullYear() === todayDate.getFullYear() && next.getMonth() === todayDate.getMonth()
    onChangeDate?.(isTodayMonth ? todayKey : dateKey(next))
  }
  const goToday = () => onToday?.()
  const pick = (cell) => {
    onChangeDate?.(cell.key)
    if (!cell.inMonth) setMonth(new Date(cell.date.getFullYear(), cell.date.getMonth(), 1))
  }

  const navBtn = 'grid h-8 w-8 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100'

  return (
    <Card delay={delay} className={`relative flex min-h-0 min-w-0 flex-col overflow-hidden p-5 md:p-6 ${ROW_HEIGHT} ${tone?.card ?? ''}`} hover={false}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.04] text-zinc-300">
            <CalendarDays size={15} strokeWidth={1.75} />
          </span>
          <h2 className="text-sm font-medium tracking-wide text-zinc-200">Calendar</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => goMonth(-1)} aria-label="Previous month" className={navBtn}>
            <ChevronLeft size={15} />
          </button>
          <button onClick={goToday} className="rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:bg-white/10">
            Dnes
          </button>
          <button onClick={() => goMonth(1)} aria-label="Next month" className={navBtn}>
            <ChevronRight size={15} />
          </button>
          <button onClick={() => onAdd(selected)} className="btn ml-1 !px-3 !py-1.5 text-xs">
            <CalendarPlus size={14} />
            Event
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Calendars" className="no-scrollbar mb-4 flex max-w-full gap-1.5 overflow-x-auto px-1 pb-1">
        {[{ id: 'all', label: 'All', color: '#d4d7e0' }, ...calendars].map((c) => {
          const active = tab === c.id
          return (
            <button key={c.id} role="tab" aria-selected={active} onClick={() => setTabId(c.id)} className={`relative flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs transition-colors ${active ? 'border-white/20 text-zinc-50' : 'border-white/[0.07] text-zinc-400 hover:bg-white/[0.05]'}`}>
              {active && <motion.span layoutId="cal-tab" className="absolute inset-0 rounded-full bg-white/[0.09]" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <span className="relative h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
              <span className="relative">{c.label}</span>
            </button>
          )
        })}
      </div>

      {syncError && (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-gold/20 bg-gold/[0.06] px-3 py-2 text-xs text-gold">
          <CloudOff size={13} className="mt-px shrink-0" />
          <span>Nextcloud sync failed: {syncError}</span>
        </p>
      )}

      <p className="mb-2 text-sm font-medium text-zinc-300">{fmtMonthYear(month)}</p>
      <div className="grid grid-cols-7 text-center text-[10px] uppercase tracking-wider text-zinc-600">
        {WEEKDAYS.map((d) => (
          <span key={d} className="pb-1.5">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {grid.map((cell) => {
          const isToday = cell.key === todayKey
          const isSel = cell.key === selected
          const marks = dots[cell.key]
          return (
            <button key={cell.key} onClick={() => pick(cell)} aria-label={fmtDateCz(cell.date)} aria-pressed={isSel} className="group relative mx-auto flex h-10 w-full max-w-[3.25rem] flex-col items-center justify-center rounded-xl">
              {isSel && <motion.span layoutId="cal-sel" className={`absolute inset-0.5 rounded-xl ${tone?.cell ?? 'bg-accent/20 ring-1 ring-accent/40'}`} transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className={`relative text-[13px] tabular-nums transition-colors ${isToday ? 'font-semibold text-accent' : cell.inMonth ? 'text-zinc-200 group-hover:text-white' : 'text-zinc-700'}`}>{cell.date.getDate()}</span>
              <span className="relative mt-0.5 flex h-1 items-center gap-[3px]">
                {marks.slice(0, 3).map((c, i) => (
                  <span key={i} className="h-1 w-1 rounded-full" style={{ backgroundColor: c, opacity: cell.inMonth ? 1 : 0.4 }} />
                ))}
              </span>
              {isToday && !isSel && <span className="absolute inset-0.5 rounded-xl ring-1 ring-accent/30" />}
            </button>
          )
        })}
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-white/[0.06] pt-4">
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-zinc-200">{fmtDateCz(parseKey(selected))}</p>
          <p className="text-xs text-zinc-500">
            {dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}
          </p>
        </div>

        <div className="min-h-0 w-full min-w-0 max-w-full space-y-2 overflow-x-hidden pr-1 lg:max-h-none lg:flex-1 lg:overflow-y-auto">
          {dayEvents.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-center">
              <p className="text-sm text-zinc-500">No calendar events</p>
              <button onClick={() => onAdd(selected)} className="mt-1 text-xs text-accent hover:underline">
                Add an event
              </button>
            </div>
          )}
          {dayEvents.map((e) => (
            <EventCard key={e.id} event={e} calendar={calOf(e)} onClick={() => onEdit(e)} />
          ))}

          {coming.length > 0 && (
            <>
              <p className="eyebrow pb-0.5 pt-3">Coming up</p>
              {coming.map(({ event, key }) => (
                <EventCard key={`${event.id}-${key}`} event={event} calendar={calOf(event)} dateLabel={fmtDayMonth(parseKey(key))} onClick={() => onEdit(event)} />
              ))}
            </>
          )}
        </div>
      </div>
    </Card>
  )
}
