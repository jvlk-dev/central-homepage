import { dateKey } from './time'
import { eventsOn } from './events'

/**
 * Resolves what is happening now and what comes next for the viewed day, from timeline blocks and calendar events.
 * `refDate` carries the viewed day's date with the current clock time; calendar events already on the timeline
 * (same title and start) are listed once.
 */
export function resolveSchedule(refDate, blocks, events, calendars) {
  const midnight = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()).getTime()
  const at = (min) => midnight + min * 60_000

  const tasks = blocks
    .filter((b) => !b.done)
    .map((b) => ({ key: `b-${b.id}`, title: b.title, startMs: at(b.start), endMs: at(b.start + b.dur), source: 'Timeline', type: b.type }))

  const onTimeline = new Set(blocks.map((b) => `${b.title.toLowerCase()}|${b.start}`))
  const cal = eventsOn(events, dateKey(refDate))
    .filter((e) => !e.allDay && !onTimeline.has(`${e.title.toLowerCase()}|${e.start}`))
    .map((e) => {
      const calendar = calendars.find((c) => c.id === e.calendarId)
      return { key: `e-${e.id}`, title: e.title, startMs: at(e.start), endMs: at(e.end), source: calendar?.label ?? 'Calendar', color: calendar?.color }
    })

  const all = [...tasks, ...cal].sort((a, b) => a.startMs - b.startMs)
  const t = refDate.getTime()
  return {
    current: all.find((i) => i.startMs <= t && t < i.endMs) ?? null,
    next: all.find((i) => i.startMs > t) ?? null,
  }
}
