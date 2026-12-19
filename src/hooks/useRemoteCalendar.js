import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { calendarApi } from '../lib/api'
import { remoteCalendars, toUiEvents } from '../lib/remoteEvents'
import { addDays, dateKey, parseKey } from '../lib/time'

const POLL_MS = 60_000 // the server refreshes from Nextcloud on its own interval; this only picks up its cached copy
const DAYS_BEHIND = 1
const DAYS_AHEAD = 60

const EMPTY = { configured: false, error: null, syncedAt: null, calendars: [], events: [] }

/**
 * Events from the Nextcloud calendar the server syncs (read-only). `anchorDate` (YYYY-MM-DD) anchors the requested window.
 * Returns { events, calendars, configured, error, syncedAt, reload } in the app's event / calendar shapes.
 * While the server is unreachable the last result stays on screen; a new anchor discards the old window immediately.
 */
export function useRemoteCalendar(anchorDate) {
  const [state, setState] = useState(EMPTY)
  const requestId = useRef(0)

  const reload = useCallback(async () => {
    const id = ++requestId.current
    try {
      const base = parseKey(anchorDate)
      const result = await calendarApi.events(dateKey(addDays(base, -DAYS_BEHIND)), dateKey(addDays(base, DAYS_AHEAD)))
      if (id === requestId.current) setState(result)
    } catch {
      /* offline / server down: keep what we have */
    }
  }, [anchorDate])

  useEffect(() => {
    // Drop events from the previous window so another day's entries cannot show under this date.
    setState((s) => (s.events.length ? { ...s, events: [] } : s))
    reload()
    const timer = setInterval(reload, POLL_MS)
    const onVisible = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', reload)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', reload)
    }
  }, [reload])

  const events = useMemo(() => toUiEvents(state.events), [state.events])
  const calendars = useMemo(() => remoteCalendars(state.calendars), [state.calendars])
  return { events, calendars, configured: state.configured, error: state.error, syncedAt: state.syncedAt, reload }
}
