import { addDays, dateKey, fmtTime, parseKey } from './time'

/*
 * Calendar event: { id, title, calendarId, date: 'YYYY-MM-DD', allDay, start, end (minutes), note, yearly }
 * `yearly` events (birthdays) recur on the same month/day every year.
 */

export const occursOn = (event, key) => event.date === key || (event.yearly && event.date.slice(5) === key.slice(5))

const byTime = (a, b) => (a.allDay ? -1 : 0) - (b.allDay ? -1 : 0) || (a.start ?? 0) - (b.start ?? 0)

/** Events on a given day, optionally limited to one calendar. */
export const eventsOn = (events, key, calendarId = 'all') =>
  events.filter((e) => occursOn(e, key) && (calendarId === 'all' || e.calendarId === calendarId)).sort(byTime)

const startOf = (event, dayDate) =>
  new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), 0, event.allDay ? 0 : event.start)

const endOf = (event, dayDate) =>
  event.allDay ? addDays(dayDate, 1) : new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), 0, event.end)

/** The occurrence a countdown should aim at: the first one that hasn't finished yet (or the only one, if it doesn't repeat). */
export function nextOccurrence(event, now) {
  const base = parseKey(event.date)
  if (!event.yearly) return startOf(event, base)
  for (let year = now.getFullYear(); year <= now.getFullYear() + 1; year++) {
    const day = new Date(year, base.getMonth(), base.getDate())
    if (endOf(event, day) > now) return startOf(event, day)
  }
  return startOf(event, new Date(now.getFullYear() + 1, base.getMonth(), base.getDate()))
}

/** Upcoming events (next `days` days), expanded per occurrence, oldest first. */
export function upcoming(events, from, days = 60, calendarId = 'all') {
  const out = []
  for (let i = 0; i < days; i++) {
    const key = dateKey(addDays(from, i))
    for (const e of eventsOn(events, key, calendarId)) out.push({ event: e, key })
  }
  return out
}

/** Short "14:00–15:00" / "All day" label. */
export const timeLabel = (e) => (e.allDay ? 'All day' : `${fmtTime(e.start)}–${fmtTime(e.end)}`)

/** 6×7 grid of date keys for a month, weeks starting Monday. */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(year, month, 1 - offset + i)
    return { key: dateKey(d), date: d, inMonth: d.getMonth() === month }
  })
}
