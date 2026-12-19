import { eventsOn } from './events'
import { describeWeather } from './weather'
import { dateKey, fmtTime, parseKey } from './time'

const sentence = (s) => (/[.!?…]$/.test(s) ? s : `${s}.`)
const spoken = (item) => [item.title, item.summary].filter(Boolean).map(sentence).join(' ')

export const GREETING = { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' }

/** Rough speaking speed used for the progress bar and duration estimate. */
export const CHARS_PER_SECOND = 15

/**
 * Builds the vocalised morning-briefing script as labelled segments for the viewed day.
 * Which segments exist is controlled by the briefing preferences; server notices and news are further limited to the
 * briefing items marked "include in TTS". `weather` is the live reading (or null while it is unavailable); the live
 * weather segment is only included for the present day.
 */
export function buildBriefing({ period, now, viewedDate, isToday = true, prefs, events, todos, items, weather, location }) {
  const segments = []
  const dayKey = viewedDate ?? dateKey(now)
  const date = parseKey(dayKey).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  segments.push({ id: 'intro', label: 'Greeting', text: `${GREETING[period]}. This is your briefing for ${date}.` })

  if (prefs.weather && weather && isToday) {
    segments.push({
      id: 'weather',
      label: 'Weather',
      text: `In ${location.name} it is ${weather.temp} degrees and ${describeWeather(weather.code, weather.isDay).label.toLowerCase()}, with a high of ${weather.high} and a low of ${weather.low}.`,
    })
  }

  if (prefs.agenda) {
    const dayEvents = eventsOn(events, dayKey)
    const open = todos.filter((t) => !t.done)
    const dayWord = isToday ? 'today' : 'on this day'
    const parts = []
    if (dayEvents.length) {
      const list = dayEvents.map((e) => (e.allDay ? `${e.title}, all day` : `${e.title} at ${fmtTime(e.start)}`)).join('; ')
      parts.push(`You have ${dayEvents.length} ${dayEvents.length === 1 ? 'event' : 'events'} ${dayWord}: ${list}.`)
    } else {
      parts.push(`Your calendar is clear ${dayWord}.`)
    }
    if (open.length) {
      const first = open[0]
      parts.push(`You have ${open.length} open ${open.length === 1 ? 'to-do' : 'to-dos'}, starting with ${first.tag ? `${first.tag}: ` : ''}${first.title}.`)
    }
    segments.push({ id: 'agenda', label: 'Agenda', text: parts.join(' ') })
  }

  const read = (kind) => items.filter((i) => i.kind === kind && i.include_in_tts)

  if (prefs.maintenance) {
    const notices = read('server')
    if (notices.length) segments.push({ id: 'maintenance', label: 'Server notices', text: `Server notices: ${notices.map(spoken).join(' ')}` })
  }

  if (prefs.news) {
    const news = read('news')
    if (news.length) segments.push({ id: 'news', label: 'Tech news', text: `In tech news: ${news.map(spoken).join(' ')}` })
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
