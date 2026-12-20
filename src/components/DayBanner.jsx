import { ArrowLeft, CalendarClock } from 'lucide-react'
import { dayTone } from '../lib/dayTone'
import { dayRelation, fmtDateCz, parseKey } from '../lib/time'

/** Shown when the viewed day is not today: direction, date, relative day count and a one-click return to today. */
export default function DayBanner({ viewedDate, today, onToday }) {
  const relation = dayRelation(viewedDate, today)
  if (relation.direction === 0) return null

  const isPast = relation.direction < 0
  const count = Math.abs(relation.days)
  const relative = isPast ? `${count} ${count === 1 ? 'day' : 'days'} ago` : `+${count} ${count === 1 ? 'day' : 'days'}`
  const tone = dayTone(relation)

  return (
    <div role="status" aria-live="polite" className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2.5 md:mb-5 ${tone.banner}`}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <CalendarClock size={14} />
          {isPast ? 'Past day' : 'Future day'}
        </span>
        <span className="opacity-50">·</span>
        <span className="tabular-nums">{fmtDateCz(parseKey(viewedDate))}</span>
        <span className="rounded-full border border-white/10 bg-black/15 px-2 py-0.5 text-[11px] tabular-nums">{relative}</span>
      </p>
      <button
        type="button"
        onClick={onToday}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/15"
      >
        <ArrowLeft size={13} />
        Back to today
      </button>
    </div>
  )
}
