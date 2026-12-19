export const DAY_START = 0 // full 24-hour timeline
export const DAY_END = 24 * 60 // ...through midnight
export const EVENT_SLOT = 30 // quick-add events align to 30-minute blocks

const pad = (n) => String(n).padStart(2, '0')

/** Minutes since midnight → "HH:MM". */
export const fmtTime = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`

export const minutesOf = (date) => date.getHours() * 60 + date.getMinutes()

/** Round up to the next 30-minute boundary (14:00 stays 14:00, 14:12 becomes 14:30). */
export const roundUpToSlot = (minutes, slot = EVENT_SLOT) => Math.ceil(minutes / slot) * slot

/** Default quick-add window: next 30-minute boundary, 30 minutes long, clamped inside the day. */
export function defaultEventTimes(date = new Date()) {
  const start = Math.min(roundUpToSlot(minutesOf(date)), DAY_END - EVENT_SLOT)
  return { start, end: start + EVENT_SLOT }
}

/** Local-date key (YYYY-MM-DD) — not toISOString, which would shift across midnight in UTC. */
export const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** "YYYY-MM-DD" → local Date at midnight. */
export const parseKey = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n)

/** How a viewed day relates to today: { direction: -1 past | 0 today | 1 future, days: signed day count, pastOrFuture }. */
export function dayRelation(viewedKey, todayKey) {
  const days = Math.round((parseKey(viewedKey) - parseKey(todayKey)) / 86_400_000)
  const direction = Math.sign(days)
  return { direction, days, pastOrFuture: direction < 0 ? 'past' : direction > 0 ? 'future' : null }
}

/** A Date on the viewed day carrying the real clock time (so time-of-day layout stays coherent). */
export const dateAtClock = (viewedKey, now = new Date()) => {
  const day = parseKey(viewedKey)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds())
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/** Czech date line: "Pondělí, 14. prosince". */
export const fmtDateCz = (date) =>
  `${capitalize(date.toLocaleDateString('cs-CZ', { weekday: 'long' }))}, ${date.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long' })}`

/** 24-hour clock with seconds, zero-padded: "16:38:51". */
export const fmtClock = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`

/** "prosinec 2026" */
export const fmtMonthYear = (date) => capitalize(date.toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' }))

/** "14. 12." */
export const fmtDayMonth = (date) => `${date.getDate()}. ${date.getMonth() + 1}.`

/** "morning" 05:00–11:59 · "afternoon" 12:00–17:59 · "evening" 18:00–04:59 */
export function periodOf(date) {
  const h = date.getHours()
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 18) return 'afternoon'
  return 'evening'
}

/** "1h 12m" / "25m" / "42s" from milliseconds. */
export function fmtSpan(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (h) return `${h}h ${m}m`
  if (m) return `${m}m`
  return `${total}s`
}

export function splitDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  }
}

/** Date → value for <input type="datetime-local">. */
export const toLocalInput = (date) => `${dateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`

export const uid = () => Math.random().toString(36).slice(2, 10)

/** Normalises user input to an http(s) URL, or '' when empty/invalid. */
export function toHttpUrl(input) {
  const v = (input ?? '').trim()
  if (!v) return ''
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : `http://${v}`).href
  } catch {
    return ''
  }
}

/** "just now" / "12m ago" / "3h ago" / "2d ago" for an ISO timestamp. */
export function fmtAgo(iso, now = Date.now()) {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000)
  if (Number.isNaN(minutes)) return ''
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`
  return `${Math.floor(minutes / 1440)}d ago`
}
