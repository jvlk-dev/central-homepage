import { CaldavError, fetchCalendars } from './caldav.js'
import { addItem } from './briefing.js'
import { isCaldavConfigured, readConfig } from './integrations.js'
import { fetchFeed } from './rss.js'

/*
 * Background sync. The browser never talks to Nextcloud or the feeds: the server fetches on its own schedule and the UI reads
 * the cached result from /api/calendar/events and /api/briefing.
 */

const DAY_MS = 86_400_000
const WINDOW_BEHIND_DAYS = 1 // covers events that started yesterday and run into today, in any timezone
const WINDOW_AHEAD_DAYS = 62 // month grid + "coming up" + countdowns
const RSS_INTERVAL_MS = 60 * 60_000
const RSS_MAX_PER_FEED = 5
const RSS_MAX_AGE_MS = 3 * DAY_MS

/* ---------- calendar ---------- */
const calendar = { syncedAt: null, error: null, warnings: [], calendars: [], events: [] }
let calendarRun = null
let calendarTimer = null

export const calendarSnapshot = () => ({ configured: isCaldavConfigured(), ...calendar })

/* Read and patch the cache, so a created or deleted event shows up before the follow-up sync finishes. */
export const findCalendar = (id) => calendar.calendars.find((c) => c.id === id)
export const findEvent = (id) => calendar.events.find((e) => e.id === id)
export const findEventsByUid = (uid) => calendar.events.filter((e) => e.uid === uid)
export const cacheEvent = (event) => {
  calendar.events = [...calendar.events.filter((e) => e.id !== event.id), event].sort((a, b) => a.start.localeCompare(b.start))
}
export const replaceCachedEvent = (oldId, event) => {
  calendar.events = [...calendar.events.filter((e) => e.id !== oldId && e.id !== event.id), event].sort((a, b) => a.start.localeCompare(b.start))
}
export const uncacheEvent = (id) => {
  calendar.events = calendar.events.filter((e) => e.id !== id)
}
export const uncacheEventsByUid = (uid) => {
  calendar.events = calendar.events.filter((e) => e.uid !== uid)
}

/**
 * Runs one sync. Concurrent callers share the request in flight, unless `fresh` is set (the configuration just changed):
 * then a new run is queued behind it so the result always reflects the latest settings.
 */
export function syncCalendar({ fresh = false } = {}) {
  if (calendarRun && !fresh) return calendarRun
  const run = (calendarRun ?? Promise.resolve()).then(runCalendarSync)
  calendarRun = run
  const release = () => {
    if (calendarRun === run) calendarRun = null
  }
  run.then(release, release)
  return run
}

async function runCalendarSync() {
  const config = readConfig().caldav
  if (!isCaldavConfigured(config)) {
    Object.assign(calendar, { syncedAt: null, error: null, warnings: [], calendars: [], events: [] })
    return calendarSnapshot()
  }
  const startOfToday = Math.floor(Date.now() / DAY_MS) * DAY_MS
  try {
    const result = await fetchCalendars(config, new Date(startOfToday - WINDOW_BEHIND_DAYS * DAY_MS), new Date(startOfToday + WINDOW_AHEAD_DAYS * DAY_MS))
    Object.assign(calendar, { ...result, error: null, syncedAt: new Date().toISOString() })
  } catch (e) {
    if (!(e instanceof CaldavError)) console.error('Calendar sync failed:', e)
    calendar.error = e instanceof CaldavError ? e.message : 'Calendar sync failed unexpectedly. See the server log.'
  }
  return calendarSnapshot()
}

/** (Re)starts the calendar timer from the current configuration and syncs right away. */
export function scheduleCalendarSync() {
  clearTimeout(calendarTimer)
  const tick = async () => {
    const snapshot = await syncCalendar({ fresh: true })
    const { caldav } = readConfig()
    if (isCaldavConfigured(caldav)) calendarTimer = setTimeout(tick, caldav.intervalMin * 60_000).unref()
    return snapshot
  }
  return tick()
}

/* ---------- RSS ---------- */
let feedTimer = null

export async function syncFeeds() {
  for (const url of readConfig().briefing.rssFeeds) {
    try {
      const feed = await fetchFeed(url)
      const fresh = feed.items
        .filter((i) => i.url && (!i.publishedAt || Date.now() - Date.parse(i.publishedAt) < RSS_MAX_AGE_MS))
        .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
        .slice(0, RSS_MAX_PER_FEED)
      for (const i of fresh) addItem({ title: i.title, source: feed.title || new URL(url).hostname, summary: i.summary || null, category: 'news', url: i.url, include_in_tts: null })
    } catch (e) {
      console.warn(`RSS feed ${url} failed: ${e.message}`)
    }
  }
}

/** (Re)starts the hourly feed import and runs it right away. */
export function scheduleFeedSync() {
  clearTimeout(feedTimer)
  const tick = async () => {
    await syncFeeds()
    feedTimer = setTimeout(tick, RSS_INTERVAL_MS).unref()
  }
  return tick()
}

export function startSync() {
  scheduleCalendarSync()
  scheduleFeedSync()
}
