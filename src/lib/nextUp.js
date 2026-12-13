import { dateKey } from './time'
import { eventsOn } from './events'

/**
 * Resolves what is happening now and what comes next today, from timeline blocks and calendar events.
 * Calendar events that are already on the timeline (same title and start) are listed once.
 */
export function resolveSchedule(now, blocks, events, calendars) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const at = (min) => midnight + min * 60_000

  const tasks = blocks
    .filter((b) => !b.done)
    .map((b) => ({ key: `b-${b.id}`, title: b.title, startMs: at(b.start), endMs: at(b.start + b.dur), source: 'Timeline', type: b.type }))

  const onTimeline = new Set(blocks.map((b) => `${b.title.toLowerCase()}|${b.start}`))
  const cal = eventsOn(events, dateKey(now))
    .filter((e) => !e.allDay && !onTimeline.has(`${e.title.toLowerCase()}|${e.start}`))
    .map((e) => {
      const calendar = calendars.find((c) => c.id === e.calendarId)
      return { key: `e-${e.id}`, title: e.title, startMs: at(e.start), endMs: at(e.end), source: calendar?.label ?? 'Calendar', color: calendar?.color }
    })

  const all = [...tasks, ...cal].sort((a, b) => a.startMs - b.startMs)
  const t = now.getTime()
  return {
    current: all.find((i) => i.startMs <= t && t < i.endMs) ?? null,
    next: all.find((i) => i.startMs > t) ?? null,
  }
}
