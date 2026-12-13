import { INITIAL_BLOCKS } from '../data/mock'
import { hydrateSettings, seedApps, seedCalendars, seedCountdowns, seedEvents, seedNewsPicks, seedTodos } from '../data/seeds'
import { countdownsApi, scheduleApi } from '../lib/api'
import { useLocalStorage } from './useLocalStorage'
import { useSyncedList, useSyncedSetting } from './useServerSync'

export const STORAGE = {
  settings: 'central.settings',
  blocks: 'central.blocks',
  journal: 'central.journal',
  apps: 'central.apps',
  calendars: 'central.calendars',
  events: 'central.events',
  countdowns: 'central.countdowns',
  todos: 'central.todos',
  newsPicks: 'central.newsPicks',
}

// Stored data of the wrong shape (hand-edited / corrupted) falls back to the seed instead of crashing the UI.
const listOr = (seed) => (stored) => (Array.isArray(stored) ? stored : seed())
const objectOr = (seed) => (stored) => (stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : seed())

// Module level on purpose: the sync hooks depend on these staying referentially stable.
const hydrate = {
  blocks: listOr(() => INITIAL_BLOCKS),
  apps: listOr(seedApps),
  calendars: listOr(seedCalendars),
  events: listOr(() => seedEvents()),
  countdowns: listOr(() => seedCountdowns()),
}

/**
 * Every persisted collection in one place; each is a [value, setValue] pair backed by localStorage.
 * Settings, apps, calendars, events, today's schedule and countdowns are also synced to the server (/api);
 * journal, to-dos and news picks stay on this device. `today` (YYYY-MM-DD) selects the schedule day.
 */
export function useCentralData(today) {
  return {
    settings: useSyncedSetting(STORAGE.settings, 'settings', hydrateSettings),
    blocks: useSyncedList(STORAGE.blocks, hydrate.blocks, scheduleApi, today),
    journal: useLocalStorage(STORAGE.journal, null, objectOr(() => ({}))),
    apps: useSyncedSetting(STORAGE.apps, 'apps', hydrate.apps),
    calendars: useSyncedSetting(STORAGE.calendars, 'calendars', hydrate.calendars),
    events: useSyncedSetting(STORAGE.events, 'events', hydrate.events),
    countdowns: useSyncedList(STORAGE.countdowns, hydrate.countdowns, countdownsApi),
    todos: useLocalStorage(STORAGE.todos, null, listOr(seedTodos)),
    newsPicks: useLocalStorage(STORAGE.newsPicks, null, objectOr(seedNewsPicks)),
  }
}
