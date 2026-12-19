import { hydrateSettings } from '../lib/settings'
import { scheduleApi } from '../lib/api'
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
}

// Stored data of the wrong shape (hand-edited / corrupted) falls back to empty instead of crashing the UI.
const listOrEmpty = (stored) => (Array.isArray(stored) ? stored : [])
const objectOrEmpty = (stored) => (stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {})

/**
 * Every persisted collection in one place; each is a [value, setValue] pair backed by localStorage.
 * Settings, apps, calendars, events, countdowns and the viewed day's schedule are also synced to the server (/api), where
 * they are stored in SQLite; journal and to-dos stay on this device. Nothing is pre-filled: a fresh install starts empty.
 * `date` (YYYY-MM-DD) selects the schedule day being viewed.
 */
export function useCentralData(date) {
  return {
    settings: useSyncedSetting(STORAGE.settings, 'settings', hydrateSettings),
    blocks: useSyncedList(STORAGE.blocks, listOrEmpty, scheduleApi, date),
    journal: useLocalStorage(STORAGE.journal, null, objectOrEmpty),
    apps: useSyncedSetting(STORAGE.apps, 'apps', listOrEmpty),
    calendars: useSyncedSetting(STORAGE.calendars, 'calendars', listOrEmpty),
    events: useSyncedSetting(STORAGE.events, 'events', listOrEmpty),
    countdowns: useSyncedSetting(STORAGE.countdowns, 'countdowns', listOrEmpty),
    todos: useLocalStorage(STORAGE.todos, null, listOrEmpty),
  }
}
