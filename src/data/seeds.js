import { addDays, dateKey, toLocalInput } from '../lib/time'

/*
 * First-launch defaults. Everything here is copied into localStorage on first run and from then on
 * lives in app state (editable from the UI) — components never import these arrays directly.
 */

const legacySettings = () => {
  try {
    return JSON.parse(localStorage.getItem('central.settings') ?? 'null') ?? {}
  } catch {
    return {}
  }
}

export function seedApps() {
  const old = legacySettings().services ?? {} // v1 stored one URL per service
  return [
    { id: 'nextcloud', title: 'Nextcloud', url: old.nextcloud ?? '', icon: 'cloud', color: '#8dbbe6' },
    { id: 'openwebui', title: 'Open WebUI', url: old.openwebui ?? '', icon: 'sparkles', color: '#d4d7e0' },
    { id: 'jellyfin', title: 'Jellyfin', url: old.jellyfin ?? '', icon: 'film', color: '#b49cdc' },
    { id: 'gitea', title: 'Gitea', url: old.gitea ?? '', icon: 'git-branch', color: '#93c98f' },
    { id: 'litellm', title: 'LiteLLM', url: old.litellm ?? '', icon: 'zap', color: '#e2bd7c' },
    { id: 'casaos', title: 'CasaOS', url: old.casaos ?? '', icon: 'server', color: '#82c4c7' },
  ]
}

export const seedCalendars = () => [
  { id: 'personal', label: 'Personal', color: '#86c9ad' },
  { id: 'schedule', label: 'Schedule', color: '#9aa8f5' },
  { id: 'family', label: 'Family', color: '#e2bd7c' },
]

const t = (h, m = 0) => h * 60 + m

/** Dates are relative to first launch so the mock calendar always has something around "today". */
export function seedEvents(now = new Date()) {
  const day = (n) => dateKey(addDays(now, n))
  const nextSunday = ((7 - now.getDay()) % 7) || 7

  // "Valheim Next Update" lands 4d 12h 30m from now.
  const valheim = new Date(now.getTime() + (4 * 24 + 12) * 3600_000 + 30 * 60_000)
  const vStart = valheim.getHours() * 60 + valheim.getMinutes()

  return [
    { id: 'ev-grandma', title: 'Grandmother’s Birthday', calendarId: 'family', date: day(0), allDay: true, yearly: true, note: 'Call before dinner' },
    { id: 'ev-doctor', title: 'Doctor Appointment', calendarId: 'personal', date: day(0), start: t(14), end: t(15), note: 'Dr. Meyer · Central Clinic' },
    { id: 'ev-call', title: 'Family video call', calendarId: 'family', date: day(0), start: t(19), end: t(19, 45), note: 'Nextcloud Talk' },
    { id: 'ev-valheim-night', title: 'Valheim night', calendarId: 'personal', date: day(0), start: t(20, 30), end: t(22), note: 'Dedicated server · 4 players' },
    { id: 'ev-standup', title: 'Team stand-up', calendarId: 'schedule', date: day(1), start: t(9, 30), end: t(9, 45), note: 'Video call' },
    { id: 'ev-backup', title: 'Backup review', calendarId: 'schedule', date: day(2), start: t(16), end: t(16, 30), note: 'Check Borg + Nextcloud snapshots' },
    { id: 'ev-dentist', title: 'Dentist check-up', calendarId: 'personal', date: day(3), start: t(8, 15), end: t(9), note: 'Bring insurance card' },
    {
      id: 'ev-valheim', title: 'Valheim Next Update', calendarId: 'personal', date: dateKey(valheim),
      start: vStart, end: Math.min(vStart + 60, t(23, 59)), note: 'Update the dedicated server',
    },
    { id: 'ev-car', title: 'Car service (TÜV)', calendarId: 'personal', date: day(6), allDay: true, note: 'Drop off before 08:00' },
    { id: 'ev-maint', title: 'Weekly maintenance script', calendarId: 'schedule', date: day(nextSunday), start: t(3), end: t(4), note: 'gitea · ops/maintenance #42' },
    { id: 'ev-movie', title: 'Movie night', calendarId: 'family', date: day(8), start: t(19, 30), end: t(22), note: 'Jellyfin · pick a classic' },
    { id: 'ev-review', title: 'Quarterly planning', calendarId: 'schedule', date: day(10), start: t(13), end: t(15), note: 'Roadmap + budget' },
    { id: 'ev-xmas', title: 'Christmas Eve', calendarId: 'family', date: `${now.getFullYear()}-12-24`, allDay: true, yearly: true, note: 'Dinner at 18:00' },
  ]
}

export function seedCountdowns(now = new Date()) {
  const old = legacySettings().countdown // keep a v1 custom target if the user had set one
  const xmas = new Date(now.getFullYear(), 11, 24, 18, 0)
  const keepOld = old?.label && old.target
  return [
    { id: 'cd-valheim', label: 'Valheim Next Update', mode: 'event', eventId: 'ev-valheim' },
    { id: 'cd-maint', label: 'Weekly maintenance', mode: 'event', eventId: 'ev-maint' },
    {
      id: 'cd-xmas',
      label: keepOld ? old.label : 'Christmas dinner',
      mode: 'custom',
      target: keepOld ? old.target : toLocalInput(xmas > now ? xmas : new Date(now.getFullYear() + 1, 11, 24, 18, 0)),
    },
  ]
}

export const seedTodos = () => [
  { id: 'td1', title: 'Buy gift for grandmother', tag: 'Groceries', done: false },
  { id: 'td2', title: 'Back up the Valheim world', tag: 'Server', done: false },
  { id: 'td3', title: 'Reply to the landlord', tag: 'Personal', done: false },
]

export const seedNewsPicks = () => ({ n1: true, n2: true, n3: false })

export const defaultSettings = () => ({
  timeOverride: 'auto', // auto | morning | afternoon | evening — previews the greeting
  background: { url: '', blur: 8, darkness: 55 },
  widgets: { calendar: true, countdowns: true, serverPulse: true, news: true },
  briefing: { weather: true, agenda: true, maintenance: true, news: true },
  askAiUrl: legacySettings().services?.openwebui ?? '', // Open WebUI base URL for "Ask AI"
})

/** Merge stored settings over defaults (one level deep) so new keys survive upgrades. */
export function hydrateSettings(stored) {
  const defaults = defaultSettings()
  const s = stored ?? {}
  const out = { ...defaults, ...s }
  for (const k of ['background', 'widgets', 'briefing']) out[k] = { ...defaults[k], ...(s[k] ?? {}) }
  delete out.services // v1 leftovers
  delete out.countdown
  delete out.name
  return out
}
