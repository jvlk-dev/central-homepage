export const DAY_START = 6 * 60 // timeline starts 06:00
export const DAY_END = 24 * 60 // ...and runs to midnight

const pad = (n) => String(n).padStart(2, '0')

/** Minutes since midnight → "HH:MM". */
export const fmtTime = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`

export const minutesOf = (date) => date.getHours() * 60 + date.getMinutes()

/** Local-date key (YYYY-MM-DD) — not toISOString, which would shift across midnight in UTC. */
export const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** morning 05:00–11:59 · afternoon 12:00–17:59 · evening 18:00–04:59 */
export function periodOf(date) {
  const h = date.getHours()
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 18) return 'afternoon'
  return 'evening'
}

/** "in 1h 12m" / "in 25m" / "now" from a minute delta. */
export function fmtRelative(mins) {
  if (mins <= 0) return 'now'
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `in ${h ? `${h}h ` : ''}${m}m`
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
  const v = input.trim()
  if (!v) return ''
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `http://${v}`)
    return url.href
  } catch {
    return ''
  }
}
