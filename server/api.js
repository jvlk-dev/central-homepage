import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import multer from 'multer'
import { db, UPLOADS_DIR } from './db.js'

/** Thrown from validators and handlers; the error middleware turns it into a JSON response. */
class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const bad = (message) => new HttpError(400, message)

/* ---------- validation helpers ---------- */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/
const LOCAL_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
const KEY_RE = /^[\w.-]{1,64}$/

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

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

  allCountdowns: db.prepare('SELECT * FROM countdowns ORDER BY rowid'), // upserts keep the rowid, so creation order is stable
  countdownById: db.prepare('SELECT * FROM countdowns WHERE id = ?'),
  upsertCountdown: db.prepare(`
    INSERT INTO countdowns (id, title, target_date, linked_event_id) VALUES (@id, @title, @target_date, @linked_event_id)
    ON CONFLICT(id) DO UPDATE SET title = excluded.title, target_date = excluded.target_date, linked_event_id = excluded.linked_event_id`),
  deleteCountdown: db.prepare('DELETE FROM countdowns WHERE id = ?'),
}

const readSettings = () => Object.fromEntries(sql.allSettings.all().map(({ key, value }) => [key, JSON.parse(value)]))

/* ---------- uploads ---------- */
// SVG is deliberately excluded: served from our own origin it could carry script.
const IMAGE_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' }
const MAX_UPLOAD = 15 * 1024 * 1024

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    // The extension comes from the validated MIME type, never from the client file name.
    filename: (_req, file, cb) => cb(null, `wallpaper-${Date.now()}${IMAGE_EXT[file.mimetype]}`),
  }),
  limits: { fileSize: MAX_UPLOAD, files: 1 },
  fileFilter: (_req, file, cb) => (IMAGE_EXT[file.mimetype] ? cb(null, true) : cb(bad('Only JPEG, PNG, WebP, GIF or AVIF images are allowed'))),
})

/** Only one wallpaper is ever in use, so drop the previous uploads once a new one is saved. */
function pruneWallpapers(keep) {
  for (const name of fs.readdirSync(UPLOADS_DIR)) {
    if (name.startsWith('wallpaper-') && name !== keep) fs.rm(path.join(UPLOADS_DIR, name), { force: true }, () => {})
  }
}

/* ---------- routes ---------- */
export const api = express.Router()

api.use(express.json({ limit: '1mb' }))

api.get('/health', (_req, res) => {
  db.prepare('SELECT 1').get()
  res.json({ ok: true })
})

// Wallpaper upload (multipart, field "file")
api.post('/upload/wallpaper', upload.single('file'), (req, res) => {
  if (!req.file) throw bad('Attach an image as the "file" form field')
  pruneWallpapers(req.file.filename)
  res.status(201).json({ url: `/uploads/${req.file.filename}` })
})

// Settings: one JSON document per top-level key (settings, apps, calendars, ...)
api.get('/settings', (_req, res) => res.json(readSettings()))

api.post('/settings', (req, res) => {
  const entries = Object.entries(requireBody(req))
  for (const [key] of entries) if (!KEY_RE.test(key)) throw bad(`Invalid settings key "${key}"`)
  db.transaction(() => {
    for (const [key, value] of entries) {
      // null deletes the key so it falls back to the client default
      if (value === null) sql.deleteSetting.run(key)
      else sql.upsertSetting.run(key, JSON.stringify(value))
    }
  })()
  res.json(readSettings())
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

// Countdowns
api.get('/countdowns', (_req, res) => res.json(sql.allCountdowns.all()))

api.post('/countdowns', (req, res) => {
  const body = requireBody(req)
  const countdown = {
    id: str(body, 'id', { max: 64 }) ?? crypto.randomUUID(),
    title: str(body, 'title') ?? '', // optional for event-bound countdowns (they fall back to the event title)
    target_date: pattern(body, 'target_date', LOCAL_DATETIME_RE, 'YYYY-MM-DDTHH:MM', false),
    linked_event_id: str(body, 'linked_event_id', { max: 64 }),
  }
  if (!countdown.target_date && !countdown.linked_event_id) throw bad('Provide "target_date" or "linked_event_id"')
  sql.upsertCountdown.run(countdown)
  res.json(sql.countdownById.get(countdown.id))
})

api.delete('/countdowns/:id', (req, res) => {
  sql.deleteCountdown.run(req.params.id)
  res.status(204).end()
})

api.use((_req, _res, next) => next(new HttpError(404, 'Not found')))

// Express identifies error handlers by their four parameters.
api.use((err, _req, res, _next) => {
  let status = err.status ?? err.statusCode ?? 500
  let message = err.message
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE'
    status = tooBig ? 413 : 400
    if (tooBig) message = `Image is larger than ${MAX_UPLOAD / 1024 / 1024} MB`
  }
  if (status >= 500) {
    console.error(err)
    message = 'Internal server error'
  }
  res.status(status).json({ error: message })
})
