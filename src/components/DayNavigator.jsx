import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, dateKey, fmtDateCz, parseKey } from '../lib/time'

const btn =
  'pointer-events-auto grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-zinc-900/70 text-zinc-300 shadow-lg backdrop-blur-md transition-colors hover:bg-white/10 hover:text-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 md:h-10 md:w-10'

/** Fixed previous/next day buttons on the viewport edges (below modal sheets, which use z-50). */
export default function DayNavigator({ viewedDate, onNavigate }) {
  const prev = dateKey(addDays(parseKey(viewedDate), -1))
  const next = dateKey(addDays(parseKey(viewedDate), 1))

  return (
    <>
      <div className="pointer-events-none fixed inset-y-0 left-0 z-40 flex items-center pl-1.5 md:pl-3">
        <button type="button" onClick={() => onNavigate(-1)} aria-label={`Previous day: ${fmtDateCz(parseKey(prev))}`} title={`Previous day: ${fmtDateCz(parseKey(prev))}`} className={btn}>
          <ChevronLeft size={18} />
        </button>
      </div>
      <div className="pointer-events-none fixed inset-y-0 right-0 z-40 flex items-center pr-1.5 md:pr-3">
        <button type="button" onClick={() => onNavigate(1)} aria-label={`Next day: ${fmtDateCz(parseKey(next))}`} title={`Next day: ${fmtDateCz(parseKey(next))}`} className={btn}>
          <ChevronRight size={18} />
        </button>
      </div>
    </>
  )
}
