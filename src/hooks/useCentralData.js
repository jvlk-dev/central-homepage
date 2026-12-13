import { INITIAL_BLOCKS } from '../data/mock'
import { hydrateSettings, seedApps, seedCalendars, seedCountdowns, seedEvents, seedNewsPicks, seedTodos } from '../data/seeds'
import { useLocalStorage } from './useLocalStorage'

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

/** Every persisted collection in one place; each is a [value, setValue] pair backed by localStorage. */
export function useCentralData() {
  return {
    settings: useLocalStorage(STORAGE.settings, null, hydrateSettings),
    blocks: useLocalStorage(STORAGE.blocks, null, listOr(() => INITIAL_BLOCKS)),
    journal: useLocalStorage(STORAGE.journal, null, objectOr(() => ({}))),
    apps: useLocalStorage(STORAGE.apps, null, listOr(seedApps)),
    calendars: useLocalStorage(STORAGE.calendars, null, listOr(seedCalendars)),
    events: useLocalStorage(STORAGE.events, null, listOr(() => seedEvents())),
    countdowns: useLocalStorage(STORAGE.countdowns, null, listOr(() => seedCountdowns())),
    todos: useLocalStorage(STORAGE.todos, null, listOr(seedTodos)),
    newsPicks: useLocalStorage(STORAGE.newsPicks, null, objectOr(seedNewsPicks)),
  }
}
