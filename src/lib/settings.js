import { PRAGUE } from './solar'

/** Preference defaults. Merged under whatever the server has stored, so settings added later still get a value. */
export const defaultSettings = () => ({
  timeOverride: 'auto', // auto | morning | afternoon | evening — previews the greeting
  background: { url: '', mobileUrl: '', blur: 8, darkness: 55 },
  widgets: { calendar: true, countdowns: true, serverPulse: true, news: true },
  briefing: { weather: true, agenda: true, maintenance: true, news: true },
  location: { ...PRAGUE }, // weather + daylight location: { name, lat, lon, tz }
  askAiUrl: '', // Open WebUI base URL for "Ask AI"
  timelineCalendarId: '', // synced Nextcloud calendar id feeding Today's Timeline
})

/** Merge stored settings over defaults (one level deep) so new keys survive upgrades. */
export function hydrateSettings(stored) {
  const defaults = defaultSettings()
  const s = stored && typeof stored === 'object' ? stored : {}
  const out = { ...defaults, ...s }
  for (const k of ['background', 'widgets', 'briefing', 'location']) out[k] = { ...defaults[k], ...(s[k] ?? {}) }
  if (!out.timelineCalendarId) out.timelineCalendarId = s.selected_timeline_calendar ?? s.selectedTimelineCalendar ?? ''
  // Leftovers of the Phase 1 settings shape.
  delete out.services
  delete out.countdown
  delete out.name
  return out
}
