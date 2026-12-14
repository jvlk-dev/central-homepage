import crypto from 'node:crypto'
import ICAL from 'ical.js'
import { XMLParser } from 'fast-xml-parser'

/*
 * Minimal CalDAV client (Nextcloud, Radicale, Baikal, ...): discover the calendars under the configured URL,
 * ask each for the VEVENTs in a time window and flatten them into plain JSON events; create and delete single events.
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
  htmlEntities: true, // sabre/dav (Nextcloud) writes the CR of every iCalendar line as &#13;; without decoding it no event parses
  isArray: (name) => name === 'response' || name === 'propstat',
})

/** An error whose message is safe and useful to show in the Settings UI. */
export class CaldavError extends Error {}

const PROPFIND = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/">
  <d:prop><d:resourcetype/><d:displayname/><d:getetag/><d:getcontenttype/><a:calendar-color/><c:supported-calendar-component-set/></d:prop>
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

const basicAuth = (config) => `Basic ${Buffer.from(`${config.username}:${config.password}`, 'utf8').toString('base64')}`

const log = (...args) => console.log('[caldav]', ...args)

/** Calendars below baseUrl (or baseUrl itself when it already is one), each with the hrefs of the event objects the server listed. */
async function discoverCalendars(baseUrl, auth) {
  const out = []
  const responses = await dav(baseUrl, { method: 'PROPFIND', depth: 1, body: PROPFIND, auth })
  const objectHrefs = responses.map((r) => textOf(r.href)).filter((h) => h.toLowerCase().endsWith('.ics'))
  log(`PROPFIND ${baseUrl}: ${responses.length} entries, ${objectHrefs.length} .ics hrefs`)
  for (const response of responses) {
    const prop = okProps(response)
    const type = prop.resourcetype
    if (!type || typeof type !== 'object' || !('calendar' in type)) continue // the home itself, inboxes, address books, event objects, ...
    if (prop['supported-calendar-component-set'] && !JSON.stringify(prop['supported-calendar-component-set']).includes('VEVENT')) continue // task lists
    const href = textOf(response.href)
    const slug = decodeURIComponent(href.replace(/\/+$/, '').split('/').pop() || 'calendar')
    const color = /^#[0-9a-f]{6}/i.exec(textOf(prop['calendar-color']))?.[0] ?? null // drops the alpha pair of #RRGGBBAA
    const own = href.endsWith('/') ? href.slice(0, -1) : href
    out.push({ id: slug, label: textOf(prop.displayname) || slug, color, url: new URL(href, baseUrl).href, objectHrefs: objectHrefs.filter((h) => h.startsWith(own + '/')) })
  }
  return out
}

const pad = (n) => String(n).padStart(2, '0')
const dateOnly = (t) => `${t.year}-${pad(t.month)}-${pad(t.day)}` // not toJSDate(): that would shift a date by the server UTC offset

function toEvent(calendarId, href, { item, startDate, endDate }) {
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
    href, // the object's real address on the server (not always <uid>.ics); used to delete it
    recurring: item.isRecurring() || item.component.hasProperty('recurrence-id'),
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
function eventsFromIcs(calendarId, href, ics, from, to, stats) {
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
    const ev = toEvent(calendarId, href, details)
    if (ev) out.push(ev)
  }

  for (const e of masters) {
    if (!e.isRecurring()) {
      push({ item: e, startDate: e.startDate, endDate: e.endDate })
      continue
    }
    stats.recurringExpandedLocally += 1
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

/** hrefs of the .ics objects listed in a calendar collection. */
async function listObjectHrefs(calendarUrl, auth) {
  const responses = await dav(calendarUrl, { method: 'PROPFIND', depth: 1, body: PROPFIND, auth })
  return responses.map((r) => textOf(r.href)).filter((h) => h.toLowerCase().endsWith('.ics'))
}

const overlaps = (e, from, to) => {
  const start = e.allDay ? Date.parse(`${e.start}T00:00:00Z`) : Date.parse(e.start)
  const end = e.allDay ? Date.parse(`${e.end}T00:00:00Z`) : Date.parse(e.end)
  return start < to.getTime() && Math.max(end, start + 1) > from.getTime()
}

/** Fallback when the REPORT yields nothing: download each .ics object on its own and parse it. */
async function fetchObjectsDirectly(cal, hrefs, auth, from, to, stats) {
  const events = []
  for (const href of hrefs.slice(0, 300)) {
    const url = new URL(href, cal.url).href
    try {
      const res = await fetch(url, { headers: { Authorization: auth, Accept: 'text/calendar' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      stats.objects += 1
      const all = eventsFromIcs(cal.id, href, await res.text(), from, to, stats)
      const inside = all.filter((e) => overlaps(e, from, to))
      stats.outsideWindow += all.length - inside.length
      events.push(...inside)
    } catch (e) {
      stats.errors.push(`${href}: ${e.message}`)
    }
  }
  return events
}

/**
 * Fetches every VEVENT calendar below `config.url` for [from, to). Returns { calendars, events, warnings }.
 * One calendar failing does not fail the sync; it is reported in `warnings`. Progress is logged with a [caldav] prefix.
 */
export async function fetchCalendars(config, from, to) {
  const auth = basicAuth(config)
  const calendars = await discoverCalendars(config.url, auth)
  log(`Found ${calendars.length} event calendar(s) under the URL; syncing ${from.toISOString().slice(0, 10)} .. ${to.toISOString().slice(0, 10)}`)
  if (calendars.length === 0) throw new CaldavError('Connected, but no event calendars were found under that URL.')

  const events = []
  const warnings = []
  const failed = new Set()
  await Promise.all(
    calendars.map(async (cal) => {
      const stats = { objects: 0, outsideWindow: 0, recurringExpandedLocally: 0, errors: [] }
      let found = []
      try {
        if (cal.objectHrefs.length) log(`${cal.label}: Found ${cal.objectHrefs.length} event hrefs`)
        for (const response of await dav(cal.url, { method: 'REPORT', depth: 1, body: reportBody(from, to), auth })) {
          const ics = textOf(okProps(response)['calendar-data'])
          if (!ics) continue
          stats.objects += 1
          try {
            found.push(...eventsFromIcs(cal.id, textOf(response.href), ics, from, to, stats))
          } catch (e) {
            stats.errors.push(`${textOf(response.href)}: ${e.message}`)
          }
        }
        log(`${cal.label}: REPORT returned ${stats.objects} event object(s), parsed ${found.length} event(s) in the window`)

        if (found.length === 0) {
          const hrefs = cal.objectHrefs.length ? cal.objectHrefs : await listObjectHrefs(cal.url, auth)
          if (hrefs.length) {
            log(`${cal.label}: REPORT gave no events but the server lists ${hrefs.length} .ics object(s); fetching them one by one`)
            stats.objects = 0
            found = await fetchObjectsDirectly(cal, hrefs, auth, from, to, stats)
            log(`${cal.label}: downloaded ${stats.objects} of ${hrefs.length} object(s), ${found.length} event(s) fall inside the window, ${stats.outsideWindow} outside it (only today -1 day .. +62 days is synced)`)
          }
        }
        if (stats.recurringExpandedLocally) log(`${cal.label}: ${stats.recurringExpandedLocally} recurring series were not expanded by the server and were expanded here`)
        for (const message of stats.errors) log(`${cal.label}: parse error: ${message}`)
        if (stats.errors.length) warnings.push(`${cal.label}: ${stats.errors.length} event(s) could not be read (${stats.errors[0]})`)
        events.push(...found)
      } catch (e) {
        log(`${cal.label}: failed: ${explain(e)}`)
        warnings.push(`${cal.label}: ${explain(e)}`)
        failed.add(cal.id)
      }
    }),
  )
  if (failed.size === calendars.length) throw new CaldavError(warnings[0])

  events.sort((a, b) => a.start.localeCompare(b.start))
  log(`Parsed ${events.length} events successfully${warnings.length ? ` (${warnings.length} warning(s))` : ''}`)
  return { calendars: calendars.map(({ id, label, color, url }) => ({ id, label, color, url })), events: events.slice(0, MAX_EVENTS), warnings }
}

/* ---------- writing: create and delete events ---------- */

// RFC 5545 text escaping and line folding (75 octets per line, CRLF line ends)
const BS = String.fromCharCode(92)
const NL = String.fromCharCode(10)
const escapeText = (s) => s.split(BS).join(BS + BS).split(';').join(BS + ';').split(',').join(BS + ',').split(String.fromCharCode(13)).join('').split(NL).join(BS + 'n')

function fold(line) {
  const out = []
  let current = ''
  let bytes = 0
  for (const ch of line) {
    const size = Buffer.byteLength(ch)
    if (bytes + size > 75) {
      out.push(current)
      current = ' ' // continuation lines start with one space, which counts towards their 75 octets
      bytes = 1
    }
    current += ch
    bytes += size
  }
  out.push(current)
  return out.join('\r\n')
}

const utcStamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/** A VCALENDAR holding one VEVENT. All-day: start / end are YYYY-MM-DD (end exclusive). Timed: start / end are Dates. */
function buildIcs({ uid, title, description, allDay, start, end }) {
  const when = allDay
    ? [`DTSTART;VALUE=DATE:${start.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${end.replace(/-/g, '')}`]
    : [`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`]
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Central//Homepage//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(new Date())}`,
    ...when,
    `SUMMARY:${escapeText(title)}`,
    ...(description ? [`DESCRIPTION:${escapeText(description)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return `${lines.map(fold).join('\r\n')}\r\n`
}

async function send(url, { method, auth, body, headers }) {
  try {
    return await fetch(url, { method, body, headers: { Authorization: auth, ...headers }, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (e) {
    throw new CaldavError(explain(e))
  }
}

function writeError(res, action) {
  if (res.status === 401) return new CaldavError('The server rejected the username or app password (401).')
  if (res.status === 403) return new CaldavError(`Nextcloud refused to ${action} (403). The calendar may be read-only (for example shared with view-only access).`)
  if (res.status === 404) return new CaldavError(`Nextcloud could not find the calendar to ${action} (404).`)
  if (res.status === 412) return new CaldavError('An event with that ID already exists (412). Try again.')
  return new CaldavError(`Nextcloud could not ${action} (HTTP ${res.status}).`)
}

/**
 * Creates an event in `calendar` ({ id, url }) with PUT <calendar>/<uuid>.ics. `input`: { title, description, allDay, start, end }
 * (all-day: YYYY-MM-DD strings, end exclusive; timed: Dates). Returns the event in the same shape the sync produces.
 */
export async function createEvent(config, calendar, input) {
  const uid = crypto.randomUUID()
  const base = calendar.url.endsWith('/') ? calendar.url : `${calendar.url}/`
  const target = new URL(`${uid}.ics`, base)
  const res = await send(target, {
    method: 'PUT',
    auth: basicAuth(config),
    body: buildIcs({ uid, ...input }),
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'If-None-Match': '*' }, // never overwrite an existing object
  })
  if (res.status !== 201 && res.status !== 204) throw writeError(res, 'create the event')
  const start = input.allDay ? input.start : input.start.toISOString()
  log(`Created event ${uid} in ${calendar.id} (HTTP ${res.status})`)
  return {
    id: `${calendar.id}~${uid}~${start}`,
    uid,
    href: target.pathname,
    recurring: false,
    calendarId: calendar.id,
    title: input.title,
    location: '',
    description: input.description,
    allDay: input.allDay,
    start,
    end: input.allDay ? input.end : input.end.toISOString(),
  }
}

/**
 * Updates DTSTART / DTEND of an existing event in place, keeping the rest of its VCALENDAR object intact.
 * `when`: { allDay, start, end } — all-day dates are YYYY-MM-DD strings (end exclusive), timed ones are Dates.
 * Returns the event in the same shape the sync produces.
 */
export async function updateEventTime(config, calendar, event, { allDay, start, end }) {
  const target = new URL(event.href, calendar.url)
  if (target.origin !== new URL(config.url).origin) throw new CaldavError('Refusing to send credentials to a different server.')
  const auth = basicAuth(config)
  const res = await send(target, { method: 'GET', auth, headers: { Accept: 'text/calendar' } })
  if (res.status === 401) throw new CaldavError('The server rejected the username or app password (401).')
  if (res.status === 403) throw new CaldavError('Nextcloud refused to read the event (403). The calendar may be read-only.')
  if (res.status === 404) throw new CaldavError('That event no longer exists in Nextcloud (404).')
  if (res.status !== 200) throw new CaldavError(`Nextcloud could not read the event to move it (HTTP ${res.status}).`)

  const root = new ICAL.Component(ICAL.parse(await res.text()))
  const vevents = root.getAllSubcomponents('vevent')
  const vevent = vevents.find((v) => String(v.getFirstPropertyValue('uid') ?? '') === event.uid) ?? vevents[0]
  if (!vevent) throw new CaldavError('The event could not be found in its CalDAV object.')

  const setTime = (name, value) => {
    vevent.removeAllProperties(name)
    vevent.addPropertyWithValue(name, value)
  }
  if (allDay) {
    setTime('dtstart', ICAL.Time.fromDateString(start))
    setTime('dtend', ICAL.Time.fromDateString(end))
  } else {
    setTime('dtstart', ICAL.Time.fromJSDate(start, true))
    setTime('dtend', ICAL.Time.fromJSDate(end, true))
  }

  const put = await send(target, {
    method: 'PUT',
    auth,
    body: root.toString(),
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
  })
  if (put.status !== 200 && put.status !== 201 && put.status !== 204) throw writeError(put, 'update the event')

  const startOut = allDay ? start : start.toISOString()
  log(`Moved event ${event.uid} in ${calendar.id} to ${startOut} (HTTP ${put.status})`)
  return {
    ...event,
    id: `${calendar.id}~${event.uid}~${startOut}`,
    calendarId: calendar.id,
    allDay,
    start: startOut,
    end: allDay ? end : end.toISOString(),
  }
}

/** Deletes one event object. `href` is the address the sync recorded; it must stay on the configured server. */
export async function deleteObject(config, calendar, href) {
  const target = new URL(href, calendar.url)
  if (target.origin !== new URL(config.url).origin) throw new CaldavError('Refusing to send credentials to a different server.')
  const res = await send(target, { method: 'DELETE', auth: basicAuth(config) })
  if (res.status === 404) return // already gone
  if (res.status !== 200 && res.status !== 204) throw writeError(res, 'delete the event')
  log(`Deleted ${target.pathname} (HTTP ${res.status})`)
}
