import { AppIcon, ICON_IDS } from '../lib/icons'

/** Scrollable grid of the Lucide icons available to QuickLaunch apps. */
export default function IconPicker({ value, onChange, color }) {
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
