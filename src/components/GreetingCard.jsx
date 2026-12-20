import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { BookHeart, Moon, PenLine, Sun } from 'lucide-react'
import Card from './Card'
import BriefingPlayer from './BriefingPlayer'
import Highlights from './Highlights'
import NextUp from './NextUp'
import SolarWeather from './SolarWeather'
import { GREETING, buildBriefing } from '../lib/briefing'
import { resolveSchedule } from '../lib/nextUp'
import { solarState } from '../lib/solar'
import { dateAtClock, dateKey, dayRelation } from '../lib/time'

const SUBTITLE = {
  morning: 'Here is what is lined up for today.',
  afternoon: 'Keep the momentum going.',
  evening: 'Time to wind down and reflect.',
}
const MOODS = { 1: 'Drained', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' }

/** Full-width hero: greeting, daylight + weather, audio briefing, next-up banner and day highlights for the viewed day. */
export default function GreetingCard({ now, viewedDate, today, period, blocks, events, calendars, todos, briefingItems, location, weather, briefingPrefs, journalEntry, onOpenJournal, onToggleTodo, onAddTodo, onClearDone, notify, tone }) {
  const todayKey = today || dateKey(now)
  const viewKey = viewedDate || todayKey
  const relation = dayRelation(viewKey, todayKey)
  const isToday = relation.direction === 0
  const isPast = relation.direction < 0
  const refDate = isToday ? now : dateAtClock(viewKey, now)
  const isDay = solarState(refDate, location).isDay
  const Orb = isDay ? Sun : Moon

  // Keyed on the viewed date (not `now`) so the script is not rebuilt every second.
  const segments = useMemo(
    () => buildBriefing({ period, now: refDate, viewedDate: viewKey, isToday, prefs: briefingPrefs, events, todos, items: briefingItems, weather: weather.weather, location }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [period, viewKey, isToday, briefingPrefs, events, todos, briefingItems, weather.weather, location],
  )

  const schedule = resolveSchedule(refDate, blocks, events, calendars)
  const done = blocks.filter((b) => b.done).length
  const showCloseLoop = isToday ? period === 'evening' : isPast
  const subtitle = isToday ? SUBTITLE[period] : isPast ? 'Looking back at this day.' : 'Looking ahead to this day.'

  return (
    <Card className={`relative overflow-hidden p-5 md:p-8 ${tone?.card ?? ''}`} hover={false}>
      <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-accent/10 blur-3xl" />

      <div className="relative grid gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
          <motion.div key={period} initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
            <div className="flex items-center gap-3.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/[0.05] text-accent">
                <Orb size={22} strokeWidth={1.5} className={isDay ? 'text-gold' : 'text-accent'} />
              </span>
              <div>
                <h1 className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent md:text-5xl">{GREETING[period]}</h1>
                <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
              </div>
            </div>
          </motion.div>

          <SolarWeather now={refDate} location={location} weather={weather} isToday={isToday} />
          <BriefingPlayer key={viewKey} segments={segments} notify={notify} />

          {showCloseLoop && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
              {journalEntry ? (
                <>
                  <p className="eyebrow flex items-center gap-2">
                    <BookHeart size={13} /> {isToday ? 'Tonight’s reflection' : 'Reflection'} · {MOODS[journalEntry.mood]}
                  </p>
                  <button onClick={onOpenJournal} className="text-xs text-accent hover:underline">
                    Edit
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm text-zinc-400">Close the loop on the day.</p>
                  <motion.button whileTap={{ scale: 0.96 }} onClick={onOpenJournal} className="btn btn-primary">
                    <PenLine size={15} />
                    {isToday ? 'Evening Goodbye' : 'Close the loop'}
                  </motion.button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
          <NextUp now={refDate} schedule={schedule} done={done} total={blocks.length} isToday={isToday} />
          <Highlights date={viewKey} isToday={isToday} events={events} calendars={calendars} notices={briefingItems.filter((i) => i.kind === 'server')} todos={todos} onToggleTodo={onToggleTodo} onAddTodo={onAddTodo} onClearDone={onClearDone} />
        </div>
      </div>
    </Card>
  )
}
