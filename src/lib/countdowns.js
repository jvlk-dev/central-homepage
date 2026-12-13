import { nextOccurrence } from './events'

/**
 * Resolves a countdown to { label, target (Date), kind, missing }.
 * Event-bound countdowns follow their calendar event (and roll to the next year for yearly events).
 */
export function resolveCountdown(cd, events, now) {
  if (cd.mode === 'event') {
    const ev = events.find((e) => e.id === cd.eventId)
    if (!ev) return { label: cd.label || 'Removed event', target: null, kind: 'event', missing: true }
    return { label: cd.label || ev.title, target: nextOccurrence(ev, now), kind: 'event', event: ev }
  }
  const target = new Date(cd.target)
  return { label: cd.label || 'Countdown', target: Number.isNaN(target.getTime()) ? null : target, kind: 'custom', missing: Number.isNaN(target.getTime()) }
}
