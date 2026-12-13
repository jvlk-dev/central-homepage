import { Ban, Check } from 'lucide-react'
import { SWATCHES } from '../data/options'

/** Muted preset swatches + a custom colour input. `allowNone` adds a "no colour" choice (value ''). */
export default function ColorPicker({ value, onChange, allowNone = false }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {allowNone && (
        <button type="button" onClick={() => onChange('')} aria-label="No colour" aria-pressed={!value} className={`grid h-7 w-7 place-items-center rounded-full border text-zinc-500 transition-colors ${!value ? 'border-white/40 text-zinc-200' : 'border-white/10 hover:border-white/25'}`}>
          <Ban size={13} />
        </button>
      )}
      {SWATCHES.map((c) => (
        <button key={c} type="button" onClick={() => onChange(c)} aria-label={`Colour ${c}`} aria-pressed={value === c} style={{ backgroundColor: c }} className="grid h-7 w-7 place-items-center rounded-full ring-offset-2 ring-offset-[#12141c] transition-transform hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-white/60">
          {value === c && <Check size={13} className="text-ink-950" strokeWidth={3} />}
        </button>
      ))}
      <label className="relative grid h-7 w-7 cursor-pointer place-items-center overflow-hidden rounded-full border border-white/15 bg-[conic-gradient(from_0deg,#e29a9a,#e2bd7c,#86c9ad,#8dbbe6,#b49cdc,#e29a9a)]" title="Custom colour">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#9aa8f5'} onChange={(e) => onChange(e.target.value)} aria-label="Custom colour" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
    </div>
  )
}
