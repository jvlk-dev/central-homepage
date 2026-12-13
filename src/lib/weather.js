import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun } from 'lucide-react'

/*
 * Live weather from Open-Meteo (free, no API key, CORS-enabled): https://open-meteo.com/en/docs
 * The browser asks for the coordinates saved in Customize; nothing about the user is sent besides them.
 */

export const WEATHER_TTL_MS = 15 * 60_000

export async function fetchWeather({ lat, lon }, signal) {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current_weather: 'true',
    daily: 'temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '1',
  })
  const res = await fetch(url, { signal: signal ?? AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`Open-Meteo answered HTTP ${res.status}`)
  const data = await res.json()
  const cur = data.current_weather
  if (!cur || typeof cur.temperature !== 'number') throw new Error('Open-Meteo returned no current weather')
  return {
    temp: Math.round(cur.temperature),
    code: cur.weathercode,
    isDay: cur.is_day === 1,
    wind: Math.round(cur.windspeed),
    high: Math.round(data.daily?.temperature_2m_max?.[0] ?? cur.temperature),
    low: Math.round(data.daily?.temperature_2m_min?.[0] ?? cur.temperature),
    fetchedAt: Date.now(),
  }
}

// WMO weather interpretation codes: https://open-meteo.com/en/docs#weathervariables
const CODES = [
  [[0], 'Clear sky'],
  [[1], 'Mainly clear'],
  [[2], 'Partly cloudy'],
  [[3], 'Overcast'],
  [[45, 48], 'Fog'],
  [[51, 53, 55], 'Drizzle'],
  [[56, 57], 'Freezing drizzle'],
  [[61, 63, 65], 'Rain'],
  [[66, 67], 'Freezing rain'],
  [[71, 73, 75, 77], 'Snow'],
  [[80, 81, 82], 'Rain showers'],
  [[85, 86], 'Snow showers'],
  [[95], 'Thunderstorm'],
  [[96, 99], 'Thunderstorm with hail'],
]

/** { label, Icon } for a WMO code; clear and partly cloudy skies follow day / night. */
export function describeWeather(code, isDay) {
  const label = CODES.find(([codes]) => codes.includes(code))?.[1] ?? 'Unknown'
  let Icon = Cloud
  if (code === 0 || code === 1) Icon = isDay ? Sun : Moon
  else if (code === 2) Icon = isDay ? CloudSun : CloudMoon
  else if (code === 45 || code === 48) Icon = CloudFog
  else if (code >= 51 && code <= 57) Icon = CloudDrizzle
  else if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) Icon = CloudRain
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) Icon = CloudSnow
  else if (code >= 95) Icon = CloudLightning
  return { label, Icon }
}
