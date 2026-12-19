import { db } from './db.js'

/*
 * Daily weather summaries per location. Today's live reading is posted by the browser; past days are backfilled on
 * demand from the Open-Meteo archive API and cached here. Future days have no record.
 */

const sql = {
  byKey: db.prepare('SELECT * FROM weather_days WHERE date = ? AND location_key = ?'),
  upsert: db.prepare(`
    INSERT INTO weather_days (date, location_key, temp, code, is_day, wind, high, low, source, fetched_at)
    VALUES (@date, @location_key, @temp, @code, @is_day, @wind, @high, @low, @source, @fetched_at)
    ON CONFLICT(date, location_key) DO UPDATE SET temp = excluded.temp, code = excluded.code, is_day = excluded.is_day,
      wind = excluded.wind, high = excluded.high, low = excluded.low, source = excluded.source, fetched_at = excluded.fetched_at`),
}

export const locationKey = ({ lat, lon }) => `${Number(lat)},${Number(lon)}`

const out = (r) => ({
  date: r.date,
  temp: r.temp,
  code: r.code,
  isDay: !!r.is_day,
  wind: r.wind,
  high: r.high,
  low: r.low,
  source: r.source,
  fetchedAt: r.fetched_at,
})

/** Upserts one day's summary and returns the stored record. */
export function recordDay(date, location, summary, source = 'live') {
  const key = locationKey(location)
  sql.upsert.run({
    date,
    location_key: key,
    temp: summary.temp ?? null,
    code: summary.code ?? null,
    is_day: summary.isDay ? 1 : 0,
    wind: summary.wind ?? null,
    high: summary.high ?? null,
    low: summary.low ?? null,
    source: summary.source ?? source,
    fetched_at: new Date().toISOString(),
  })
  return out(sql.byKey.get(date, key))
}

const isPastDate = (date) => date < new Date().toISOString().slice(0, 10)

async function fetchArchiveDay(date, { lat, lon, tz }) {
  try {
    const url = new URL('https://archive-api.open-meteo.com/v1/archive')
    url.search = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      start_date: date,
      end_date: date,
      daily: 'temperature_2m_max,temperature_2m_min,weather_code,wind_speed_10m_max',
      timezone: tz || 'auto',
    })
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return null
    const data = await res.json()
    const d = data.daily
    const high = d?.temperature_2m_max?.[0]
    const low = d?.temperature_2m_min?.[0]
    const code = d?.weather_code?.[0]
    const wind = d?.wind_speed_10m_max?.[0]
    if (![high, low, code, wind].every((v) => typeof v === 'number' && Number.isFinite(v))) return null
    return {
      temp: Math.round((high + low) / 2),
      code: Math.round(code),
      isDay: true,
      wind: Math.round(wind),
      high: Math.round(high),
      low: Math.round(low),
    }
  } catch {
    return null
  }
}

/** Stored record, or an archive-fetched (and cached) one for past days. Returns null for future days or unavailable data. */
export async function getDay(date, location) {
  const key = locationKey(location)
  const existing = sql.byKey.get(date, key)
  if (existing) return out(existing)
  if (!isPastDate(date)) return null
  const summary = await fetchArchiveDay(date, location)
  if (!summary) return null
  return recordDay(date, location, summary, 'archive')
}
