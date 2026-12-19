import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import multer from 'multer'
import sharp from 'sharp'
import * as briefing from './briefing.js'
import * as weather from './weather.js'
import { db, ICONS_DIR, UPLOADS_DIR } from './db.js'
import { CaldavError, createEvent, deleteObject, updateEventTime } from './caldav.js'
import { HttpError, bad, isObject } from './http.js'
import { isCaldavConfigured, publicConfig, readConfig, updateConfig } from './integrations.js'
import { cacheEvent, calendarSnapshot, findCalendar, findEvent, findEventsByUid, replaceCachedEvent, scheduleCalendarSync, scheduleFeedSync, syncCalendar, uncacheEvent, uncacheEventsByUid } from './sync.js'

/* ---------- validation helpers ---------- */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/
const KEY_RE = /^[\w.-]{1,64}$/

function str(body, field, { max = 200, required = false } = {}) {
  const v = body[field]
  if (v === undefined || v === null || v === '') {
    if (required) throw bad(`"${field}" is required`)
    return null
  }
  if (typeof v !== 'string' || v.length > max) throw bad(`"${field}" must be a string of at most ${max} characters`)
  return v
}

function pattern(body, field, re, hint, required = true) {
  const v = str(body, field, { max: 32, required })
  if (v !== null && !re.test(v)) throw bad(`"${field}" must look like ${hint}`)
  return v
}

function num(value, field, { min = -Infinity, max = Infinity, integer = false } = {}) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    throw bad(`"${field}" must be a number between ${min} and ${max}`)
  }
  return n
}

const requireBody = (req) => {
  if (!isObject(req.body)) throw bad('Expected a JSON object body')
  return req.body
}

/* ---------- row -> JSON ---------- */
const blockOut = (r) => ({ ...r, is_completed: !!r.is_completed })

/* ---------- statements ---------- */
const sql = {
  allSettings: db.prepare('SELECT key, value FROM settings'),
  upsertSetting: db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
  deleteSetting: db.prepare('DELETE FROM settings WHERE key = ?'),

  blocksByDate: db.prepare('SELECT * FROM schedule_blocks WHERE date = ? ORDER BY start_time, rowid'),
  blockById: db.prepare('SELECT * FROM schedule_blocks WHERE id = ?'),
  upsertBlock: db.prepare(`
    INSERT INTO schedule_blocks (id, title, start_time, end_time, category, is_completed, date)
    VALUES (@id, @title, @start_time, @end_time, @category, @is_completed, @date)
    ON CONFLICT(id) DO UPDATE SET title = excluded.title, start_time = excluded.start_time, end_time = excluded.end_time,
      category = excluded.category, is_completed = excluded.is_completed, date = excluded.date`),
  deleteBlock: db.prepare('DELETE FROM schedule_blocks WHERE id = ?'),

  allTimelineMeta: db.prepare('SELECT * FROM timeline_task_meta'),
  timelineMetaByUid: db.prepare('SELECT * FROM timeline_task_meta WHERE event_uid = ?'),
  upsertTimelineMeta: db.prepare(`
    INSERT INTO timeline_task_meta (event_uid, calendar_id, is_completed, completed_at, updated_at)
    VALUES (@event_uid, @calendar_id, @is_completed, @completed_at, CURRENT_TIMESTAMP)
    ON CONFLICT(event_uid) DO UPDATE SET calendar_id = excluded.calendar_id, is_completed = excluded.is_completed,
      completed_at = excluded.completed_at, updated_at = CURRENT_TIMESTAMP`),
  deleteTimelineMeta: db.prepare('DELETE FROM timeline_task_meta WHERE event_uid = ?'),
}

// Integration credentials have their own write-only endpoints (/integrations); the generic document store never exposes them.
const PRIVATE_KEYS = new Set(['integrations'])

const readSettings = () =>
  Object.fromEntries(
    sql.allSettings
      .all()
      .filter(({ key }) => !PRIVATE_KEYS.has(key))
      .map(({ key, value }) => [key, JSON.parse(value)]),
  )

/* ---------- uploads ---------- */
// Wallpapers: SVG is deliberately excluded, served from our own origin it could carry script.
const IMAGE_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' }
const MAX_UPLOAD = 15 * 1024 * 1024

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD, files: 1 },
  fileFilter: (_req, file, cb) => (IMAGE_EXT[file.mimetype] ? cb(null, true) : cb(bad('Only JPEG, PNG, WebP, GIF or AVIF images are allowed'))),
})

/** Only one wallpaper is ever in use, so drop the previous uploads once a new one is saved. */
function pruneWallpapers(keep) {
  const kept = new Set(Array.isArray(keep) ? keep : [keep])
  for (const name of fs.readdirSync(UPLOADS_DIR)) {
    if (name.startsWith('wallpaper-') && !kept.has(name)) fs.rm(path.join(UPLOADS_DIR, name), { force: true }, () => {})
  }
}

// App icons: PNG, WebP or SVG. The type is decided from the file content, not from what the browser claims.
const MAX_ICON = 1024 * 1024
const ICON_BAD_SVG = /<script|<foreignObject|<iframe|<object|<embed|<!ENTITY|\son[a-z]+\s*=|javascript:/i
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function sniffIcon(buf) {
  if (buf.length > 8 && buf.subarray(0, 8).equals(PNG_MAGIC)) return '.png'
  if (buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return '.webp'
  const head = buf.toString('utf8', 0, 4096)
  if (/<svg[\s>]/i.test(head)) {
    if (ICON_BAD_SVG.test(buf.toString('utf8'))) throw bad('That SVG contains scripts or external entities, so it was rejected')
    return '.svg'
  }
  return null
}

const iconUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_ICON, files: 1 } })

/** Icons that no QuickLaunch app references any more are deleted (after an hour, so an upload that is still being edited survives). */
function pruneIcons(apps) {
  if (!Array.isArray(apps)) return
  const used = new Set(apps.map((a) => (typeof a?.icon === 'string' ? path.posix.basename(a.icon) : '')))
  const cutoff = Date.now() - 3600_000
  for (const name of fs.readdirSync(ICONS_DIR)) {
    const file = path.join(ICONS_DIR, name)
    if (!used.has(name) && fs.statSync(file).mtimeMs < cutoff) fs.rm(file, { force: true }, () => {})
  }
}

/* ---------- integrations ---------- */
const sameSecret = (a, b) => {
  const hash = (v) => crypto.createHash('sha256').update(v).digest()
  return crypto.timingSafeEqual(hash(a), hash(b))
}

/** Writes to /briefing from outside (n8n) must carry the webhook token configured in Customize. */
function requireWebhookToken(req, _res, next) {
  const expected = readConfig().briefing.token
  if (!expected) throw new HttpError(403, 'The briefing webhook is disabled. Set a webhook token in Customize → Integrations first.')
  const given = /^Bearer\s+(.+)$/i.exec(req.get('authorization') ?? '')?.[1] ?? req.get('x-briefing-token') ?? ''
  if (!given || !sameSecret(given.trim(), expected)) throw new HttpError(401, 'Missing or invalid webhook token. Send "Authorization: Bearer <token>".')
  next()
}

const DAY_MS = 86_400_000
const dayMs = (key) => Date.parse(`${key}T00:00:00Z`)

function dateParam(value, name) {
  if (value === undefined) return null
  if (typeof value !== 'string' || !DATE_RE.test(value) || Number.isNaN(dayMs(value))) throw bad(`Query parameter "${name}" must be YYYY-MM-DD`)
  return value
}

/** Events overlapping the inclusive day range [from, to] (UTC days). Defaults to the next seven days. */
function eventsBetween(events, from, to) {
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS
  const fromMs = from ? dayMs(from) : today
  const toMs = (to ? dayMs(to) : fromMs + 7 * DAY_MS) + DAY_MS
  if (toMs <= fromMs || toMs - fromMs > 93 * DAY_MS) throw bad('"to" must not be before "from", and the range may span at most 92 days')
  return events.filter((e) => {
    const s = e.allDay ? dayMs(e.start) : Date.parse(e.start)
    const end = e.allDay ? dayMs(e.end) : Date.parse(e.end)
    return s < toMs && Math.max(end, s + 1) > fromMs
  })
}

/* ---------- routes ---------- */
export const api = express.Router()

api.use(express.json({ limit: '1mb' }))

api.get('/health', (_req, res) => {
  db.prepare('SELECT 1').get()
  res.json({ ok: true })
})

// Wallpaper upload (multipart, field "file") — re-encoded to capped WebP sizes so phones never decode a 4K texture.
api.post('/upload/wallpaper', upload.single('file'), async (req, res) => {
  if (!req.file) throw bad('Attach an image as the "file" form field')
  const stamp = Date.now()
  const desktopName = `wallpaper-${stamp}.webp`
  const mobileName = `wallpaper-${stamp}-mobile.webp`
  const encode = (edge, quality) =>
    sharp(req.file.buffer, { failOn: 'none' })
      .rotate()
      .resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
      .webp({ quality, effort: 4 })

  try {
    await Promise.all([
      encode(1920, 82).toFile(path.join(UPLOADS_DIR, desktopName)),
      encode(1280, 76).toFile(path.join(UPLOADS_DIR, mobileName)),
    ])
  } catch (e) {
    console.warn('Wallpaper processing failed:', e.message)
    await Promise.all([desktopName, mobileName].map((name) => fs.promises.rm(path.join(UPLOADS_DIR, name), { force: true }).catch(() => {})))
    throw bad('That image could not be processed. Try a JPEG, PNG, WebP, GIF or AVIF file.')
  }

  pruneWallpapers([desktopName, mobileName])
  res.status(201).json({ url: `/uploads/${desktopName}`, mobileUrl: `/uploads/${mobileName}` })
})

// QuickLaunch icon upload (multipart, field "file"): PNG, WebP or SVG up to 1 MB, stored in data/uploads/icons/
api.post('/upload/icon', iconUpload.single('file'), async (req, res) => {
  if (!req.file) throw bad('Attach an image as the "file" form field')
  const ext = sniffIcon(req.file.buffer)
  if (!ext) throw bad('Icons must be PNG, SVG or WebP images')
  const name = `icon-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`
  await fs.promises.writeFile(path.join(ICONS_DIR, name), req.file.buffer)
  res.status(201).json({ url: `/uploads/icons/${name}` })
})

// Settings: one JSON document per top-level key (settings, apps, calendars, countdowns, ...)
api.get('/settings', (_req, res) => res.json(readSettings()))

api.post('/settings', (req, res) => {
  const entries = Object.entries(requireBody(req))
  for (const [key] of entries) {
    if (!KEY_RE.test(key)) throw bad(`Invalid settings key "${key}"`)
    if (PRIVATE_KEYS.has(key)) throw bad(`"${key}" is managed through /api/${key}`)
  }
  db.transaction(() => {
    for (const [key, value] of entries) {
      // null deletes the key so it falls back to the client default
      if (value === null) sql.deleteSetting.run(key)
      else sql.upsertSetting.run(key, JSON.stringify(value))
    }
  })()
  const apps = entries.find(([key]) => key === 'apps')
  if (apps) pruneIcons(apps[1])
  res.json(readSettings())
})

// Integration credentials: secrets are accepted but never returned (only "hasPassword" / "hasToken")
api.get('/integrations', (_req, res) => res.json(publicConfig()))

api.put('/integrations', (req, res) => {
  const body = requireBody(req)
  updateConfig(body)
  if (body.caldav !== undefined) scheduleCalendarSync()
  if (body.briefing?.rssFeeds !== undefined) scheduleFeedSync()
  res.json(publicConfig())
})

// Nextcloud calendar, synced server-side (see sync.js) and served from the cache
// Server-side details (CalDAV addresses) stay on the server.
const publicEvent = ({ href, ...event }) => event
const publicCalendar = ({ url, ...calendar }) => calendar

const normalizeCalendarId = (id) => (typeof id === 'string' && id.startsWith('dav:') ? id.slice(4) : id) || ''

const metaOut = (row) => row && ({
  event_uid: row.event_uid,
  uid: row.event_uid,
  calendar_id: row.calendar_id,
  is_completed: !!row.is_completed,
  completed_at: row.completed_at ?? null,
  updated_at: row.updated_at ?? null,
})

/** CalDAV controls existence and time; timeline_task_meta overlays completion. */
function withTimelineMeta(events) {
  const meta = new Map(sql.allTimelineMeta.all().map((row) => [row.event_uid, row]))
  return events.map((event) => {
    const m = meta.get(event.uid)
    return { ...publicEvent(event), is_completed: !!m?.is_completed, completed_at: m?.completed_at ?? null }
  })
}

api.get('/calendar/events', (req, res) => {
  const { events, calendars, ...status } = calendarSnapshot()
  const calendarId = req.query.calendarId ?? req.query.calendar_id
  let inRange = eventsBetween(events, dateParam(req.query.from, 'from'), dateParam(req.query.to, 'to'))
  if (calendarId) inRange = inRange.filter((e) => e.calendarId === normalizeCalendarId(calendarId))
  res.json({ ...status, calendars: calendars.map(publicCalendar), events: withTimelineMeta(inRange) })
})

api.post('/calendar/sync', async (_req, res) => {
  const { events, calendars, ...status } = await syncCalendar()
  res.json({ ...status, calendars: calendars.length, events: events.length })
})

/** Validates a new event: all-day events take YYYY-MM-DD dates (end exclusive, default next day), timed ones ISO instants with a zone. */
function eventInput(body) {
  const title = str(body, 'title', { required: true })
  const description = str(body, 'description', { max: 2000 }) ?? ''
  const allDay = body.allDay === true

  if (allDay) {
    const start = pattern(body, 'start', DATE_RE, 'YYYY-MM-DD')
    if (Number.isNaN(dayMs(start))) throw bad('"start" is not a real date')
    const end = pattern(body, 'end', DATE_RE, 'YYYY-MM-DD', false) ?? new Date(dayMs(start) + DAY_MS).toISOString().slice(0, 10)
    if (Number.isNaN(dayMs(end)) || end <= start || dayMs(end) - dayMs(start) > 366 * DAY_MS) throw bad('"end" must be after "start" and at most a year later')
    return { title, description, allDay, start, end }
  }

  const instant = (field) => {
    const v = str(body, field, { max: 40, required: true })
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(v) || Number.isNaN(Date.parse(v))) throw bad(`"${field}" must be an ISO date-time with a time zone, e.g. 2026-12-24T18:00:00Z`)
    return new Date(v)
  }
  const start = instant('start')
  const end = instant('end')
  if (end <= start || end - start > 366 * DAY_MS) throw bad('"end" must be after "start" and at most a year later')
  return { title, description, allDay, start, end }
}

const caldavOr502 = async (work) => {
  try {
    return await work()
  } catch (e) {
    if (e instanceof CaldavError) throw new HttpError(502, e.message, true)
    throw e
  }
}

// Creates the event in Nextcloud (PUT <calendar>/<uuid>.ics) and returns it; the cache is patched at once, then a sync confirms it.
api.post('/calendar/events', async (req, res) => {
  const body = requireBody(req)
  const input = eventInput(body)
  const config = readConfig().caldav
  if (!isCaldavConfigured(config)) throw new HttpError(409, 'Nextcloud is not connected. Set it up in Customize → Calendar integration.')
  const id = str(body, 'calendarId', { required: true })
  const calendar = findCalendar(id.startsWith('dav:') ? id.slice(4) : id)
  if (!calendar) throw new HttpError(404, 'Unknown calendar. Sync Nextcloud first so its calendars are known.')
  const event = await caldavOr502(() => createEvent(config, calendar, input))
  cacheEvent(event)
  syncCalendar({ fresh: true })
  res.status(201).json(publicEvent(event))
})

// Deletes the event object in Nextcloud. Repeating events are refused: deleting one would delete the whole series.
api.delete('/calendar/events/:id', async (req, res) => {
  const event = findEvent(req.params.id)
  if (!event) throw new HttpError(404, 'Event not found. It may already have been removed.')
  if (event.recurring) throw new HttpError(409, 'This event repeats. Deleting it here would remove the whole series, so delete it in Nextcloud.')
  const config = readConfig().caldav
  await caldavOr502(() => deleteObject(config, findCalendar(event.calendarId), event.href))
  uncacheEvent(event.id)
  sql.deleteTimelineMeta.run(event.uid)
  syncCalendar({ fresh: true })
  res.status(204).end()
})

/* ---------- timeline events + completion overlay ---------- */

// Today's timeline events. With calendarId (or calendar_id) only that calendar is returned.
api.get('/timeline', (req, res) => {
  const date = dateParam(req.query.date, 'date') ?? new Date().toISOString().slice(0, 10)
  const { events, calendars, ...status } = calendarSnapshot()
  const calendarId = normalizeCalendarId(req.query.calendarId ?? req.query.calendar_id ?? '')
  const inDay = eventsBetween(events, date, date).filter((e) => !calendarId || e.calendarId === calendarId)
  res.json({ ...status, calendars: calendars.map(publicCalendar), date, events: withTimelineMeta(inDay) })
})

api.post('/timeline/:uid/toggle', (req, res) => {
  const uid = req.params.uid
  const body = isObject(req.body) ? req.body : {}
  const event = findEventsByUid(uid)[0]
  const calendarId = normalizeCalendarId(body.calendarId ?? body.calendar_id ?? event?.calendarId)
  if (!calendarId) throw new HttpError(404, 'Event not found. Sync the calendar or include calendarId.')
  const existing = sql.timelineMetaByUid.get(uid)
  const isCompleted = existing ? !existing.is_completed : 1
  sql.upsertTimelineMeta.run({
    event_uid: uid,
    calendar_id: calendarId,
    is_completed: isCompleted ? 1 : 0,
    completed_at: isCompleted ? new Date().toISOString() : null,
  })
  res.json(metaOut(sql.timelineMetaByUid.get(uid)))
})

const parseRescheduleInput = (body, event) => {
  const allDay = body.allDay !== undefined ? body.allDay === true : !!event.allDay
  if (allDay) {
    const start = pattern(body, 'start', DATE_RE, 'YYYY-MM-DD')
    if (Number.isNaN(dayMs(start))) throw bad('"start" is not a real date')
    const oldDays = event.allDay ? Math.max(1, Math.round((dayMs(event.end) - dayMs(event.start)) / DAY_MS)) : 1
    const end = pattern(body, 'end', DATE_RE, 'YYYY-MM-DD', false) ?? new Date(dayMs(start) + oldDays * DAY_MS).toISOString().slice(0, 10)
    if (Number.isNaN(dayMs(end)) || end <= start || dayMs(end) - dayMs(start) > 366 * DAY_MS) throw bad('"end" must be after "start" and at most a year later')
    return { allDay: true, start, end }
  }
  const instant = (field, required) => {
    const v = str(body, field, { max: 40, required })
    if (v === null) return null
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(v) || Number.isNaN(Date.parse(v))) throw bad(`"${field}" must be an ISO date-time with a time zone, e.g. 2026-12-24T18:00:00Z`)
    return new Date(v)
  }
  const start = instant('start', true)
  const oldDuration = Math.max(1, Date.parse(event.end) - Date.parse(event.start) || 3_600_000)
  const end = instant('end', false) ?? new Date(start.getTime() + oldDuration)
  if (end <= start || end - start > 366 * DAY_MS) throw bad('"end" must be after "start" and at most a year later')
  return { allDay: false, start, end }
}

// Moves an event in CalDAV (DTSTART / DTEND) and patches the cache immediately.
api.post('/timeline/:uid/reschedule', async (req, res) => {
  const body = requireBody(req)
  const uid = req.params.uid
  const calendarId = normalizeCalendarId(body.calendarId ?? body.calendar_id ?? req.query.calendarId)
  const matches = findEventsByUid(uid)
  const event = (calendarId ? matches.find((e) => e.calendarId === calendarId) : null) ?? matches[0]
  if (!event) throw new HttpError(404, 'Event not found. It may already have been removed.')
  if (event.recurring) throw new HttpError(409, 'This event repeats. Moving one occurrence here is not supported; reschedule it in Nextcloud.')
  const calendar = findCalendar(event.calendarId)
  if (!calendar) throw new HttpError(404, 'Unknown calendar. Sync Nextcloud first.')
  const config = readConfig().caldav
  if (!isCaldavConfigured(config)) throw new HttpError(409, 'Nextcloud is not connected. Set it up in Customize → Calendar integration.')
  const input = parseRescheduleInput(body, event)
  const updated = await caldavOr502(() => updateEventTime(config, calendar, event, input))
  replaceCachedEvent(event.id, updated)
  syncCalendar({ fresh: true })
  res.json(withTimelineMeta([updated])[0])
})

const deleteTimelineEvent = async (req, res) => {
  const uid = req.params.uid
  const body = isObject(req.body) ? req.body : {}
  const calendarId = normalizeCalendarId(body.calendarId ?? body.calendar_id ?? req.query.calendarId)
  const matches = findEventsByUid(uid)
  const event = (calendarId ? matches.find((e) => e.calendarId === calendarId) : null) ?? matches[0]
  if (!event) {
    sql.deleteTimelineMeta.run(uid)
    throw new HttpError(404, 'Event not found. It may already have been removed.')
  }
  if (event.recurring) throw new HttpError(409, 'This event repeats. Deleting it here would remove the whole series, so delete it in Nextcloud.')
  const calendar = findCalendar(event.calendarId)
  if (!calendar) throw new HttpError(404, 'Unknown calendar. Sync Nextcloud first.')
  const config = readConfig().caldav
  if (!isCaldavConfigured(config)) throw new HttpError(409, 'Nextcloud is not connected. Set it up in Customize → Calendar integration.')
  await caldavOr502(() => deleteObject(config, calendar, event.href))
  uncacheEventsByUid(uid)
  sql.deleteTimelineMeta.run(uid)
  syncCalendar({ fresh: true })
  res.status(204).end()
}

api.delete('/timeline/:uid', deleteTimelineEvent)
api.post('/timeline/:uid/delete', deleteTimelineEvent)

// Briefing items (news cards and server notices). Without parameters: live active cards.
// With from/to (ISO instants): that range, optionally including dismissed cards for historical views.
api.get('/briefing', (req, res) => {
  const { from, to, includeDismissed } = req.query
  if (from !== undefined || to !== undefined) {
    if (typeof from !== 'string' || typeof to !== 'string') throw bad('"from" and "to" must both be ISO date-times')
    const fromMs = Date.parse(from)
    const toMs = Date.parse(to)
    if (Number.isNaN(fromMs) || Number.isNaN(toMs)) throw bad('"from" and "to" must be ISO date-times')
    if (toMs <= fromMs || toMs - fromMs > 93 * DAY_MS) throw bad('"to" must be after "from", and the range may span at most 92 days')
    const include = includeDismissed === 'true' || includeDismissed === '1'
    res.json(briefing.listForRange(new Date(fromMs).toISOString(), new Date(toMs).toISOString(), include))
    return
  }
  res.json(briefing.listActive())
})

// Daily weather summaries: POST records a day's reading, GET returns it (archive-fetched and cached for past days).
api.post('/weather/day', (req, res) => {
  const body = requireBody(req)
  const date = pattern(body, 'date', DATE_RE, 'YYYY-MM-DD')
  if (Number.isNaN(dayMs(date))) throw bad('"date" is not a real date')
  const lat = num(body.lat, 'lat', { min: -90, max: 90 })
  const lon = num(body.lon, 'lon', { min: -180, max: 180 })
  const tz = str(body, 'tz', { max: 64 }) ?? 'auto'
  const temp = num(body.temp, 'temp', { min: -150, max: 150 })
  const high = num(body.high, 'high', { min: -150, max: 150 })
  const low = num(body.low, 'low', { min: -150, max: 150 })
  const wind = num(body.wind, 'wind', { min: 0, max: 1000 })
  const code = num(body.code, 'code', { min: 0, max: 999, integer: true })
  const isDay = body.isDay === true || body.isDay === 1 || body.isDay === 'true'
  const record = weather.recordDay(date, { lat, lon, tz }, { temp, code, isDay, wind, high, low }, 'live')
  res.json({ record })
})

api.get('/weather/day', async (req, res) => {
  const date = dateParam(req.query.date, 'date')
  if (!date) throw bad('Query parameter "date" is required')
  if (Number.isNaN(dayMs(date))) throw bad('Query parameter "date" is not a real date')
  const lat = num(req.query.lat, 'lat', { min: -90, max: 90 })
  const lon = num(req.query.lon, 'lon', { min: -180, max: 180 })
  const tzRaw = req.query.tz
  const tz = typeof tzRaw === 'string' && tzRaw && tzRaw.length <= 64 ? tzRaw : 'auto'
  const record = await weather.getDay(date, { lat, lon, tz })
  res.json({ record })
})

api.post('/briefing', requireWebhookToken, (req, res) => {
  if (Array.isArray(req.body)) {
    if (req.body.length === 0 || req.body.length > 50) throw bad('Send between 1 and 50 items per request')
    const rows = req.body.map(briefing.parseItem) // validate everything before storing anything
    const results = db.transaction(() => rows.map(briefing.addItem))()
    res.json({ created: results.filter((r) => r.created).length, items: results.map((r) => r.item).filter(Boolean) })
    return
  }
  const { item, created } = briefing.addItem(briefing.parseItem(req.body))
  if (!item) res.json({ ignored: true, reason: 'This URL was dismissed earlier' })
  else res.status(created ? 201 : 200).json(item)
})

api.patch('/briefing/:id', (req, res) => {
  const item = briefing.setIncludeInTts(req.params.id, requireBody(req).include_in_tts)
  if (!item) throw new HttpError(404, 'Not found')
  res.json(item)
})

api.delete('/briefing/:id', (req, res) => {
  briefing.dismiss(req.params.id)
  res.status(204).end()
})

// Clears every card, or only one kind with ?kind=news|server
api.delete('/briefing', (req, res) => {
  const { kind } = req.query
  if (kind !== undefined && kind !== 'news' && kind !== 'server') throw bad('"kind" must be news or server')
  briefing.clear(kind)
  res.status(204).end()
})

// Schedule blocks
api.get('/schedule', (req, res) => {
  const { date } = req.query
  if (typeof date !== 'string' || !DATE_RE.test(date)) throw bad('Query parameter "date" must be YYYY-MM-DD')
  res.json(sql.blocksByDate.all(date).map(blockOut))
})

api.post('/schedule', (req, res) => {
  const body = requireBody(req)
  const block = {
    id: str(body, 'id', { max: 64 }) ?? crypto.randomUUID(),
    title: str(body, 'title', { required: true }),
    start_time: pattern(body, 'start_time', TIME_RE, 'HH:MM'),
    end_time: pattern(body, 'end_time', TIME_RE, 'HH:MM'),
    category: str(body, 'category', { max: 32 }) ?? 'work',
    is_completed: body.is_completed ? 1 : 0,
    date: pattern(body, 'date', DATE_RE, 'YYYY-MM-DD'),
  }
  if (block.end_time <= block.start_time) throw bad('"end_time" must be after "start_time"')
  sql.upsertBlock.run(block)
  res.json(blockOut(sql.blockById.get(block.id)))
})

api.delete('/schedule/:id', (req, res) => {
  sql.deleteBlock.run(req.params.id)
  res.status(204).end()
})

api.use((_req, _res, next) => next(new HttpError(404, 'Not found')))

// Express identifies error handlers by their four parameters.
api.use((err, req, res, _next) => {
  let status = err.status ?? err.statusCode ?? 500
  let message = err.message
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE'
    status = tooBig ? 413 : 400
    if (tooBig) message = `Image is larger than ${(req.path === '/upload/icon' ? MAX_ICON : MAX_UPLOAD) / 1024 / 1024} MB`
  }
  if (status >= 500 && !err.expose) {
    console.error(err)
    message = 'Internal server error'
  }
  res.status(status).json({ error: message })
})
