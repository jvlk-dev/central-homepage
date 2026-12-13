import { useEffect, useState } from 'react'

/** Preloads an image URL → 'idle' | 'loading' | 'loaded' | 'error'. */
export function useImageStatus(url) {
  const [state, setState] = useState({ url: '', status: 'idle' })

  useEffect(() => {
    if (!url) return undefined
    let cancelled = false
    const img = new Image()
    img.onload = () => !cancelled && setState({ url, status: 'loaded' })
    img.onerror = () => !cancelled && setState({ url, status: 'error' })
    img.src = url
    return () => {
      cancelled = true
    }
  }, [url])

  if (!url) return 'idle'
  return state.url === url ? state.status : 'loading'
}
