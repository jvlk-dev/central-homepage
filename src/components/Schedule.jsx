import { useRef, useState } from 'react'
import { CalendarClock, LocateFixed, Plus } from 'lucide-react'
import Card, { CardHeader } from './Card'
import TimelineView, { SLOT, timelineDayBadge } from './TimelineView'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { ROW_HEIGHT } from '../lib/layout'

export { SLOT }

export default function Schedule({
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
  onOpenTimeline,
  delay,
}) {
  const desktop = useMediaQuery('(min-width: 1024px)')
  const viewRef = useRef(null)
  const [viewDate, setViewDate] = useState(today)
  const activeDate = desktop ? viewDate : today
  const isToday = activeDate === today
  const dayBadge = timelineDayBadge(activeDate, today)

  const addNext = () => {
    const target = viewRef.current?.getAddTarget()
    if (target) onAdd(target.start, target.date)
  }

  return (
    <Card
      delay={delay}
      className={`relative flex min-h-0 min-w-0 flex-col overflow-hidden p-5 md:p-6 ${ROW_HEIGHT} ${
        !isToday ? 'border border-amber-500/40 shadow-[0_0_15px_rgba(245,158,11,0.15)]' : ''
      }`}
      hover={false}
    >
      <CardHeader
        icon={CalendarClock}
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span>{isToday ? 'Today’s timeline' : 'Timeline'}</span>
            {dayBadge && (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium tabular-nums text-amber-200">
                {dayBadge}
              </span>
            )}
          </span>
        }
        right={
          <div className="flex items-center gap-2">
            {desktop && (
              <button onClick={() => viewRef.current?.scrollToNow()} aria-label="Jump to now" className="grid h-8 w-8 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100">
                <LocateFixed size={14} />
              </button>
            )}
            <button onClick={addNext} className="btn !px-3 !py-1.5 text-xs">
              <Plus size={14} />
              Add
            </button>
          </div>
        }
      />

      <TimelineView
        key={desktop ? 'full' : 'preview'}
        ref={viewRef}
        mode={desktop ? 'full' : 'preview'}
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
        onOpenTimeline={onOpenTimeline}
      />
    </Card>
  )
}
