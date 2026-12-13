import { eventsOn } from './events'
import { dateKey, fmtTime } from './time'

export const GREETING = { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' }

/** Rough speaking speed used for the mock progress bar and duration estimate. */
export const CHARS_PER_SECOND = 15

/**
 * Builds the vocalised morning-briefing script as labelled segments.
 * Which segments exist is controlled by the briefing preferences; news is further limited to items the user picked.
 */
export function buildBriefing({ period, now, prefs, events, todos, news, picks, weather, maintenance }) {
  const segments = []
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  segments.push({ id: 'intro', label: 'Greeting', text: `${GREETING[period]}. This is your briefing for ${date}.` })

  if (prefs.weather) {
    segments.push({
      id: 'weather',
      label: 'Weather',
      text: `In ${weather.city} it is ${weather.temp} degrees and ${weather.condition.toLowerCase()}, with a high of ${weather.high} and a low of ${weather.low}.`,
    })
  }

  if (prefs.agenda) {
    const today = eventsOn(events, dateKey(now))
    const open = todos.filter((t) => !t.done)
    const parts = []
    if (today.length) {
      const list = today.map((e) => (e.allDay ? `${e.title}, all day` : `${e.title} at ${fmtTime(e.start)}`)).join('; ')
      parts.push(`You have ${today.length} ${today.length === 1 ? 'event' : 'events'} today: ${list}.`)
    } else {
      parts.push('Your calendar is clear today.')
    }
    if (open.length) {
      const first = open[0]
      parts.push(`You have ${open.length} open ${open.length === 1 ? 'to-do' : 'to-dos'}, starting with ${first.tag ? `${first.tag}: ` : ''}${first.title}.`)
    }
    segments.push({ id: 'agenda', label: 'Agenda', text: parts.join(' ') })
  }

  if (prefs.maintenance && maintenance) {
    segments.push({ id: 'maintenance', label: 'Server notice', text: `Server notice: ${maintenance.title}.` })
  }

  if (prefs.news) {
    const items = news.filter((n) => picks[n.id])
    if (items.length) {
      segments.push({ id: 'news', label: 'Tech news', text: `In tech news: ${items.map((n) => `${n.title}. ${n.summary}`).join(' ')}` })
    }
  }

  return segments
}

/** Joins segments into one utterance and records each segment's character range (for karaoke-style highlighting). */
export function joinSegments(segments) {
  let offset = 0
  const ranges = segments.map((s) => {
    const range = [offset, offset + s.text.length]
    offset += s.text.length + 1
    return range
  })
  const text = segments.map((s) => s.text).join(' ')
  return { text, ranges, estimatedMs: (text.length / CHARS_PER_SECOND) * 1000 }
}
