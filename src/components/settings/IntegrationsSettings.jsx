import { useCallback, useEffect, useState } from 'react'
import { CircleCheck, Copy, KeyRound, Link2Off, MapPin, RefreshCw, TriangleAlert } from 'lucide-react'
import { ApiError, calendarApi, integrationsApi } from '../../lib/api'
import { PRAGUE } from '../../lib/solar'
import { dateKey } from '../../lib/time'

const errorText = (e) => (e instanceof ApiError ? e.message : 'Could not reach the server.')

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-zinc-300">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-zinc-600">{hint}</span>}
    </label>
  )
}

function Notice({ tone, children }) {
  const Icon = tone === 'ok' ? CircleCheck : TriangleAlert
  const color = tone === 'ok' ? 'text-sage' : 'text-blush'
  return (
    <p className={`flex items-start gap-1.5 text-xs ${color}`} role={tone === 'ok' ? 'status' : 'alert'}>
      <Icon size={13} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  )
}

/** Loads the (secret-free) integration config. `config` stays null until the server answered; `offline` is set if it never does. */
function useIntegrationConfig() {
  const [config, setConfig] = useState(null)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    let alive = true
    integrationsApi.get().then(
      (c) => alive && setConfig(c),
      () => alive && setOffline(true),
    )
    return () => {
      alive = false
    }
  }, [])
  return { config, setConfig, offline }
}

const OFFLINE = <p className="rounded-xl border border-dashed border-white/10 px-4 py-4 text-center text-xs text-zinc-600">Integrations are stored on the server, which cannot be reached right now.</p>

/* ---------- Nextcloud CalDAV ---------- */
export function CalendarIntegration({ onSynced }) {
  const { config, setConfig, offline } = useIntegrationConfig()
  const [draft, setDraft] = useState(null)
  const [status, setStatus] = useState(null) // { configured, syncedAt, error }
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // { tone, text }

  useEffect(() => {
    if (!config || draft) return
    setDraft({ url: config.caldav.url, username: config.caldav.username, password: '', intervalMin: String(config.caldav.intervalMin) })
    const today = dateKey(new Date())
    calendarApi.events(today, today).then(setStatus, () => {})
  }, [config, draft])

  if (offline) return OFFLINE
  if (!draft) return <p className="text-xs text-zinc-600">Loading…</p>

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const interval = Number(draft.intervalMin)
  const intervalOk = Number.isInteger(interval) && interval >= 1 && interval <= 1440
  let urlOk = false
  try {
    urlOk = ['http:', 'https:'].includes(new URL(draft.url.trim()).protocol)
  } catch {
    /* not a URL */
  }
  const hasPassword = config.caldav.hasPassword || draft.password !== ''
  const valid = urlOk && draft.username.trim() !== '' && hasPassword && intervalOk

  const saveAndSync = async (e) => {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setResult(null)
    try {
      const caldav = { url: draft.url.trim(), username: draft.username.trim(), intervalMin: interval }
      if (draft.password) caldav.password = draft.password
      setConfig(await integrationsApi.save({ caldav }))
      set({ password: '' })
      const sync = await calendarApi.sync()
      setStatus(sync)
      setResult(sync.error ? { tone: 'error', text: sync.error } : { tone: 'ok', text: `Connected. ${sync.calendars} ${sync.calendars === 1 ? 'calendar' : 'calendars'}, ${sync.events} events in the next two months.${sync.warnings.length ? ` ${sync.warnings.join(' ')}` : ''}` })
      onSynced()
    } catch (err) {
      setResult({ tone: 'error', text: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    if (!window.confirm('Disconnect Nextcloud? The saved URL, username and app password are removed from the server.')) return
    setBusy(true)
    try {
      setConfig(await integrationsApi.save({ caldav: { url: '', username: '', password: null } }))
      setDraft(null)
      setStatus(null)
      setResult({ tone: 'ok', text: 'Disconnected.' })
      onSynced()
    } catch (err) {
      setResult({ tone: 'error', text: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  const connected = config.caldav.url && config.caldav.hasPassword
  const syncedAt = status?.syncedAt ? new Date(status.syncedAt).toLocaleString('cs-CZ', { dateStyle: 'short', timeStyle: 'short' }) : null

  return (
    <form onSubmit={saveAndSync} className="space-y-4">
      <Field label="Nextcloud CalDAV base URL" hint="Your calendar home, e.g. https://cloud.example.com/remote.php/dav/calendars/username/. Every event calendar below it is synced.">
        <input value={draft.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://cloud.example.com/remote.php/dav/calendars/username/" inputMode="url" autoComplete="off" spellCheck={false} className="field" />
      </Field>
      <Field label="CalDAV username">
        <input value={draft.username} onChange={(e) => set({ username: e.target.value })} placeholder="username" autoComplete="off" spellCheck={false} className="field" />
      </Field>
      <Field label="App password / token" hint="Create one in Nextcloud under Settings → Security → Devices & sessions. It is stored in the server database and never sent back to the browser.">
        <input type="password" value={draft.password} onChange={(e) => set({ password: e.target.value })} placeholder={config.caldav.hasPassword ? '•••••••• saved — type to replace' : 'App password'} autoComplete="new-password" className="field" />
      </Field>
      <Field label="Sync interval (minutes)" hint="How often the server refreshes from Nextcloud. Default 15.">
        <input type="number" min={1} max={1440} step={1} value={draft.intervalMin} onChange={(e) => set({ intervalMin: e.target.value })} className="field !w-28" />
      </Field>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={!valid || busy} className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40">
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''} />
          {busy ? 'Syncing…' : connected ? 'Save & sync now' : 'Connect & sync'}
        </button>
        {connected && (
          <button type="button" onClick={disconnect} disabled={busy} className="btn !border-blush/25 !bg-blush/10 text-blush hover:!bg-blush/20">
            <Link2Off size={14} />
            Disconnect
          </button>
        )}
      </div>

      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      {!result && status?.error && <Notice tone="error">Last sync failed: {status.error}</Notice>}
      {!result && connected && !status?.error && <p className="text-xs text-zinc-600">{syncedAt ? `Last synced ${syncedAt}.` : 'Waiting for the first sync…'}</p>}
    </form>
  )
}

/* ---------- briefing webhook token + RSS feeds ---------- */
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('')

export function BriefingIntegration() {
  const { config, setConfig, offline } = useIntegrationConfig()
  const [token, setToken] = useState('')
  const [reveal, setReveal] = useState(false)
  const [feeds, setFeeds] = useState(null)
  const [busy, setBusy] = useState('')
  const [tokenResult, setTokenResult] = useState(null)
  const [feedResult, setFeedResult] = useState(null)

  useEffect(() => {
    if (config && feeds === null) setFeeds(config.briefing.rssFeeds.join('\n'))
  }, [config, feeds])

  const save = useCallback(
    async (key, patch, setNote, okText) => {
      setBusy(key)
      setNote(null)
      try {
        setConfig(await integrationsApi.save({ briefing: patch }))
        setNote({ tone: 'ok', text: okText })
        return true
      } catch (err) {
        setNote({ tone: 'error', text: errorText(err) })
        return false
      } finally {
        setBusy('')
      }
    },
    [setConfig],
  )

  if (offline) return OFFLINE
  if (!config || feeds === null) return <p className="text-xs text-zinc-600">Loading…</p>

  const tokenOk = token.trim().length >= 16
  const feedList = feeds.split('\n').map((l) => l.trim()).filter(Boolean)
  const endpoint = `${window.location.origin}/api/briefing`

  const saveToken = async (e) => {
    e.preventDefault()
    if (tokenOk && (await save('token', { token: token.trim() }, setTokenResult, 'Token saved. Use it as a Bearer token in your workflow.'))) {
      setToken('')
      setReveal(false)
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(token)
      setTokenResult({ tone: 'ok', text: 'Copied. Save it before you leave: it cannot be shown again.' })
    } catch {
      setReveal(true) // clipboard blocked (plain http): show the token so it can be copied by hand
    }
  }
  const revoke = async () => {
    if (window.confirm('Revoke the webhook token? External workflows posting to the briefing API will be rejected until you set a new one.')) await save('token', { token: null }, setTokenResult, 'Token revoked. The webhook is disabled.')
  }
  const saveFeeds = async (e) => {
    e.preventDefault()
    if (await save('feeds', { rssFeeds: feedList }, setFeedResult, feedList.length ? `Saved ${feedList.length} ${feedList.length === 1 ? 'feed' : 'feeds'}. Fetching now, then hourly.` : 'Feeds cleared.')) setFeeds(null)
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveToken} className="space-y-3">
        <Field label="Briefing API webhook token" hint="Your n8n workflow sends it as “Authorization: Bearer <token>”. Without a token the webhook is switched off. At least 16 characters.">
          <div className="flex gap-2">
            <input type={reveal ? 'text' : 'password'} value={token} onChange={(e) => setToken(e.target.value)} placeholder={config.briefing.hasToken ? '•••••••• saved — type to replace' : 'Paste or generate a token'} autoComplete="new-password" spellCheck={false} className="field font-mono" />
            <button type="button" onClick={() => (setToken(randomToken()), setReveal(true))} className="btn shrink-0">
              <KeyRound size={14} />
              Generate
            </button>
          </div>
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={!tokenOk || busy === 'token'} className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40">
            Save token
          </button>
          {token && (
            <button type="button" onClick={copy} className="btn">
              <Copy size={14} />
              Copy
            </button>
          )}
          {config.briefing.hasToken && (
            <button type="button" onClick={revoke} disabled={busy === 'token'} className="btn !border-blush/25 !bg-blush/10 text-blush hover:!bg-blush/20">
              Revoke
            </button>
          )}
        </div>
        {tokenResult && <Notice tone={tokenResult.tone}>{tokenResult.text}</Notice>}
        <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3">
          <p className="eyebrow mb-1.5">Push from n8n (HTTP Request node)</p>
          <pre className="overflow-x-auto whitespace-pre-wrap break-all text-[11px] leading-relaxed text-zinc-400">{`POST ${endpoint}
Authorization: Bearer <token>
Content-Type: application/json

{ "title": "…", "source": "…", "summary": "…",
  "category": "news | maintenance | alert",
  "url": "https://…", "include_in_tts": true }`}</pre>
          <p className="mt-2 text-[11px] text-zinc-600">Categories maintenance, alert, server, ops, gitea, system and infra appear in Server pulse; everything else in the Briefing feed. Re-posting the same URL updates the card instead of duplicating it.</p>
        </div>
      </form>

      <form onSubmit={saveFeeds} className="space-y-3">
        <Field label="RSS feeds (optional)" hint="One URL per line. The server fetches them every hour and adds the newest items (up to 5 per feed, from the last 3 days) to the Briefing feed.">
          <textarea value={feeds} onChange={(e) => setFeeds(e.target.value)} rows={4} placeholder="https://example.com/feed.xml" spellCheck={false} className="field font-mono text-xs" />
        </Field>
        <button type="submit" disabled={busy === 'feeds'} className="btn btn-primary disabled:opacity-40">
          Save feeds
        </button>
        {feedResult && <Notice tone={feedResult.tone}>{feedResult.text}</Notice>}
      </form>
    </div>
  )
}

/* ---------- weather / daylight location ---------- */
function validZone(tz) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

function locationProblem({ name, lat, lon, tz }) {
  if (!name.trim()) return 'Give the place a name.'
  if (lat.trim() === '' || !(Number(lat) >= -90 && Number(lat) <= 90)) return 'Latitude must be a number between -90 and 90.'
  if (lon.trim() === '' || !(Number(lon) >= -180 && Number(lon) <= 180)) return 'Longitude must be a number between -180 and 180.'
  if (!validZone(tz.trim())) return 'Unknown time zone. Use an IANA name such as Europe/Prague.'
  return ''
}

const toDraft = (loc) => ({ name: loc.name, lat: String(loc.lat), lon: String(loc.lon), tz: loc.tz })

/** Location used for the live weather and the sunrise / sunset arc. Saved with the other preferences in the server's settings table. */
export function LocationSettings({ location, onChange }) {
  const [draft, setDraft] = useState(() => toDraft(location))
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const problem = locationProblem(draft)
  const changed = JSON.stringify(draft) !== JSON.stringify(toDraft(location))

  const submit = (e) => {
    e.preventDefault()
    if (!problem) onChange({ name: draft.name.trim(), lat: Number(draft.lat), lon: Number(draft.lon), tz: draft.tz.trim() })
  }
  const reset = () => {
    setDraft(toDraft(PRAGUE))
    onChange({ ...PRAGUE })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Place name">
        <input value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Prague" className="field" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Latitude">
          <input value={draft.lat} onChange={(e) => set({ lat: e.target.value })} inputMode="decimal" placeholder="50.0755" className="field" />
        </Field>
        <Field label="Longitude">
          <input value={draft.lon} onChange={(e) => set({ lon: e.target.value })} inputMode="decimal" placeholder="14.4378" className="field" />
        </Field>
      </div>
      <Field label="Time zone" hint="Sunrise and sunset are shown in this zone. Weather comes from Open-Meteo.">
        <input value={draft.tz} onChange={(e) => set({ tz: e.target.value })} placeholder="Europe/Prague" spellCheck={false} className="field" />
      </Field>
      {problem && changed && <Notice tone="error">{problem}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!!problem || !changed} className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40">
          <MapPin size={14} />
          Save location
        </button>
        <button type="button" onClick={reset} className="text-xs text-zinc-500 hover:text-zinc-300">
          Reset to Prague
        </button>
      </div>
    </form>
  )
}
