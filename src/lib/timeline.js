import { addDays, dateKey, fmtTime, parseKey } from './time'

/** Calendar ids are `dav:<serverId>` in the UI and just `<serverId>` on the server. */
export const normalizeCalendarId = (id) => (typeof id === 'string' && id.startsWith('dav:') ? id.slice(4) : id) || ''

export const isSameCalendar = (a, b) => {
  const left = normalizeCalendarId(a)
  return !!left && left === normalizeCalendarId(b)
}

/** Timestamp (ms) when an event finishes; all-day ends are exclusive dates at local midnight. */
export function eventEndMs(event) {
  if (!event) return NaN
  if (event.allDay) {
    const key = event.remoteEnd || event.date
    return key ? parseKey(key).getTime() : NaN
  }
  return Date.parse(event.remoteEnd ?? '')
}

/** Unfinished: selected timeline calendar, already ended, still not completed. */
export const isUnfinishedTask = (event, selectedCalendarId, now) => {
  if (!isSameCalendar(event.remoteCalendarId ?? event.calendarId, selectedCalendarId)) return false
  if (event.is_completed) return false
  const end = eventEndMs(event)
  return Number.isFinite(end) && end < now.getTime()
}

export const taskTimeLabel = (event) => {
  if (event.allDay) return 'All day'
  return `${fmtTime(event.start)}–${fmtTime(event.end)}`
}

const addLocalDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds())

/** Next times for the Evening Goodbye triage actions. `baseDate` is the viewed day ("tomorrow" is relative to it). */
export function rescheduleTimes(event, mode, customValue, baseDate = new Date()) {
  if (event.allDay) {
    const startKey = typeof event.remoteStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(event.remoteStart) ? event.remoteStart : event.date
    const endKey = typeof event.remoteEnd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(event.remoteEnd) ? event.remoteEnd : dateKey(addDays(parseKey(startKey), 1))
    if (mode === 'custom' && customValue) {
      const picked = new Date(customValue)
      if (!Number.isNaN(picked.getTime())) {
        const duration = Math.max(60_000, Date.parse(`${endKey}T00:00:00`) - Date.parse(`${startKey}T00:00:00`) || 3_600_000)
        const start = picked
        const end = new Date(start.getTime() + duration)
        return { allDay: false, start: start.toISOString(), end: end.toISOString() }
      }
    }
    const tomorrow = addDays(parseKey(startKey), 1)
    const days = Math.max(1, Math.round((parseKey(endKey) - parseKey(startKey)) / 86_400_000) || 1)
    return { allDay: true, start: dateKey(tomorrow), end: dateKey(addDays(tomorrow, days)) }
  }

  const originalStart = new Date(event.remoteStart)
  const originalEnd = new Date(event.remoteEnd)
  const duration = Math.max(60_000, originalEnd.getTime() - originalStart.getTime() || 3_600_000)
  let start
  if (mode === 'tomorrow-0900') {
    start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + 1, 9, 0, 0, 0)
  } else if (mode === 'plus-one-day') {
    start = addLocalDay(Number.isNaN(originalStart.getTime()) ? baseDate : originalStart)
  } else if (mode === 'custom' && customValue) {
    start = new Date(customValue)
  } else {
    return null
  }
  if (Number.isNaN(start.getTime())) return null
  return { allDay: false, start: start.toISOString(), end: new Date(start.getTime() + duration).toISOString() }
}
