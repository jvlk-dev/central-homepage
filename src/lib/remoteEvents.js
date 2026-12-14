import { SWATCHES } from '../data/options'
import { addDays, dateKey, parseKey } from './time'

/*
 * Turns the server's calendar JSON ({ id, calendarId, title, location, description, allDay, start, end }) into the app's event
 * shape: one entry per local day ({ id, title, calendarId, date, allDay, start, end (minutes), note, readOnly }).
 * Timed events arrive as UTC instants and are shown in the device's time zone; an event that spans midnight is cut at midnight.
 */

const MAX_DAYS = 31
export const REMOTE_PREFIX = 'dav:'

export const remoteCalendars = (calendars) =>
  calendars.map((c, i) => ({ id: `${REMOTE_PREFIX}${c.id}`, serverId: c.id, label: c.label, color: c.color ?? SWATCHES[i % SWATCHES.length], remote: true }))

function* eachDay(from, toExclusive) {
  let day = from
  for (let n = 0; day < toExclusive && n < MAX_DAYS; n++) {
    yield day
    day = addDays(day, 1)
  }
}

export function toUiEvents(serverEvents) {
  const out = []
  for (const e of serverEvents) {
    const base = {
      title: e.title,
      calendarId: `${REMOTE_PREFIX}${e.calendarId}`,
      remoteCalendarId: e.calendarId,
      uid: e.uid,
      allDay: e.allDay,
      note: e.location || e.description || '',
      yearly: false,
      readOnly: true, // cannot be edited here (changes happen in Nextcloud); deleting is possible unless it repeats
      recurring: !!e.recurring,
      remoteId: e.id, // the server's id, needed to delete it
      remoteStart: e.start,
      remoteEnd: e.end,
      is_completed: !!e.is_completed,
      completed_at: e.completed_at ?? null,
    }
    const idFor = (first, key) => (first ? `${REMOTE_PREFIX}${e.id}` : `${REMOTE_PREFIX}${e.id}#${key}`)

    if (e.allDay) {
      let first = true
      for (const day of eachDay(parseKey(e.start), parseKey(e.end))) {
        const key = dateKey(day)
        out.push({ ...base, id: idFor(first, key), date: key })
        first = false
      }
      continue
    }

    const start = new Date(e.start)
    const end = new Date(e.end)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue
    const lastMoment = new Date(Math.max(end.getTime() - 1, start.getTime())) // an event ending exactly at midnight stays on its own day
    let first = true
    for (const day of eachDay(new Date(start.getFullYear(), start.getMonth(), start.getDate()), addDays(lastMoment, 1))) {
      const next = addDays(day, 1)
      const from = Math.max(start.getTime(), day.getTime())
      const to = Math.min(end.getTime(), next.getTime())
      const key = dateKey(day)
      out.push({ ...base, id: idFor(first, key), date: key, start: Math.round((from - day.getTime()) / 60_000), end: Math.round((Math.max(to, from) - day.getTime()) / 60_000) })
      first = false
    }
  }
  return out
}

/** The POST /api/calendar/events body for an event drafted in the editor (date + minutes in the device's time zone). */
export function toCreatePayload(event) {
  const base = { calendarId: event.calendarId.slice(REMOTE_PREFIX.length), title: event.title, description: event.note ?? '', allDay: !!event.allDay }
  if (event.allDay) return { ...base, start: event.date, end: dateKey(addDays(parseKey(event.date), 1)) }
  const day = parseKey(event.date)
  const at = (minutes) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes).toISOString()
  return { ...base, start: at(event.start), end: at(event.end) }
}

export const isRemoteCalendar = (calendarId) => calendarId.startsWith(REMOTE_PREFIX)
