import { motion } from 'framer-motion'
import { CircleAlert, CircleCheck, ImageOff, RotateCcw } from 'lucide-react'
import Sheet from './Sheet'
import { SERVICES } from '../data/mock'
import { useImageStatus } from '../hooks/useImageStatus'

const WIDGETS = [
  { key: 'calendar', label: 'Calendar & countdown', hint: 'Nextcloud events and the milestone timer' },
  { key: 'serverPulse', label: 'Server pulse', hint: 'Container health and Gitea notices' },
  { key: 'news', label: 'Briefing feed', hint: 'News cards with “Ask AI”' },
]

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${checked ? 'border-accent/40 bg-accent/30' : 'border-white/10 bg-white/[0.06]'}`}>
      <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} className={`absolute top-0.5 h-[18px] w-[18px] rounded-full ${checked ? 'right-0.5 bg-indigo-100' : 'left-0.5 bg-zinc-400'}`} />
    </button>
  )
}

function Section({ title, children }) {
  return (
    <section className="border-t border-white/[0.06] py-6 first:border-0 first:pt-2">
      <h3 className="eyebrow mb-4">{title}</h3>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

function Range({ label, value, min, max, unit, onChange }) {
  return (
    <label className="block">
      <span className="mb-2 flex justify-between text-sm text-zinc-300">
        {label}
        <span className="tabular-nums text-zinc-500">
          {value}
          {unit}
        </span>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#9aa8f5]" />
    </label>
  )
}

export default function SettingsSheet({ open, onClose, settings, update, onReset }) {
  const { background: bg, widgets, countdown, services } = settings
  const imgStatus = useImageStatus(bg.url.trim())

  return (
    <Sheet open={open} onClose={onClose} title="Customize" subtitle="Saved automatically to this device.">
      <Section title="Profile">
        <label className="block">
          <span className="mb-2 block text-sm text-zinc-300">Your name</span>
          <input value={settings.name} onChange={(e) => update({ name: e.target.value })} className="field" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-zinc-300">Preview time of day</span>
          <span className="mb-2 block text-xs text-zinc-600">Test the three hero states without waiting.</span>
          <select value={settings.timeOverride} onChange={(e) => update({ timeOverride: e.target.value })} className="field">
            <option value="auto" className="bg-ink-800">Automatic (follow the clock)</option>
            <option value="morning" className="bg-ink-800">Morning</option>
            <option value="afternoon" className="bg-ink-800">Afternoon</option>
            <option value="evening" className="bg-ink-800">Evening</option>
          </select>
        </label>
      </Section>

      <Section title="Background">
        <label className="block">
          <span className="mb-2 block text-sm text-zinc-300">Image URL</span>
          <input value={bg.url} onChange={(e) => update({ background: { url: e.target.value } })} placeholder="https://…/wallpaper.jpg" inputMode="url" className="field" />
          <span className="mt-2 flex min-h-4 items-center gap-1.5 text-xs">
            {imgStatus === 'loading' && <span className="text-zinc-500">Loading…</span>}
            {imgStatus === 'loaded' && (
              <span className="flex items-center gap-1.5 text-sage">
                <CircleCheck size={12} /> Image loaded
              </span>
            )}
            {imgStatus === 'error' && (
              <span className="flex items-center gap-1.5 text-blush">
                <ImageOff size={12} /> Couldn’t load that image (check the URL or CORS/hotlink rules)
              </span>
            )}
          </span>
        </label>
        <Range label="Blur" value={bg.blur} min={0} max={32} unit="px" onChange={(blur) => update({ background: { blur } })} />
        <Range label="Darkness" value={bg.darkness} min={0} max={95} unit="%" onChange={(darkness) => update({ background: { darkness } })} />
        {bg.url && (
          <button onClick={() => update({ background: { url: '' } })} className="text-xs text-zinc-500 hover:text-zinc-300">
            Remove background image
          </button>
        )}
      </Section>

      <Section title="Widgets">
        {WIDGETS.map((w) => (
          <div key={w.key} className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-zinc-200">{w.label}</p>
              <p className="text-xs text-zinc-600">{w.hint}</p>
            </div>
            <Toggle checked={widgets[w.key]} onChange={(v) => update({ widgets: { [w.key]: v } })} label={`Show ${w.label}`} />
          </div>
        ))}
      </Section>

      <Section title="Countdown">
        <label className="block">
          <span className="mb-2 block text-sm text-zinc-300">Label</span>
          <input value={countdown.label} onChange={(e) => update({ countdown: { label: e.target.value } })} className="field" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-zinc-300">Target</span>
          <input type="datetime-local" value={countdown.target} onChange={(e) => update({ countdown: { target: e.target.value } })} className="field [color-scheme:dark]" />
        </label>
      </Section>

      <Section title="Quick launch links">
        <p className="-mt-2 flex items-start gap-2 text-xs text-zinc-600">
          <CircleAlert size={13} className="mt-0.5 shrink-0" />
          Leave empty to simulate. “Ask AI” deep-links to <code className="text-zinc-500">{'<Open WebUI>/?q=…'}</code>.
        </p>
        {SERVICES.map((s) => (
          <label key={s.id} className="block">
            <span className="mb-1.5 block text-sm text-zinc-300">{s.name}</span>
            <input value={services[s.id]} onChange={(e) => update({ services: { [s.id]: e.target.value } })} placeholder={`http://${s.id}.local`} inputMode="url" className="field" />
          </label>
        ))}
      </Section>

      <div className="border-t border-white/[0.06] pt-6">
        <button
          onClick={() => {
            if (window.confirm('Reset all settings, schedule and journal entries on this device?')) onReset()
          }}
          className="btn !border-blush/25 !bg-blush/10 text-blush hover:!bg-blush/20"
        >
          <RotateCcw size={14} />
          Reset everything
        </button>
      </div>
    </Sheet>
  )
}
