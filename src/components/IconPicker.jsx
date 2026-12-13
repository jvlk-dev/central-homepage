import { useState } from 'react'
import { ImageOff, Upload } from 'lucide-react'
import { ApiError, ICON_ACCEPT, ICON_MAX_BYTES, uploadIcon } from '../lib/api'
import { AppIcon, ICON_IDS, isIconUrl } from '../lib/icons'

/** Scrollable grid of the Lucide icons available to QuickLaunch apps. */
function IconGrid({ value, onChange, color }) {
  return (
    <div className="grid max-h-40 grid-cols-7 gap-1.5 overflow-y-auto overscroll-contain rounded-xl border border-white/[0.07] bg-black/20 p-2 sm:grid-cols-8">
      {ICON_IDS.map((id) => {
        const active = value === id
        return (
          <button key={id} type="button" onClick={() => onChange(id)} aria-label={id} aria-pressed={active} title={id} style={active && color ? { color } : undefined} className={`grid aspect-square place-items-center rounded-lg border transition-colors ${active ? 'border-white/25 bg-white/10 text-zinc-100' : 'border-transparent text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200'}`}>
            <AppIcon name={id} size={17} strokeWidth={1.6} />
          </button>
        )
      })}
    </div>
  )
}

/**
 * Pick a Lucide icon from the grid, or upload a PNG / SVG / WebP from this device. `value` is the Lucide key or the uploaded
 * image's URL, and is what ends up in the app's settings.
 */
export default function IconPicker({ value, onChange, color }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const custom = isIconUrl(value)

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!file) return
    if (file.size > ICON_MAX_BYTES) {
      setError(`That image is larger than ${ICON_MAX_BYTES / 1024 / 1024} MB.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      onChange(await uploadIcon(file))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server, so the image was not uploaded.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <label className={`btn cursor-pointer focus-within:ring-2 focus-within:ring-accent/50 ${busy ? 'pointer-events-none opacity-60' : ''}`}>
          <Upload size={14} />
          {busy ? 'Uploading…' : custom ? 'Replace image' : 'Upload your own'}
          <input type="file" accept={ICON_ACCEPT} onChange={pick} disabled={busy} className="sr-only" />
        </label>
        {custom && !error && <span className="text-xs text-sage">Custom image in use</span>}
        {error && (
          <span className="flex items-center gap-1.5 text-xs text-blush">
            <ImageOff size={12} /> {error}
          </span>
        )}
      </div>
      <p className="text-xs text-zinc-600">PNG, SVG or WebP up to 1 MB, from this device or your phone. Or pick one below.</p>
      <IconGrid value={value} onChange={onChange} color={color} />
    </div>
  )
}
