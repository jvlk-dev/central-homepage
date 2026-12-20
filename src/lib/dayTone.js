import { dayRelation } from './time'

const TONES = {
  past: {
    card: '!border-2 !border-amber-400/60 ring-1 ring-inset ring-amber-400/15 shadow-[0_0_28px_-14px_rgba(251,191,36,0.65)]',
    banner: 'border-amber-400/55 bg-amber-500/[0.09] text-amber-100',
    badge: 'border-amber-400/50 bg-amber-500/15 text-amber-100',
    panel: 'bg-amber-500/[0.03] ring-1 ring-inset ring-amber-400/20',
    cell: 'bg-amber-500/20 ring-1 ring-amber-400/50',
    picker: 'border-amber-400/60 bg-amber-500/10 text-amber-100 hover:bg-amber-500/15',
  },
  future: {
    card: '!border-2 !border-accent/60 ring-1 ring-inset ring-accent/15 shadow-[0_0_28px_-14px_rgba(154,168,245,0.65)]',
    banner: 'border-accent/55 bg-accent/[0.09] text-indigo-100',
    badge: 'border-accent/50 bg-accent/15 text-indigo-100',
    panel: 'bg-accent/[0.03] ring-1 ring-inset ring-accent/20',
    cell: 'bg-accent/20 ring-1 ring-accent/50',
    picker: 'border-accent/60 bg-accent/10 text-indigo-100 hover:bg-accent/15',
  },
}

/** Distinct warm (past) / cool (future) treatments for days other than today. */
export function dayTone(relation) {
  if (!relation || relation.direction === 0) return null
  return TONES[relation.direction < 0 ? 'past' : 'future']
}

export function dayToneFromDays(days) {
  if (!days) return null
  return TONES[days < 0 ? 'past' : 'future']
}

export function dayToneFor(viewedDate, today) {
  return dayTone(dayRelation(viewedDate, today))
}
