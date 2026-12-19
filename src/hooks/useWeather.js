import { useEffect, useState } from 'react'
import { WEATHER_TTL_MS, fetchWeather } from '../lib/weather'
import { weatherApi } from '../lib/api'
import { dateKey } from '../lib/time'

const CACHE_KEY = 'central.weather'
const RECORDED_KEY = 'central.weather.recorded'
const RETRY_MS = 60_000

function readCache(key) {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY))
    return cached?.key === key ? cached.data : null
  } catch {
    return null
  }
}

/** Saves today's live reading as that day's weather record (once per day and location). */
function recordLive(location, data) {
  try {
    const day = dateKey(new Date())
    const marker = `${day}:${location.lat},${location.lon}`
    if (localStorage.getItem(RECORDED_KEY) === marker) return
    weatherApi
      .recordDay({
        date: day,
        lat: location.lat,
        lon: location.lon,
        tz: location.tz,
        temp: data.temp,
        code: data.code,
        isDay: data.isDay,
        wind: data.wind,
        high: data.high,
        low: data.low,
      })
      .then(() => localStorage.setItem(RECORDED_KEY, marker))
      .catch(() => {})
  } catch {
    /* storage unavailable */
  }
}

/**
 * Current weather for `location` ({ lat, lon, tz }). Returns { weather, status } where status is loading | ready | error.
 * The last reading is cached so the badge paints instantly; it refreshes every 15 minutes and when the tab is shown again.
 * After a failed refresh the last good reading stays visible (status "error" only appears when there is nothing to show).
 * Each successful live fetch records today's summary on the server for historical weather.
 */
export function useWeather({ lat, lon, tz }) {
  const key = `${lat},${lon}`
  const [state, setState] = useState(() => {
    const data = readCache(key)
    return { key, weather: data, status: data ? 'ready' : 'loading' }
  })

  // A new location starts from its own cache (adjusting state while rendering is the documented way to reset on a prop change).
  if (state.key !== key) {
    const data = readCache(key)
    setState({ key, weather: data, status: data ? 'ready' : 'loading' })
  }

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      setState({ key, weather: null, status: 'error' })
      return undefined
    }
    const controller = new AbortController()
    let retry
    const load = async () => {
      clearTimeout(retry)
      try {
        const data = await fetchWeather({ lat, lon }, controller.signal)
        localStorage.setItem(CACHE_KEY, JSON.stringify({ key, data }))
        setState({ key, weather: data, status: 'ready' })
        recordLive({ lat, lon, tz }, data)
      } catch {
        if (controller.signal.aborted) return
        setState((s) => (s.key === key ? { ...s, status: s.weather ? 'ready' : 'error' } : s))
        retry = setTimeout(load, RETRY_MS)
      }
    }
    const cached = readCache(key)
    if (!cached || Date.now() - cached.fetchedAt > WEATHER_TTL_MS) load()
    const timer = setInterval(load, WEATHER_TTL_MS)
    const onVisible = () => {
      const c = readCache(key)
      if (document.visibilityState === 'visible' && (!c || Date.now() - c.fetchedAt > WEATHER_TTL_MS)) load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      controller.abort()
      clearTimeout(retry)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [key, lat, lon, tz])

  return state
}
