import { useEffect } from 'react'
import { CircleCheck, ImageOff, RotateCcw } from 'lucide-react'
import Sheet from './Sheet'
import Toggle from './Toggle'
import AppsManager from './settings/AppsManager'
import CalendarsManager from './settings/CalendarsManager'
import { BRIEFING_OPTIONS } from '../data/mock'
import { useImageStatus } from '../hooks/useImageStatus'

const WIDGETS = [
  { key: 'calendar', label: 'Calendar', hint: 'Month view with multi-calendar tabs' },
  { key: 'countdowns', label: 'Countdowns', hint: 'Event-driven and custom timers' },
  { key: 'serverPulse', label: 'Server pulse', hint: 'Container health and resource meters' },
  { key: 'news', label: 'Briefing feed', hint: 'News cards with Ask AI and briefing picks' },
]

function Section({ id, title, hint, children }) {
  return (
    <section id={id} className="scroll-mt-2 border-t border-white/[0.06] py-6 first:border-0 first:pt-2">
      <h3 className="eyebrow">{title}</h3>
      {hint && <p className="mb-4 mt-1 text-xs text-zinc-600">{hint}</p>}
      <div className={`space-y-4 ${hint ? '' : 'mt-4'}`}>{children}</div>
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

function ScrollToSection({ id }) {
  useEffect(() => {
    if (!id) return undefined
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 380)
    return () => clearTimeout(t)
  }, [id])
  return null
}

export default function SettingsSheet({ open, onClose, section, settings, update, apps, setApps, calendars, setCalendars, eventCount, onDeleteCalendar, onReset }) {
  const { background: bg, widgets, briefing } = settings
  const imgStatus = useImageStatus(bg.url.trim())

  return (
    <Sheet open={open} onClose={onClose} title="Customize" subtitle="Saved automatically to this device.">
      <ScrollToSection id={section} />

      <Section title="Display">
        <label className="block">
          <span className="mb-1 block text-sm text-zinc-300">Preview time of day</span>
          <span className="mb-2 block text-xs text-zinc-600">Test the morning, afternoon and evening greeting without waiting.</span>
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
                <ImageOff size={12} /> Could not load that image (check the URL or hotlink rules)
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

      <Section id="settings-apps" title="QuickLaunch apps" hint="Add, edit, reorder or delete the apps in the launcher bar. Leave the URL empty to simulate a launch.">
        <AppsManager apps={apps} setApps={setApps} />
      </Section>

      <Section id="settings-calendars" title="Calendars" hint="Labels and colour tags used by the calendar tabs and event cards.">
        <CalendarsManager calendars={calendars} eventCount={eventCount} onChange={setCalendars} onDelete={onDeleteCalendar} />
      </Section>

      <Section id="settings-briefing" title="Morning briefing" hint="What the audio briefing reads out. News items are picked individually in the Briefing feed.">
        {BRIEFING_OPTIONS.map((o) => (
          <label key={o.key} className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={briefing[o.key]} onChange={(e) => update({ briefing: { [o.key]: e.target.checked } })} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#9aa8f5]" />
            <span>
              <span className="block text-sm text-zinc-200">{o.label}</span>
              <span className="block text-xs text-zinc-600">{o.hint}</span>
            </span>
          </label>
        ))}
        <label className="block pt-2">
          <span className="mb-1 block text-sm text-zinc-300">Open WebUI URL for “Ask AI”</span>
          <span className="mb-2 block text-xs text-zinc-600">Opens a new tab with your prompt prefilled. Leave empty to simulate.</span>
          <input value={settings.askAiUrl} onChange={(e) => update({ askAiUrl: e.target.value })} placeholder="http://openwebui.local:3000" inputMode="url" className="field" />
        </label>
      </Section>

      <div className="border-t border-white/[0.06] pt-6">
        <button
          onClick={() => {
            if (window.confirm('Reset all settings, apps, calendars, events, countdowns, schedule and journal entries on this device?')) onReset()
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
