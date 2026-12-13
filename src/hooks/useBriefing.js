import { useCallback, useEffect, useState } from 'react'
import { briefingApi } from '../lib/api'

const POLL_MS = 60_000

/**
 * Briefing items (news cards and server notices) stored on the server. Pushed by n8n / RSS, shown here, dismissed from the UI.
 * Edits apply immediately and are rolled back by a reload if the server refuses them.
 */
export function useBriefing() {
  const [items, setItems] = useState([])

  const reload = useCallback(async () => {
    try {
      setItems(await briefingApi.list())
    } catch {
      /* offline / server down: keep what we have */
    }
  }, [])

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
