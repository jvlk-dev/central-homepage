import { useCallback, useEffect, useMemo, useState } from 'react'
import { calendarApi } from '../lib/api'
import { remoteCalendars, toUiEvents } from '../lib/remoteEvents'
import { addDays, dateKey, parseKey } from '../lib/time'

const POLL_MS = 60_000 // the server refreshes from Nextcloud on its own interval; this only picks up its cached copy
const DAYS_BEHIND = 1
const DAYS_AHEAD = 60

const EMPTY = { configured: false, error: null, syncedAt: null, calendars: [], events: [] }

/**
 * Events from the Nextcloud calendar the server syncs (read-only). `today` (YYYY-MM-DD) anchors the requested window.
 * Returns { events, calendars, configured, error, syncedAt, reload } in the app's event / calendar shapes.
 * While the server is unreachable the last result stays on screen.
 */
export function useRemoteCalendar(today) {
  const [state, setState] = useState(EMPTY)

  const reload = useCallback(async () => {
    try {
      const base = parseKey(today)
      const result = await calendarApi.events(dateKey(addDays(base, -DAYS_BEHIND)), dateKey(addDays(base, DAYS_AHEAD)))
      setState(result)
    } catch {
      /* offline / server down: keep what we have */
    }
  }, [today])

  useEffect(() => {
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
