import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Everything persistent lives under DATA_DIR (mounted as a volume in Docker). */
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'))
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads')
export const ICONS_DIR = path.join(UPLOADS_DIR, 'icons')
export const DIST_DIR = path.join(ROOT, 'dist')

fs.mkdirSync(ICONS_DIR, { recursive: true })

export const db = new Database(path.join(DATA_DIR, 'central.db'))
db.pragma('journal_mode = WAL')
db.pragma('busy_timeout = 5000')

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL -- JSON
  );

  CREATE TABLE IF NOT EXISTS schedule_blocks (
    id           TEXT PRIMARY KEY,
    title        TEXT NOT NULL,
    start_time   TEXT NOT NULL, -- HH:MM
    end_time     TEXT NOT NULL, -- HH:MM (24:00 = midnight)
    category     TEXT NOT NULL DEFAULT 'work',
    is_completed INTEGER NOT NULL DEFAULT 0,
    date         TEXT NOT NULL  -- YYYY-MM-DD
  );
  CREATE INDEX IF NOT EXISTS idx_schedule_blocks_date ON schedule_blocks (date);

  CREATE TABLE IF NOT EXISTS briefing_items (
    id             TEXT PRIMARY KEY,
    title          TEXT NOT NULL,
    source         TEXT,
    summary        TEXT,
    include_in_tts INTEGER NOT NULL DEFAULT 0,
    date           TEXT
  );

  CREATE TABLE IF NOT EXISTS timeline_task_meta (
    event_uid TEXT PRIMARY KEY,
    calendar_id TEXT NOT NULL,
    is_completed INTEGER DEFAULT 0,
    completed_at DATETIME,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS weather_days (
    date         TEXT NOT NULL, -- YYYY-MM-DD (local day of the location)
    location_key TEXT NOT NULL, -- "lat,lon"
    temp         REAL,
    code         INTEGER,
    is_day       INTEGER,
    wind         REAL,
    high         REAL,
    low          REAL,
    source       TEXT,          -- live | archive
    fetched_at   TEXT NOT NULL,
    PRIMARY KEY (date, location_key)
  );
`)

/* ---------- migrations ---------- */

// briefing_items grew category / url / created_at / dismissed after the first release.
const briefingColumns = new Set(db.prepare('PRAGMA table_info(briefing_items)').all().map((c) => c.name))
for (const [name, ddl] of [
  ['category', "category TEXT NOT NULL DEFAULT 'news'"],
  ['url', 'url TEXT'],
  ['created_at', 'created_at TEXT'],
  ['dismissed', 'dismissed INTEGER NOT NULL DEFAULT 0'], // soft delete: keeps the url so feeds do not resurrect dismissed cards
]) {
  if (!briefingColumns.has(name)) db.exec(`ALTER TABLE briefing_items ADD COLUMN ${ddl}`)
}
db.exec(`
  UPDATE briefing_items SET created_at = COALESCE(created_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
  CREATE INDEX IF NOT EXISTS idx_briefing_items_created ON briefing_items (created_at);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_briefing_items_url ON briefing_items (url) WHERE url IS NOT NULL;
`)

// Countdowns used to live in their own table; they are now one JSON document in `settings` like every other
// configuration. Copy the old rows over once (the table itself is left untouched as a backup).
const hasLegacyCountdowns = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'countdowns'").get()
if (hasLegacyCountdowns && !db.prepare("SELECT 1 FROM settings WHERE key = 'countdowns'").get()) {
  const rows = db.prepare('SELECT * FROM countdowns ORDER BY rowid').all()
  if (rows.length) {
    const list = rows.map((r) =>
      r.linked_event_id ? { id: r.id, label: r.title, mode: 'event', eventId: r.linked_event_id } : { id: r.id, label: r.title, mode: 'custom', target: r.target_date },
    )
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('countdowns', JSON.stringify(list))
  }
}
