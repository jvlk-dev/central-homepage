// Mock content for Phase 1. Replace with real integrations (Nextcloud, Gitea, weather API, ...) later.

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

export const WEATHER = { city: 'Prague', temp: 4, condition: 'Partly Cloudy', high: 7, low: 1 }

export const MAINTENANCE = {
  title: 'Weekly maintenance script scheduled for Sunday',
  source: 'gitea · ops/maintenance #42',
}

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

const UPTIME = { 'valheim-server': '3d', 'open-webui': '12d', litellm: '12d' }
export const CONTAINERS = [
  'nextcloud', 'open-webui', 'litellm', 'jellyfin', 'gitea', 'valheim-server', 'postgres',
  'redis', 'traefik', 'vaultwarden', 'uptime-kuma', 'portainer', 'syncthing', 'casaos',
].map((name) => ({ name, status: 'up', uptime: UPTIME[name] ?? '34d' }))

/** Muted swatches offered by the colour pickers. */
export const SWATCHES = ['#9aa8f5', '#86c9ad', '#e2bd7c', '#e29a9a', '#8dbbe6', '#b49cdc', '#82c4c7', '#d4d7e0']

export const BRIEFING_OPTIONS = [
  { key: 'weather', label: 'Weather', hint: 'Prague conditions and temperature' },
  { key: 'agenda', label: 'Nextcloud agenda', hint: 'Today’s calendar events and open to-dos' },
  { key: 'maintenance', label: 'Server maintenance', hint: 'Gitea notices about upcoming maintenance' },
  { key: 'news', label: 'Tech news', hint: 'Only the feed items you marked “Include in briefing”' },
]
