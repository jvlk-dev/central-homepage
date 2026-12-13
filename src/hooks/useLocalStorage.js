import { useEffect, useState } from 'react'

/**
 * useState that persists to localStorage.
 * `hydrate(stored)` lets callers merge stored data with defaults (stored is undefined on first run).
 */
export function useLocalStorage(key, fallback, hydrate) {
  const [value, setValue] = useState(() => {
    let stored
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) stored = JSON.parse(raw)
    } catch {
      /* corrupted or unavailable storage — fall through to defaults */
    }
    if (hydrate) return hydrate(stored)
    if (stored !== undefined) return stored
    return typeof fallback === 'function' ? fallback() : fallback
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* quota / private mode */
    }
  }, [key, value])

  return [value, setValue]
}
