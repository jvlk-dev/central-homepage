import ICAL from 'ical.js'
import { XMLParser } from 'fast-xml-parser'

/*
 * Minimal read-only CalDAV client (Nextcloud, Radicale, Baikal, ...): discover the calendars under the configured URL,
 * ask each for the VEVENTs in a time window and flatten them into plain JSON events.
 *
 * Event: { id, uid, calendarId, title, location, description, allDay, start, end }
 *   timed events:   start / end are ISO instants (UTC)
 *   all-day events: start / end are YYYY-MM-DD dates (end is exclusive, as in iCalendar)
 */

const TIMEOUT_MS = 20_000
const MAX_INSTANCES_PER_SERIES = 400
const MAX_EVENTS = 2000

const xml = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: false,
  parseTagValue: false,
  trimValues: true,
  isArray: (name) => name === 'response' || name === 'propstat',
})

/** An error whose message is safe and useful to show in the Settings UI. */
export class CaldavError extends Error {}

const PROPFIND = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/">
  <d:prop><d:resourcetype/><d:displayname/><a:calendar-color/><c:supported-calendar-component-set/></d:prop>
</d:propfind>`

const icalStamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

const reportBody = (from, to) => `<?xml version="1.0" encoding="utf-8"?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:getetag/>
    <c:calendar-data><c:expand start="${icalStamp(from)}" end="${icalStamp(to)}"/></c:calendar-data>
  </d:prop>
  <c:filter>
    <c:comp-filter name="VCALENDAR">
      <c:comp-filter name="VEVENT"><c:time-range start="${icalStamp(from)}" end="${icalStamp(to)}"/></c:comp-filter>
    </c:comp-filter>
  </c:filter>
</c:calendar-query>`

function explain(error) {
  if (error instanceof CaldavError) return error.message
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return `The CalDAV server did not answer within ${TIMEOUT_MS / 1000} seconds.`
  const code = error?.cause?.code
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return `Could not resolve the server name (${error.cause.hostname ?? 'unknown host'}).`
  if (code === 'ECONNREFUSED') return 'The CalDAV server refused the connection.'
  if (typeof code === 'string' && /CERT|SSL|TLS/.test(code)) return `TLS certificate problem (${code}).`
  return `Could not reach the CalDAV server: ${error?.cause?.message ?? error?.message ?? 'unknown error'}`
}

async function dav(url, { method, depth, body, auth }) {
  let res
  try {
    res = await fetch(url, {
      method,
      headers: { Authorization: auth, Depth: String(depth), 'Content-Type': 'application/xml; charset=utf-8', Accept: 'application/xml, text/xml' },
      body,
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (e) {
    throw new CaldavError(explain(e))
  }
  if (res.status === 401) throw new CaldavError('The server rejected the username or app password (401).')
  if (res.status === 403) throw new CaldavError('Access denied (403). Check that this account may read that calendar path.')
  if (res.status === 404) throw new CaldavError('CalDAV URL not found (404). For Nextcloud it looks like https://host/remote.php/dav/calendars/USERNAME/')
  if (res.status !== 207) throw new CaldavError(`Unexpected response from the CalDAV server (HTTP ${res.status}).`)
  const parsed = xml.parse(await res.text())
  return parsed.multistatus?.response ?? []
}

/** The <prop> of the 200 OK propstat of a multistatus response. */
function okProps(response) {
  const stat = (response.propstat ?? []).find((p) => / 200 /.test(` ${p.status ?? ''} `))
  return stat && typeof stat.prop === 'object' ? stat.prop : {}
}

const textOf = (v) => (typeof v === 'string' ? v : typeof v?.['#text'] === 'string' ? v['#text'] : '')

async function discoverCalendars(baseUrl, auth) {
  const out = []
  for (const response of await dav(baseUrl, { method: 'PROPFIND', depth: 1, body: PROPFIND, auth })) {
    const prop = okProps(response)
    const type = prop.resourcetype
    if (!type || typeof type !== 'object' || !('calendar' in type)) continue // the home itself, inboxes, address books, ...
    if (prop['supported-calendar-component-set'] && !JSON.stringify(prop['supported-calendar-component-set']).includes('VEVENT')) continue // task lists
    const href = textOf(response.href)
    const slug = decodeURIComponent(href.replace(/\/+$/, '').split('/').pop() || 'calendar')
    const color = /^#[0-9a-f]{6}/i.exec(textOf(prop['calendar-color']))?.[0] ?? null // drops the alpha pair of #RRGGBBAA
    out.push({ id: slug, label: textOf(prop.displayname) || slug, color, url: new URL(href, baseUrl).href })
  }
  return out
}

const pad = (n) => String(n).padStart(2, '0')
const dateOnly = (t) => `${t.year}-${pad(t.month)}-${pad(t.day)}` // not toJSDate(): that would shift a date by the server UTC offset

function toEvent(calendarId, { item, startDate, endDate }) {
  if (/^cancelled$/i.test(item.component.getFirstPropertyValue('status') ?? '')) return null
  const allDay = startDate.isDate
  const start = allDay ? dateOnly(startDate) : startDate.toJSDate().toISOString()
  let end = allDay ? dateOnly(endDate) : endDate.toJSDate().toISOString()
  if (allDay && end <= start) {
    const next = startDate.clone() // a zero-length all-day event still occupies its day
    next.adjust(1, 0, 0, 0)
    end = dateOnly(next)
  }
  const description = (item.description ?? '').trim()
  return {
    id: `${calendarId}~${item.uid}~${start}`,
    uid: item.uid,
    calendarId,
    title: (item.summary ?? '').trim() || '(no title)',
    location: (item.location ?? '').trim(),
    description: description.length > 300 ? `${description.slice(0, 297)}...` : description,
    allDay,
    start,
    end,
  }
}

/** Events of one VCALENDAR document. The server normally expands recurrences (calendar-data/expand); if it did not, expand them here. */
function eventsFromIcs(calendarId, ics, from, to) {
  const root = new ICAL.Component(ICAL.parse(ics))
  for (const tz of root.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(tz)

  const all = root.getAllSubcomponents('vevent').map((v) => new ICAL.Event(v))
  const masters = all.filter((e) => !e.isRecurrenceException())
  const exceptions = all.filter((e) => e.isRecurrenceException())
  const series = new Map(masters.filter((e) => e.isRecurring()).map((e) => [e.uid, e]))
  for (const ex of exceptions) series.get(ex.uid)?.relateException(ex)

  const fromT = ICAL.Time.fromJSDate(from, true)
  const toT = ICAL.Time.fromJSDate(to, true)
  const out = []
  const push = (details) => {
    const ev = toEvent(calendarId, details)
    if (ev) out.push(ev)
  }

  for (const e of masters) {
    if (!e.isRecurring()) {
      push({ item: e, startDate: e.startDate, endDate: e.endDate })
      continue
    }
    const it = e.iterator()
    for (let n = 0, next = it.next(); next && n < MAX_INSTANCES_PER_SERIES && next.compare(toT) < 0; n++, next = it.next()) {
      const d = e.getOccurrenceDetails(next)
      if (d.endDate.compare(fromT) > 0) push(d)
    }
  }
  // Instances that arrive without their series (the server already expanded them).
  for (const e of exceptions) if (!series.has(e.uid)) push({ item: e, startDate: e.startDate, endDate: e.endDate })
  return out
}

/**
 * Fetches every VEVENT calendar below `config.url` for [from, to). Returns { calendars, events, warnings }.
 * One calendar failing does not fail the sync; it is reported in `warnings`.
 */
export async function fetchCalendars(config, from, to) {
  const auth = `Basic ${Buffer.from(`${config.username}:${config.password}`, 'utf8').toString('base64')}`
  const calendars = await discoverCalendars(config.url, auth)
  if (calendars.length === 0) throw new CaldavError('Connected, but no event calendars were found under that URL.')

  const events = []
  const warnings = []
  const failed = new Set()
  await Promise.all(
    calendars.map(async (cal) => {
      try {
        for (const response of await dav(cal.url, { method: 'REPORT', depth: 1, body: reportBody(from, to), auth })) {
          const ics = textOf(okProps(response)['calendar-data'])
          if (!ics) continue
          try {
            events.push(...eventsFromIcs(cal.id, ics, from, to))
          } catch (e) {
            warnings.push(`${cal.label}: skipped an unreadable event (${e.message})`)
          }
        }
      } catch (e) {
        warnings.push(`${cal.label}: ${explain(e)}`)
        failed.add(cal.id)
      }
    }),
  )
  if (failed.size === calendars.length) throw new CaldavError(warnings[0])

  events.sort((a, b) => a.start.localeCompare(b.start))
  return { calendars: calendars.map(({ id, label, color }) => ({ id, label, color })), events: events.slice(0, MAX_EVENTS), warnings }
}
