import { useEffect, useState } from 'react'
import { weatherApi } from '../lib/api'

/**
 * Historical weather record for a past viewed day. Returns { record, status } where status is idle | loading | ready | missing.
 * Resets when the date or location changes so another day's record is never shown.
 */
export function useWeatherHistory(date, location, enabled) {
  const lat = location?.lat
  const lon = location?.lon
  const tz = location?.tz
  const key = `${date}:${lat},${lon}`
  const [state, setState] = useState(() => ({ key, record: null, status: enabled ? 'loading' : 'idle' }))

  if (state.key !== key) {
    setState({ key, record: null, status: enabled ? 'loading' : 'idle' })
  }

  useEffect(() => {
    if (!enabled || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      setState({ key, record: null, status: 'idle' })
      return undefined
    }
    let cancelled = false
    setState({ key, record: null, status: 'loading' })
    weatherApi
      .getDay({ date, lat, lon, tz })
      .then((result) => {
        if (cancelled) return
        const record = result?.record ?? null
        setState({ key, record, status: record ? 'ready' : 'missing' })
      })
      .catch(() => {
        if (!cancelled) setState({ key, record: null, status: 'missing' })
      })
    return () => {
      cancelled = true
    }
  }, [key, date, enabled, lat, lon, tz])

  return state.key === key ? state : { key, record: null, status: enabled ? 'loading' : 'idle' }
}
