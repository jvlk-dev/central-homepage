import { toLocalInput } from '../lib/time'

const HOUR = 3600_000

// Default countdown: ~4d 12h 30m from first launch, then persisted so it keeps ticking down.
const defaultTarget = () => toLocalInput(new Date(Date.now() + 4 * 24 * HOUR + 12 * HOUR + 30 * 60_000))

export const makeDefaultSettings = () => ({
  name: 'Commander',
  timeOverride: 'auto', // auto | morning | afternoon | evening (handy for previewing the hero states)
  background: { url: '', blur: 8, darkness: 55 },
  widgets: { calendar: true, serverPulse: true, news: true },
  countdown: { label: 'Valheim Next Update', target: defaultTarget() },
  // Leave a URL empty to simulate the launch; add one to really open it.
  services: {
    nextcloud: '',
    openwebui: '',
    jellyfin: '',
    gitea: '',
    litellm: '',
    casaos: '',
  },
})

/** Merge stored settings over defaults (one level deep), so new keys survive upgrades. */
export function hydrateSettings(stored = {}) {
  const defaults = makeDefaultSettings()
  const out = { ...defaults, ...stored }
  for (const k of ['background', 'widgets', 'countdown', 'services']) {
    out[k] = { ...defaults[k], ...(stored[k] ?? {}) }
  }
  return out
}

export const BLOCK_TYPES = {
  work: { label: 'Work', tone: 'accent' },
  personal: { label: 'Personal', tone: 'sage' },
  workout: { label: 'Workout', tone: 'gold' },
}

const t = (h, m = 0) => h * 60 + m

export const INITIAL_BLOCKS = [
  { id: 'b1', title: 'Coffee & morning stretch', start: t(7), dur: 30, type: 'personal', done: true },
  { id: 'b2', title: 'Plan the day + inbox zero', start: t(8, 30), dur: 30, type: 'work', done: true },
  { id: 'b3', title: 'Setup new server app', start: t(9), dur: 90, type: 'work', done: false },
  { id: 'b4', title: 'Review Gitea pull requests', start: t(11), dur: 30, type: 'work', done: false },
  { id: 'b5', title: 'Lunch away from the screen', start: t(12, 30), dur: 30, type: 'personal', done: false },
  { id: 'b6', title: 'Doctor Appointment', start: t(14), dur: 60, type: 'personal', done: false },
  { id: 'b7', title: 'Deep work: LiteLLM routing config', start: t(15, 30), dur: 90, type: 'work', done: false },
  { id: 'b8', title: 'Triceps & Chest Split — 45 mins', start: t(17, 30), dur: 45, type: 'workout', done: false },
  { id: 'b9', title: 'Valheim night with friends', start: t(20, 30), dur: 90, type: 'personal', done: false },
]

export const QUOTES = [
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', by: 'Will Durant' },
  { text: 'The impediment to action advances action. What stands in the way becomes the way.', by: 'Marcus Aurelius' },
  { text: 'Simplicity is the ultimate sophistication.', by: 'Leonardo da Vinci' },
  { text: 'Do what you can, with what you have, where you are.', by: 'Theodore Roosevelt' },
  { text: 'Well begun is half done.', by: 'Aristotle' },
  { text: 'It is not that we have a short time to live, but that we waste much of it.', by: 'Seneca' },
  { text: 'Quality is not an act, it is a habit.', by: 'Aristotle' },
]

export const OVERNIGHT = [
  { icon: 'mail', label: '7 new emails', detail: '2 flagged' },
  { icon: 'shield', label: 'Backups verified', detail: '03:00 · 41 GB' },
  { icon: 'cloud', label: '4°C, clear skies', detail: 'High 9°C' },
]

export const EVENTS = [
  { id: 'e1', title: "Grandmother's Birthday", allDay: true, icon: 'cake', note: 'Call before dinner' },
  { id: 'e2', title: 'Doctor Appointment', start: t(14), end: t(15), icon: 'stethoscope', note: 'Dr. Meyer · Central Clinic' },
  { id: 'e3', title: 'Family video call', start: t(19), end: t(19, 45), icon: 'video', note: 'Nextcloud Talk' },
  { id: 'e4', title: 'Valheim night', start: t(20, 30), end: t(22), icon: 'gamepad', note: 'Dedicated server · 4 players' },
]

export const NEWS = [
  {
    id: 'n1',
    tag: 'Price Alert',
    title: 'RTX 5090 Price Drop Alert',
    source: 'Hardware Feed',
    ago: '12m ago',
    summary: 'Several retailers list the flagship GPU roughly 15% under MSRP. Stock is reported to hold through the weekend.',
    points: ['Lowest price in 90 days', '3 retailers in stock', 'AIB models trail by ~2 days'],
    trend: [100, 99, 101, 98, 97, 99, 96, 94, 93, 90, 87, 85],
    prompt: 'Summarise the RTX 5090 price drop: is it worth buying now for a local LLM rig versus waiting?',
  },
  {
    id: 'n2',
    tag: 'Self-hosted',
    title: 'Jellyfin 10.11 lands with faster library scans',
    source: 'r/selfhosted',
    ago: '1h ago',
    summary: 'The new release rewrites the scanner and adds smarter trickplay generation.',
    points: ['Scan time down ~40%', 'Migration runs on first start'],
    prompt: 'What changed in Jellyfin 10.11 and what should I check before upgrading my container?',
  },
  {
    id: 'n3',
    tag: 'Gaming',
    title: 'Valheim: next content patch notes teased',
    source: 'Steam News',
    ago: '3h ago',
    summary: 'The developers hinted at new biomes and base-building quality-of-life changes.',
    points: ['Server update required', 'World backups recommended'],
    prompt: 'Give me a checklist for safely updating a Valheim dedicated server for a major patch.',
  },
]

export const CONTAINERS = [
  { name: 'nextcloud', status: 'up', uptime: '34d' },
  { name: 'open-webui', status: 'up', uptime: '12d' },
  { name: 'litellm', status: 'up', uptime: '12d' },
  { name: 'jellyfin', status: 'up', uptime: '34d' },
  { name: 'gitea', status: 'up', uptime: '34d' },
  { name: 'valheim-server', status: 'up', uptime: '3d' },
  { name: 'postgres', status: 'up', uptime: '34d' },
  { name: 'redis', status: 'up', uptime: '34d' },
  { name: 'traefik', status: 'up', uptime: '34d' },
  { name: 'vaultwarden', status: 'up', uptime: '34d' },
  { name: 'uptime-kuma', status: 'up', uptime: '34d' },
  { name: 'portainer', status: 'up', uptime: '34d' },
  { name: 'syncthing', status: 'up', uptime: '34d' },
  { name: 'casaos', status: 'up', uptime: '34d' },
]

export const SERVICES = [
  { id: 'nextcloud', name: 'Nextcloud', icon: 'cloud', color: '#8dbbe6', status: 'online' },
  { id: 'openwebui', name: 'Open WebUI', icon: 'sparkles', color: '#d4d7e0', status: 'online' },
  { id: 'jellyfin', name: 'Jellyfin', icon: 'film', color: '#b49cdc', status: 'online' },
  { id: 'gitea', name: 'Gitea', icon: 'git', color: '#93c98f', status: 'online' },
  { id: 'litellm', name: 'LiteLLM', icon: 'zap', color: '#e2bd7c', status: 'online' },
  { id: 'casaos', name: 'CasaOS', icon: 'server', color: '#82c4c7', status: 'online' },
]
