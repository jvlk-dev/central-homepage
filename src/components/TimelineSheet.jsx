import { useEffect, useRef, useState } from 'react'
import { LocateFixed, Plus } from 'lucide-react'
import Sheet from './Sheet'
import TimelineView, { timelineDayBadge } from './TimelineView'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { fmtDateCz, parseKey } from '../lib/time'

export default function TimelineSheet({
  open,
  onClose,
  now,
  today,
  blocks,
  events = [],
  timelineCalendar = '',
  onToggle,
  onAdd,
  onEdit,
  onToggleEvent,
  onEditEvent,
}) {
  const desktop = useMediaQuery('(min-width: 1024px)')
  const viewRef = useRef(null)
  const [viewDate, setViewDate] = useState(today)

  useEffect(() => {
    setViewDate(today)
  }, [open, today])

  useEffect(() => {
    if (open && desktop) onClose()
  }, [open, desktop, onClose])

  if (desktop) return null

  const isToday = viewDate === today
  const dayBadge = timelineDayBadge(viewDate, today)

  const addNext = () => {
    const target = viewRef.current?.getAddTarget()
    if (target) onAdd(target.start, target.date)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isToday ? 'Today’s timeline' : 'Timeline'}
      panelClassName="h-[90dvh] md:h-auto"
      bodyClassName="flex min-h-0 flex-1 flex-col overflow-hidden overscroll-contain px-4 pb-4"
    >
      <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium tabular-nums ${dayBadge ? 'border-amber-500/40 bg-amber-500/10 text-amber-200' : 'border-white/[0.08] bg-white/[0.04] text-zinc-400'}`}>
          {dayBadge || fmtDateCz(parseKey(viewDate))}
        </span>
        <div className="flex items-center gap-2">
          <button onClick={() => viewRef.current?.scrollToNow()} aria-label="Jump to now" className="grid h-8 w-8 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100">
            <LocateFixed size={14} />
          </button>
          <button onClick={addNext} className="btn !px-3 !py-1.5 text-xs">
            <Plus size={14} />
            Add
          </button>
        </div>
      </div>

      <TimelineView
        ref={viewRef}
        mode="full"
        now={now}
        today={today}
        blocks={blocks}
        events={events}
        timelineCalendar={timelineCalendar}
        onToggle={onToggle}
        onAdd={onAdd}
        onEdit={onEdit}
        onToggleEvent={onToggleEvent}
        onEditEvent={onEditEvent}
        onDateChange={setViewDate}
      />
    </Sheet>
  )
}
