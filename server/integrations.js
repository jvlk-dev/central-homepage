import { db } from './db.js'
import { bad, httpUrl, isObject } from './http.js'

/*
 * Integration configuration (CalDAV credentials, briefing webhook token, RSS feeds) lives in the SQLite `settings`
 * table under the key "integrations", so it survives container rebuilds together with the rest of the data volume.
 * Secrets are write-only over the API: they are stored here and used by the server, never sent back to a browser.
 */

const KEY = 'integrations'

export const DEFAULT_CALDAV_INTERVAL_MIN = 15
const MAX_FEEDS = 20

const defaults = () => ({
  caldav: { url: '', username: '', password: '', intervalMin: DEFAULT_CALDAV_INTERVAL_MIN },
  briefing: { token: '', rssFeeds: [] },
})

const getRow = db.prepare('SELECT value FROM settings WHERE key = ?')
const putRow = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')

export function readConfig() {
  const row = getRow.get(KEY)
  let stored = {}
  try {
    stored = row ? JSON.parse(row.value) : {}
  } catch {
    /* corrupted document: behave as unconfigured */
  }
  const d = defaults()
  return {
    caldav: { ...d.caldav, ...(isObject(stored.caldav) ? stored.caldav : {}) },
    briefing: { ...d.briefing, ...(isObject(stored.briefing) ? stored.briefing : {}) },
  }
}

export const isCaldavConfigured = (c = readConfig().caldav) => !!(c.url && c.username && c.password)

/** What the browser may see: everything except the secrets, plus whether they are set. */
export function publicConfig() {
  const { caldav, briefing } = readConfig()
  return {
    caldav: { url: caldav.url, username: caldav.username, intervalMin: caldav.intervalMin, hasPassword: !!caldav.password },
    briefing: { hasToken: !!briefing.token, rssFeeds: briefing.rssFeeds },
  }
}

function text(section, field, { max = 200 } = {}) {
  const v = section[field]
  if (typeof v !== 'string' || v.length > max) throw bad(`"${field}" must be a string of at most ${max} characters`)
  return v.trim()
}

/**
 * Applies a partial update. Plain fields are replaced when present; a secret is replaced by a non-empty string,
 * removed by null and left alone when omitted or empty (so a form that never saw the secret cannot wipe it).
 */
export function updateConfig(patch) {
  if (!isObject(patch)) throw bad('Expected a JSON object body')
  const next = readConfig()

  if (patch.caldav !== undefined) {
    const p = patch.caldav
    if (!isObject(p)) throw bad('"caldav" must be an object')
    const c = next.caldav
    if ('url' in p) c.url = httpUrl(p.url, 'caldav.url') ?? ''
    if ('username' in p) c.username = text(p, 'username')
    if ('password' in p) {
      if (p.password === null) c.password = ''
      else if (typeof p.password !== 'string' || p.password.length > 500) throw bad('"password" must be a string of at most 500 characters')
      else if (p.password !== '') c.password = p.password
    }
    if ('intervalMin' in p) {
      const n = Number(p.intervalMin)
      if (!Number.isInteger(n) || n < 1 || n > 1440) throw bad('"intervalMin" must be a whole number of minutes between 1 and 1440')
      c.intervalMin = n
    }
  }

  if (patch.briefing !== undefined) {
    const p = patch.briefing
    if (!isObject(p)) throw bad('"briefing" must be an object')
    const b = next.briefing
    if ('token' in p) {
      if (p.token === null) b.token = ''
      else if (typeof p.token !== 'string' || p.token.length > 200) throw bad('"token" must be a string of at most 200 characters')
      else if (p.token !== '') {
        if (p.token.trim().length < 16) throw bad('The webhook token must be at least 16 characters long')
        b.token = p.token.trim()
      }
    }
    if ('rssFeeds' in p) {
      if (!Array.isArray(p.rssFeeds) || p.rssFeeds.length > MAX_FEEDS) throw bad(`"rssFeeds" must be a list of at most ${MAX_FEEDS} URLs`)
      b.rssFeeds = [...new Set(p.rssFeeds.map((u) => httpUrl(u, 'rssFeeds')).filter(Boolean))]
    }
  }

  putRow.run(KEY, JSON.stringify(next))
  return next
}
