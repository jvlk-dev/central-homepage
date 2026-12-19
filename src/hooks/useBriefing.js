import { useCallback, useEffect, useRef, useState } from 'react'
import { briefingApi } from '../lib/api'
import { addDays, parseKey } from '../lib/time'

const POLL_MS = 60_000

/**
 * Briefing items (news cards and server notices) stored on the server. Pushed by n8n / RSS, shown here, dismissed from the UI.
 * `date` (YYYY-MM-DD) scopes the items: today shows live active cards, other days show that local day's cards including
 * dismissed ones (historical, read-only view). Items are cleared while the new day loads, and stale responses are ignored.
 * Edits apply immediately and are rolled back by a reload if the server refuses them.
 */
export function useBriefing(date, isToday = true) {
  const [items, setItems] = useState([])
  const requestId = useRef(0)

  const reload = useCallback(async () => {
    const id = ++requestId.current
    try {
      const start = parseKey(date)
      const result = isToday
        ? await briefingApi.list()
        : await briefingApi.list({ from: start.toISOString(), to: addDays(start, 1).toISOString(), includeDismissed: true })
      if (id === requestId.current) setItems(result)
    } catch {
      /* offline / server down: keep what we have */
    }
  }, [date, isToday])

  useEffect(() => {
    requestId.current += 1
    setItems([])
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

  const optimistic = useCallback(
    async (apply, request) => {
      setItems(apply)
      try {
        await request()
      } catch {
        reload()
      }
    },
    [reload],
  )

  const dismiss = useCallback((id) => optimistic((list) => list.filter((i) => i.id !== id), () => briefingApi.dismiss(id)), [optimistic])
  const clear = useCallback((kind) => optimistic((list) => list.filter((i) => i.kind !== kind), () => briefingApi.clear(kind)), [optimistic])
  const setIncluded = useCallback(
    (id, include) => optimistic((list) => list.map((i) => (i.id === id ? { ...i, include_in_tts: include } : i)), () => briefingApi.setTts(id, include)),
    [optimistic],
  )

  return { items, reload, dismiss, clear, setIncluded }
}
