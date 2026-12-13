// Sunrise / sunset for Prague (NOAA "sunrise equation"), no network needed.
export const PRAGUE = { lat: 50.0755, lon: 14.4378, name: 'Prague', tz: 'Europe/Prague' }

const rad = Math.PI / 180
const sin = (deg) => Math.sin(deg * rad)
const cos = (deg) => Math.cos(deg * rad)
const toDate = (julian) => new Date((julian - 2440587.5) * 86400000)

/** Sunrise & sunset instants for the calendar day of `date` (device-local Y/M/D). */
export function sunTimes(date, { lat, lon } = PRAGUE) {
  const noonUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)
  const n = Math.round(noonUtc / 86400000 + 2440587.5 - 2451545.0 + 0.0008)
  const jStar = n + 0.0009 - lon / 360
  const m = (357.5291 + 0.98560028 * jStar) % 360
  const c = 1.9148 * sin(m) + 0.02 * sin(2 * m) + 0.0003 * sin(3 * m)
  const lambda = (m + c + 180 + 102.9372) % 360
  const transit = 2451545.0 + jStar + 0.0053 * sin(m) - 0.0069 * sin(2 * lambda)
  const decl = Math.asin(sin(lambda) * sin(23.44)) / rad
  const cosH = (sin(-0.833) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl))
  const h = Math.acos(Math.min(1, Math.max(-1, cosH))) / rad // clamped: polar day/night can't occur at Prague's latitude
  return { sunrise: toDate(transit - h / 360), sunset: toDate(transit + h / 360) }
}

/**
 * Where "now" sits relative to Prague daylight.
 * `progress` is 0..1 across the daylight arc while the sun is up; `nextChange` is the next sunrise/sunset instant.
 */
export function solarState(now) {
  const today = sunTimes(now)
  const tomorrow = sunTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))
  const t = now.getTime()
  const isDay = t >= today.sunrise && t < today.sunset
  return {
    isDay,
    sunrise: today.sunrise,
    sunset: today.sunset,
    daylightMs: today.sunset - today.sunrise,
    progress: isDay ? (t - today.sunrise) / (today.sunset - today.sunrise) : 0,
    nextChange: isDay ? today.sunset : t < today.sunrise ? today.sunrise : tomorrow.sunrise,
  }
}

/** HH:MM in Prague time regardless of device timezone. */
export const fmtPragueTime = (date) =>
  new Intl.DateTimeFormat('cs-CZ', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: PRAGUE.tz }).format(date)
