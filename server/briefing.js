import crypto from 'node:crypto'
import { db } from './db.js'
import { bad, httpUrl, isObject } from './http.js'

/*
 * Briefing items: news cards and server notices pushed by an external workflow (n8n, ...) or pulled from RSS feeds.
 * Deleting a card only hides it ("dismissed"), so a feed or workflow that re-sends the same URL does not bring it back.
 */

const MAX_ACTIVE = 100

// Categories that belong on the Server pulse card; everything else is a news card.
const SERVER_CATEGORIES = new Set(['server', 'maintenance', 'alert', 'alerts', 'ops', 'gitea', 'system', 'infra'])
const kindOf = (category) => (SERVER_CATEGORIES.has(category) ? 'server' : 'news')

const sql = {
  active: db.prepare('SELECT * FROM briefing_items WHERE dismissed = 0 ORDER BY created_at DESC, rowid DESC LIMIT ?'),
  byId: db.prepare('SELECT * FROM briefing_items WHERE id = ?'),
  byUrl: db.prepare('SELECT * FROM briefing_items WHERE url = ?'),
  insert: db.prepare(`
    INSERT INTO briefing_items (id, title, source, summary, category, url, include_in_tts, date, created_at)
    VALUES (@id, @title, @source, @summary, COALESCE(@category, 'news'), @url, COALESCE(@include_in_tts, 0), @date, @created_at)`),
  // A refresh only overwrites what was sent: omitted fields keep their value (including a TTS choice made in the UI).
  update: db.prepare('UPDATE briefing_items SET title = @title, source = COALESCE(@source, source), summary = COALESCE(@summary, summary), category = COALESCE(@category, category), include_in_tts = COALESCE(@include_in_tts, include_in_tts) WHERE id = @id'),
  setTts: db.prepare('UPDATE briefing_items SET include_in_tts = ? WHERE id = ?'),
  dismiss: db.prepare('UPDATE briefing_items SET dismissed = 1 WHERE id = ?'),
  dismissAll: db.prepare('UPDATE briefing_items SET dismissed = 1 WHERE dismissed = 0'),
  rangeActive: db.prepare('SELECT * FROM briefing_items WHERE created_at >= ? AND created_at < ? AND dismissed = 0 ORDER BY created_at DESC, rowid DESC'),
  rangeAll: db.prepare('SELECT * FROM briefing_items WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC, rowid DESC'),
}

const out = (r) => ({
  id: r.id,
  title: r.title,
  source: r.source,
  summary: r.summary ?? '',
  category: r.category,
  kind: kindOf(r.category),
  url: r.url,
  include_in_tts: !!r.include_in_tts,
  dismissed: !!r.dismissed,
  created_at: r.created_at,
})

function str(body, field, { max, required = false }) {
  const v = body[field]
  if (v === undefined || v === null || v === '') {
    if (required) throw bad(`"${field}" is required`)
    return null
  }
  if (typeof v !== 'string' || v.length > max) throw bad(`"${field}" must be a string of at most ${max} characters`)
  return v.trim()
}

function flag(body, field) {
  const v = body[field]
  if (v === undefined || v === null) return null // not sent
  if (v === true || v === 1 || v === 'true' || v === '1') return 1
  if (v === false || v === 0 || v === 'false' || v === '0') return 0
  throw bad(`"${field}" must be true or false`)
}

/** Validates one { title, source, summary, category, url, include_in_tts } payload into a row. */
export function parseItem(body) {
  if (!isObject(body)) throw bad('Expected a JSON object')
  const category = str(body, 'category', { max: 32 })?.toLowerCase() ?? null
  if (category && !/^[\w -]+$/.test(category)) throw bad('"category" may only contain letters, digits, spaces, "-" and "_"')
  return {
    title: str(body, 'title', { max: 300, required: true }),
    source: str(body, 'source', { max: 100 }),
    summary: str(body, 'summary', { max: 2000 }),
    category,
    url: httpUrl(body.url, 'url', { max: 1000 }),
    include_in_tts: flag(body, 'include_in_tts'),
  }
}

/** Inserts a card, or refreshes the existing one with the same URL. Returns { item, created }; a dismissed URL stays dismissed (item: null). */
export function addItem(row) {
  const existing = row.url ? sql.byUrl.get(row.url) : null
  if (existing) {
    if (existing.dismissed) return { item: null, created: false }
    sql.update.run({ ...row, id: existing.id })
    return { item: out(sql.byId.get(existing.id)), created: false }
  }
  const now = new Date().toISOString()
  const id = crypto.randomUUID()
  sql.insert.run({ ...row, id, date: now.slice(0, 10), created_at: now })
  return { item: out(sql.byId.get(id)), created: true }
}


/** Active cards for the live view. Cards are kept indefinitely so past days still have their briefing history. */
export function listActive() {
  return sql.active.all(MAX_ACTIVE).map(out)
}

/** Cards created in [fromIso, toIso); dismissed cards only included for historical read-only views. */
export function listForRange(fromIso, toIso, includeDismissed = false) {
  return (includeDismissed ? sql.rangeAll : sql.rangeActive).all(fromIso, toIso).map(out)
}

export function setIncludeInTts(id, value) {
  if (typeof value !== 'boolean') throw bad('"include_in_tts" must be true or false')
  sql.setTts.run(value ? 1 : 0, id)
  const row = sql.byId.get(id)
  return row && !row.dismissed ? out(row) : null
}

export const dismiss = (id) => sql.dismiss.run(id)

/** Dismisses every active card, or only the news / server ones. */
export function clear(kind) {
  if (!kind) return sql.dismissAll.run()
  const ids = sql.active.all(1000).filter((r) => kindOf(r.category) === kind).map((r) => r.id)
  db.transaction(() => ids.forEach((id) => sql.dismiss.run(id)))()
  return { changes: ids.length }
}
