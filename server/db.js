import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Everything persistent lives under DATA_DIR (mounted as a volume in Docker). */
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'))
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads')
export const DIST_DIR = path.join(ROOT, 'dist')

fs.mkdirSync(UPLOADS_DIR, { recursive: true })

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

  CREATE TABLE IF NOT EXISTS countdowns (
    id              TEXT PRIMARY KEY,
    title           TEXT NOT NULL,
    target_date     TEXT, -- custom countdowns: local "YYYY-MM-DDTHH:MM"
    linked_event_id TEXT  -- event-bound countdowns follow that calendar event
  );

  CREATE TABLE IF NOT EXISTS briefing_items (
    id             TEXT PRIMARY KEY,
    title          TEXT NOT NULL,
    source         TEXT,
    summary        TEXT,
    include_in_tts INTEGER NOT NULL DEFAULT 0,
    date           TEXT
  );
`)
