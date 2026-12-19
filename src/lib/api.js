/*
 * Thin client for the Express backend (server/api.js).
 * Any failure (server down, static hosting that answers /api with index.html, timeout) rejects, and the
 * sync hooks fall back to the localStorage copy.
 */

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/** A 4xx means the server understood and refused; retrying the same payload will never succeed. */
export const isRejection = (e) => e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429

async function request(path, { method = 'GET', body, form, timeout = 8000 } = {}) {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? form : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(timeout),
  })
  if (!res.ok) {
    const detail = await res.json().catch(() => null)
    throw new ApiError(res.status, detail?.error ?? res.statusText)
  }
  return res.status === 204 ? null : res.json()
}

/* ---------- settings (apps, calendars, countdowns, preferences) ---------- */
let settingsRequest = null
/** Several hooks ask for the settings document on mount; they share one request. */
export function fetchSettings() {
  settingsRequest ??= request('/api/settings').finally(() => {
    settingsRequest = null
  })
  return settingsRequest
}
export const saveSettings = (patch) => request('/api/settings', { method: 'POST', body: patch })

/* ---------- wallpaper ---------- */
export const WALLPAPER_MAX_BYTES = 15 * 1024 * 1024

export async function uploadWallpaper(file) {
  const form = new FormData()
  form.append('file', file)
  const { url, mobileUrl } = await request('/api/upload/wallpaper', { method: 'POST', form, timeout: 60_000 })
  return { url, mobileUrl: mobileUrl || '' }
}

/* ---------- QuickLaunch icons ---------- */
export const ICON_MAX_BYTES = 1024 * 1024
export const ICON_ACCEPT = 'image/png,image/svg+xml,image/webp'

export async function uploadIcon(file) {
  const form = new FormData()
  form.append('file', file)
  const { url } = await request('/api/upload/icon', { method: 'POST', form, timeout: 30_000 })
  return url
}

/* ---------- integrations (credentials are write-only: the server only reports whether a secret is set) ---------- */
export const integrationsApi = {
  get: () => request('/api/integrations'),
  save: (patch) => request('/api/integrations', { method: 'PUT', body: patch }),
}

/* ---------- Nextcloud calendar, synced by the server ---------- */
export const calendarApi = {
  /** { configured, syncedAt, error, warnings, calendars: [{ id, label, color }], events: [...] } for the inclusive UTC day range. */
  events: (from, to) => request(`/api/calendar/events?from=${from}&to=${to}`),
  /** Syncs now and reports the outcome: { configured, syncedAt, error, warnings, calendars: n, events: n }. */
  sync: () => request('/api/calendar/sync', { method: 'POST', timeout: 60_000 }),
  /** Writes a new event to Nextcloud: { calendarId, title, description, allDay, start, end }. Timed: ISO instants. All-day: YYYY-MM-DD (end exclusive). */
  create: (event) => request('/api/calendar/events', { method: 'POST', body: event, timeout: 30_000 }),
  /** Deletes an event (server event id) from Nextcloud. Repeating events are refused by the server. */
  remove: (id) => request(`/api/calendar/events/${encodeURIComponent(id)}`, { method: 'DELETE', timeout: 30_000 }),
}

/* ---------- timeline completion overlay, rescheduling and deletion (by event UID) ---------- */
export const timelineApi = {
  list: (date, calendarId) => request(`/api/timeline?date=${encodeURIComponent(date)}${calendarId ? `&calendarId=${encodeURIComponent(calendarId)}` : ''}`),
  toggle: (uid, calendarId) => request(`/api/timeline/${encodeURIComponent(uid)}/toggle`, { method: 'POST', body: { calendarId } }),
  reschedule: (uid, payload) => request(`/api/timeline/${encodeURIComponent(uid)}/reschedule`, { method: 'POST', body: payload, timeout: 30_000 }),
  remove: (uid) => request(`/api/timeline/${encodeURIComponent(uid)}`, { method: 'DELETE', timeout: 30_000 }),
}

/* ---------- briefing items (news cards + server notices pushed by n8n or imported from RSS) ---------- */
export const briefingApi = {
  /** Live active cards when called without options; a day range (ISO instants) for historical views, optionally with dismissed cards. */
  list: ({ from, to, includeDismissed } = {}) => {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    if (includeDismissed) params.set('includeDismissed', 'true')
    const query = params.toString()
    return request(`/api/briefing${query ? `?${query}` : ''}`)
  },
  setTts: (id, include) => request(`/api/briefing/${encodeURIComponent(id)}`, { method: 'PATCH', body: { include_in_tts: include } }),
  dismiss: (id) => request(`/api/briefing/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  clear: (kind) => request(`/api/briefing?kind=${kind}`, { method: 'DELETE' }),
}

/* ---------- recorded daily weather (live readings for today, archive lookups for past days) ---------- */
export const weatherApi = {
  recordDay: (summary) => request('/api/weather/day', { method: 'POST', body: summary }),
  getDay: ({ date, lat, lon, tz }) => {
    const params = new URLSearchParams({ date, lat: String(lat), lon: String(lon) })
    if (tz) params.set('tz', tz)
    return request(`/api/weather/day?${params.toString()}`)
  },
}

/* ---------- schedule blocks: { id, title, start (min), dur (min), type, done } <-> schedule_blocks rows ---------- */
const pad = (n) => String(n).padStart(2, '0')
const toHHMM = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}` // 1440 -> "24:00"
const fromHHMM = (s) => {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + m
}

const blockToRow = (b, date) => ({ id: b.id, title: b.title, start_time: toHHMM(b.start), end_time: toHHMM(b.start + b.dur), category: b.type, is_completed: !!b.done, date })
const blockFromRow = (r) => ({ id: r.id, title: r.title, start: fromHHMM(r.start_time), dur: fromHHMM(r.end_time) - fromHHMM(r.start_time), type: r.category, done: r.is_completed })

/** Adapter used by useSyncedList; `scope` is the YYYY-MM-DD the timeline is showing. */
export const scheduleApi = {
  load: async (date) => (await request(`/api/schedule?date=${date}`)).map(blockFromRow),
  save: (block, date) => request('/api/schedule', { method: 'POST', body: blockToRow(block, date) }),
  remove: (id) => request(`/api/schedule/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  fingerprint: (block) => JSON.stringify(blockToRow(block, '')),
}
