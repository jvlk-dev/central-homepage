import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchSettings, isRejection, saveSettings } from '../lib/api'
import { remove, upsert } from '../lib/collections'
import { useLocalStorage } from './useLocalStorage'

/*
 * localStorage stays the working copy (instant UI, works offline); the server is the shared source of truth.
 *
 * Per collection we keep { dirty, synced, scope } next to the cached data:
 *   dirty  - local edits the server has not acknowledged yet (made offline, or still in flight)
 *   synced - this browser has talked to the server before (until then local data is a Phase 1 leftover or a first-run seed)
 * Reconciliation runs on mount, every minute, when the tab becomes visible and when the browser comes back online:
 *   dirty            -> push local to the server
 *   clean            -> adopt the copy from the server (picks up edits made on other devices)
 *   first ever sync  -> adopt the server copy, or push the local data if the server has none yet
 * If the API is unreachable every step silently fails and the app keeps running on the local copy.
 */

const POLL_MS = 60_000
const SAVE_DEBOUNCE_MS = 400

const metaKey = (storageKey) => `${storageKey}.sync`

function readMeta(storageKey) {
  try {
    return JSON.parse(localStorage.getItem(metaKey(storageKey))) ?? {}
  } catch {
    return {}
  }
}

function writeMeta(storageKey, patch) {
  try {
    localStorage.setItem(metaKey(storageKey), JSON.stringify({ ...readMeta(storageKey), ...patch }))
  } catch {
    /* quota / private mode */
  }
}

/**
 * Serialises sync work (so a push never races a reconcile), tracks a local-edit counter and wires the
 * triggers. `reconcile(engine)` must be referentially stable.
 */
function useSyncEngine(storageKey, reconcile) {
  const [engine] = useState(() => {
    let chain = Promise.resolve()
    let version = 0
    return {
      get version() {
        return version
      },
      // A failed task (offline) just leaves the data dirty; the next trigger retries.
      run(task) {
        chain = chain.then(task).catch(() => {})
        return chain
      },
      markDirty() {
        version += 1
        writeMeta(storageKey, { dirty: true })
      },
      /** Clears the dirty flag unless there was another edit while the request was in flight. */
      markClean(sinceVersion) {
        if (version === sinceVersion) writeMeta(storageKey, { dirty: false })
      },
    }
  })

  useEffect(() => {
    const sync = () => engine.run(() => reconcile(engine))
    const onVisible = () => document.visibilityState === 'visible' && sync()
    sync()
    const timer = setInterval(sync, POLL_MS)
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [engine, reconcile])

  return engine
}

const sameList = (a, b, fingerprint) => {
  const key = (list) => list.map(fingerprint).sort().join('\n')
  return a.length === b.length && key(a) === key(b)
}

/**
 * A [value, setValue] pair for one JSON document stored under `serverKey` in /api/settings
 * (preferences, QuickLaunch apps, calendars, ...). setValue accepts a value or an updater, like useState.
 */
export function useSyncedSetting(storageKey, serverKey, hydrate) {
  const [value, setValue] = useLocalStorage(storageKey, null, hydrate)
  const valueRef = useRef(value)
  useEffect(() => {
    valueRef.current = value
  })

  const push = useCallback(
    async (engine) => {
      const since = engine.version
      await saveSettings({ [serverKey]: valueRef.current })
      engine.markClean(since)
    },
    [serverKey],
  )

  const reconcile = useCallback(
    async (engine) => {
      const dirtyBefore = readMeta(storageKey).dirty
      const since = engine.version
      const remote = await fetchSettings()
      if (dirtyBefore || engine.version !== since || !(serverKey in remote)) return push(engine) // a fresh server also lands here
      const next = hydrate(remote[serverKey])
      if (JSON.stringify(next) !== JSON.stringify(valueRef.current)) setValue(next)
      return undefined
    },
    [storageKey, serverKey, hydrate, push, setValue],
  )

  const engine = useSyncEngine(storageKey, reconcile)

  useEffect(() => {
    if (!readMeta(storageKey).dirty) return undefined
    const timer = setTimeout(() => engine.run(() => push(engine)), SAVE_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [value, engine, push, storageKey])

  const update = useCallback(
    (next) => {
      engine.markDirty()
      setValue(next)
    },
    [engine, setValue],
  )

  return [value, update]
}

/**
 * A [list, setList] pair for items stored as rows behind `adapter` ({ load, save, remove, fingerprint }).
 * Callers keep using plain list updates; the difference to the last known server state is turned into
 * save/remove requests. `scope` selects which slice is shown (e.g. the schedule date).
 * `hydrate` and `adapter` must be stable (module level).
 */
export function useSyncedList(storageKey, hydrate, adapter, scope = '') {
  const [list, setList] = useLocalStorage(storageKey, null, hydrate)
  const listRef = useRef(list)
  const baseRef = useRef(null) // what the server is known to hold for scopeRef; null until first contact
  const scopeRef = useRef(null) // the scope the cached list belongs to
  if (scopeRef.current === null) scopeRef.current = readMeta(storageKey).scope ?? scope
  const [shownScope, setShownScope] = useState(() => scopeRef.current)
  useEffect(() => {
    listRef.current = list
  })

  const push = useCallback(
    async (engine) => {
      const since = engine.version
      const target = listRef.current
      const base = baseRef.current
      const wanted = new Set(target.map((i) => i.id))
      const known = new Map(base.map((i) => [i.id, adapter.fingerprint(i)]))

      for (const item of target) {
        if (known.get(item.id) === adapter.fingerprint(item)) continue
        try {
          await adapter.save(item, scopeRef.current)
        } catch (e) {
          if (!isRejection(e)) throw e
          console.warn('The server rejected an item, so it was not saved:', item, e.message) // one bad item must not block the queue
        }
        baseRef.current = upsert(baseRef.current, item)
      }
      for (const item of base) {
        if (wanted.has(item.id)) continue
        await adapter.remove(item.id)
        baseRef.current = remove(baseRef.current, item.id)
      }
      engine.markClean(since)
    },
    [adapter],
  )

  const reconcile = useCallback(
    async (engine) => {
      let meta = readMeta(storageKey)
      const scopeChanged = scopeRef.current !== scope

      if (scopeChanged) {
        // Flush edits that belong to the old scope first; a new day must never receive them.
        if (meta.dirty) {
          try {
            baseRef.current = await adapter.load(scopeRef.current)
            await push(engine)
          } catch {
            /* server unreachable: the old day's edits stay local */
          }
        }
        scopeRef.current = scope
        writeMeta(storageKey, { scope, dirty: false })
        meta = readMeta(storageKey)
        baseRef.current = null
        if (listRef.current.length) {
          listRef.current = []
          setList([])
        }
      }

      const target = scopeRef.current
      const since = engine.version
      let remote
      try {
        remote = await adapter.load(target)
      } catch {
        // Never show the previous day's rows when this day cannot be loaded.
        if (scopeRef.current === target) {
          baseRef.current = []
          writeMeta(storageKey, { synced: true, scope: target })
          if (listRef.current.length) {
            listRef.current = []
            setList([])
          }
          setShownScope(target)
        }
        return
      }
      if (scopeRef.current !== target) return // a newer day started loading while this response was in flight

      const local = listRef.current
      baseRef.current = remote
      writeMeta(storageKey, { synced: true, scope: target })

      const hasEdits = meta.dirty || engine.version !== since
      const seedServer = !meta.synced && remote.length === 0 && local.length > 0
      if (hasEdits || seedServer) {
        writeMeta(storageKey, { dirty: true })
        await push(engine)
      } else if (!sameList(remote, local, adapter.fingerprint)) {
        listRef.current = remote
        setList(remote)
      }
      setShownScope(target)
    },
    [storageKey, scope, adapter, push, setList],
  )

  const engine = useSyncEngine(storageKey, reconcile)

  // Every committed change (local edit or adopted server copy) lands here; push only when there are unsent edits.
  useEffect(() => {
    engine.run(async () => {
      if (baseRef.current && readMeta(storageKey).dirty) await push(engine)
    })
  }, [list, engine, push, storageKey])

  const update = useCallback(
    (next) => {
      engine.markDirty()
      setShownScope(scope)
      setList(next)
    },
    [engine, scope, setList],
  )

  // Hide rows that belong to another scope immediately, until the viewed day has loaded.
  return [shownScope === scope ? list : [], update]
}
