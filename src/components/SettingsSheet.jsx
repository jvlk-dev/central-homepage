import { useEffect, useState } from 'react'
import { CircleCheck, ImageOff, ImagePlus, RotateCcw } from 'lucide-react'
import Sheet from './Sheet'
import Toggle from './Toggle'
import AppsManager from './settings/AppsManager'
import CalendarsManager from './settings/CalendarsManager'
import { BriefingIntegration, CalendarIntegration, LocationSettings } from './settings/IntegrationsSettings'
import { BRIEFING_OPTIONS } from '../data/options'
import { useImageStatus } from '../hooks/useImageStatus'
import { ApiError, WALLPAPER_MAX_BYTES, uploadWallpaper } from '../lib/api'

const WIDGETS = [
  { key: 'calendar', label: 'Calendar', hint: 'Month view with multi-calendar tabs' },
  { key: 'countdowns', label: 'Countdowns', hint: 'Event-driven and custom timers' },
  { key: 'serverPulse', label: 'Server pulse', hint: 'Server notices pushed by your workflows' },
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

/** Wallpaper upload: the image is stored on the server and its local URL becomes the background. */
function WallpaperPicker({ url, onChange }) {
  const imgStatus = useImageStatus(url.trim())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!file) return
    if (file.size > WALLPAPER_MAX_BYTES) {
      setError(`That image is larger than ${WALLPAPER_MAX_BYTES / 1024 / 1024} MB.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      const uploaded = await uploadWallpaper(file)
      onChange(uploaded)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server, so the image was not uploaded.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <span className="mb-2 block text-sm text-zinc-300">Wallpaper</span>
      <label className={`btn cursor-pointer focus-within:ring-2 focus-within:ring-accent/50 ${busy ? 'pointer-events-none opacity-60' : ''}`}>
        <ImagePlus size={14} />
        {busy ? 'Uploading…' : url ? 'Replace image' : 'Upload image'}
        <input type="file" accept="image/*" onChange={pick} disabled={busy} className="sr-only" />
      </label>
      <span className="mt-2 flex min-h-4 items-center gap-1.5 text-xs">
        {error && (
          <span className="flex items-center gap-1.5 text-blush">
            <ImageOff size={12} /> {error}
          </span>
        )}
        {!error && imgStatus === 'loading' && <span className="text-zinc-500">Loading…</span>}
        {!error && imgStatus === 'loaded' && (
          <span className="flex items-center gap-1.5 text-sage">
            <CircleCheck size={12} /> Image loaded
          </span>
        )}
        {!error && imgStatus === 'error' && (
          <span className="flex items-center gap-1.5 text-blush">
            <ImageOff size={12} /> Could not load the current image
          </span>
        )}
      </span>
    </div>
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

export default function SettingsSheet({ open, onClose, section, settings, update, apps, setApps, calendars, setCalendars, remoteCalendars = [], eventCount, onDeleteCalendar, onCalendarSynced, onReset }) {
  const { background: bg, widgets, briefing } = settings

  return (
    <Sheet open={open} onClose={onClose} title="Customize" subtitle="Saved automatically and synced to your server.">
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
        <WallpaperPicker url={bg.url} onChange={({ url, mobileUrl }) => update({ background: { url, mobileUrl } })} />
        <Range label="Blur" value={bg.blur} min={0} max={32} unit="px" onChange={(blur) => update({ background: { blur } })} />
        <Range label="Darkness" value={bg.darkness} min={0} max={95} unit="%" onChange={(darkness) => update({ background: { darkness } })} />
        {bg.url && (
          <button onClick={() => update({ background: { url: '', mobileUrl: '' } })} className="text-xs text-zinc-500 hover:text-zinc-300">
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

      <Section id="settings-apps" title="QuickLaunch apps" hint="Add, edit, reorder or delete the apps in the launcher bar. Pick a library icon or upload your own. Leave the URL empty to simulate a launch.">
        <AppsManager apps={apps} setApps={setApps} />
      </Section>

      <Section id="settings-calendars" title="Device-only calendars" hint="Optional. Events in these calendars are stored on your server only, not in Nextcloud. Nextcloud calendars bring their own names and colours.">
        <CalendarsManager calendars={calendars} eventCount={eventCount} onChange={setCalendars} onDelete={onDeleteCalendar} />
      </Section>

      <Section id="settings-calendar-integration" title="Calendar integration" hint="Sync events from Nextcloud. The server connects to CalDAV, so your credentials never reach this browser.">
        <CalendarIntegration onSynced={onCalendarSynced} />
      </Section>

      <Section id="settings-timeline" title="Today’s timeline" hint="Pick the synced CalDAV calendar that feeds the Today’s Timeline widget. Events from other calendars stay in the Calendar widget.">
        <label className="block">
          <span className="mb-1.5 block text-sm text-zinc-300">Daily Timeline Calendar</span>
          <select
            value={settings.timelineCalendarId ?? ''}
            onChange={(e) => update({ timelineCalendarId: e.target.value })}
            aria-label="Daily Timeline Calendar"
            className="field"
          >
            <option value="" className="bg-ink-800">None — use local timeline blocks</option>
            {remoteCalendars.map((c) => {
              const value = c.serverId ?? String(c.id ?? '').replace(/^dav:/, '')
              return (
                <option key={value} value={value} className="bg-ink-800">
                  {c.label}
                </option>
              )
            })}
          </select>
          <span className="mt-1.5 block text-xs text-zinc-600">Only events from this calendar appear on Today’s Timeline, and “+ Add” creates events in it.</span>
        </label>
      </Section>

      <Section id="settings-weather" title="Weather & daylight" hint="Where the live weather and the sunrise / sunset arc are calculated.">
        <LocationSettings location={settings.location} onChange={(location) => update({ location })} />
      </Section>

      <Section id="settings-briefing-feed" title="Briefing feed integration" hint="Let n8n push news and server notices into the Briefing feed, or pull articles from RSS feeds.">
        <BriefingIntegration />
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
            if (window.confirm('Reset all settings, apps, calendars, events, countdowns, today’s schedule, to-dos and journal entries? Integration credentials and briefing cards are kept.')) onReset()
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
