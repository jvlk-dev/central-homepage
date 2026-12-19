import { useCallback, useEffect, useMemo, useState } from 'react'
import Background from './components/Background'
import BlockEditor from './components/BlockEditor'
import CalendarPanel from './components/CalendarPanel'
import CountdownEditor, { blankCountdown } from './components/CountdownEditor'
import Countdowns from './components/Countdowns'
import DayBanner from './components/DayBanner'
import DayNavigator from './components/DayNavigator'
import EventEditor from './components/EventEditor'
import GreetingCard from './components/GreetingCard'
import JournalSheet from './components/JournalSheet'
import NewsCard from './components/NewsCard'
import QuickLaunchBar from './components/QuickLaunchBar'
import Schedule from './components/Schedule'
import ServerPulse from './components/ServerPulse'
import TimelineSheet from './components/TimelineSheet'
import SettingsSheet from './components/SettingsSheet'
import Toasts from './components/Toasts'
import TopBar from './components/TopBar'
import { useBriefing } from './hooks/useBriefing'
import { useCentralData } from './hooks/useCentralData'
import { useLocalStorage } from './hooks/useLocalStorage'
import { useNow } from './hooks/useNow'
import { useRemoteCalendar } from './hooks/useRemoteCalendar'
import { useWeather } from './hooks/useWeather'
import { useWeatherHistory } from './hooks/useWeatherHistory'
import { remove, upsert } from './lib/collections'
import { ApiError, calendarApi, timelineApi } from './lib/api'
import { isRemoteCalendar, toCreatePayload } from './lib/remoteEvents'
import { hydrateSettings } from './lib/settings'
import { isUnfinishedTask, normalizeCalendarId } from './lib/timeline'
import { DAY_END, DAY_START, EVENT_SLOT, addDays, dateKey, dayRelation, defaultEventTimes, parseKey, periodOf, toHttpUrl, uid } from './lib/time'

const objectOrEmpty = (stored) => (stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {})
const errorText = (e) => (e instanceof ApiError ? e.message : 'Could not reach the server.')

export default function App() {
  const now = useNow(1000)
  const today = dateKey(now)
  // null means "follow today" (rolls over at midnight); an explicit YYYY-MM-DD pins the viewed day.
  const [viewedDate, setViewedDate] = useState(null)
  const activeDate = viewedDate ?? today
  const relation = dayRelation(activeDate, today)
  const isToday = relation.direction === 0

  const data = useCentralData(activeDate)
  const [settings, setSettings] = data.settings
  const [blocks, setBlocks] = data.blocks
  const [journal, setJournal] = data.journal
  const [apps, setApps] = data.apps
  const [ownCalendars, setCalendars] = data.calendars // the user's own calendars and events (editable)
  const [ownEvents, setEvents] = data.events
  const [countdowns, setCountdowns] = data.countdowns
  const [todos, setTodos] = data.todos
  const [triageDismissed, setTriageDismissed] = useLocalStorage('central.triage.dismissed', null, objectOrEmpty)

  // Everything the UI shows is own + synced from Nextcloud (read-only, fetched by the server).
  const remote = useRemoteCalendar(activeDate)
  const events = useMemo(() => [...ownEvents, ...remote.events], [ownEvents, remote.events])
  const calendars = useMemo(() => [...ownCalendars, ...remote.calendars], [ownCalendars, remote.calendars])

  const selectedTimelineCalendar = normalizeCalendarId(settings.timelineCalendarId ?? '')
  const timelineEvents = useMemo(
    () =>
      selectedTimelineCalendar
        ? remote.events.filter((e) => normalizeCalendarId(e.remoteCalendarId ?? e.calendarId) === selectedTimelineCalendar)
        : [],
    [remote.events, selectedTimelineCalendar],
  )
  const briefing = useBriefing(activeDate, isToday)
  const liveWeather = useWeather(settings.location)
  const weatherHistory = useWeatherHistory(activeDate, settings.location, !isToday && relation.direction < 0)
  const dayWeather = useMemo(() => {
    if (isToday) return liveWeather
    if (relation.direction > 0) return { weather: null, status: 'future' }
    if (weatherHistory.status === 'ready' && weatherHistory.record) return { weather: weatherHistory.record, status: 'ready' }
    if (weatherHistory.status === 'loading') return { weather: null, status: 'loading' }
    return { weather: null, status: 'missing' }
  }, [isToday, relation.direction, liveWeather, weatherHistory])
  const newsItems = useMemo(() => briefing.items.filter((i) => i.kind === 'news'), [briefing.items])
  const serverNotices = useMemo(() => briefing.items.filter((i) => i.kind === 'server'), [briefing.items])

  const [blockEditor, setBlockEditor] = useState({ open: false, block: null })
  const [eventEditor, setEventEditor] = useState({ open: false, event: null })
  const [countdownEditor, setCountdownEditor] = useState({ open: false, countdown: null })
  const [journalOpen, setJournalOpen] = useState(false)
  const [timelineOpen, setTimelineOpen] = useState(false)
  const [settingsState, setSettingsState] = useState({ open: false, section: '' })
  const [toasts, setToasts] = useState([])
  const [installEvent, setInstallEvent] = useState(null)

  const period = settings.timeOverride === 'auto' ? periodOf(now) : settings.timeOverride

  /* ---------- day navigation ---------- */
  const goToDate = useCallback(
    (key) => {
      setViewedDate(!key || key === today ? null : key)
    },
    [today],
  )
  const navigateDay = useCallback(
    (delta) => {
      const next = dateKey(addDays(parseKey(activeDate), delta))
      setViewedDate(next === today ? null : next)
    },
    [activeDate, today],
  )
  const goToToday = useCallback(() => setViewedDate(null), [])

  // Close day-bound editors when the viewed day changes externally so a draft cannot be saved into another day.
  useEffect(() => {
    setBlockEditor((e) => (e.open ? { ...e, open: false } : e))
    setEventEditor((e) => (e.open ? { ...e, open: false } : e))
    setCountdownEditor((e) => (e.open ? { ...e, open: false } : e))
    setJournalOpen(false)
  }, [activeDate])

  // Existing undated to-dos belong to the day they were created on (migrated once to today).
  useEffect(() => {
    if (todos.some((t) => !t.date)) {
      setTodos((list) => list.map((t) => (t.date ? t : { ...t, date: today })))
    }
  }, [todos, today, setTodos])

  /* ---------- helpers ---------- */
  const notify = useCallback(({ title, body }) => {
    const id = uid()
    setToasts((t) => [...t.slice(-2), { id, title, body }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600)
  }, [])

  // Shallow-merges nested groups (background, widgets, briefing) so callers can patch a single key.
  const updateSettings = useCallback(
    (patch) =>
      setSettings((s) => {
        const next = { ...s }
        for (const [k, v] of Object.entries(patch)) next[k] = v && typeof v === 'object' ? { ...s[k], ...v } : v
        return next
      }),
    [setSettings],
  )

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setInstallEvent(e)
    }
    const onInstalled = () => setInstallEvent(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = async () => {
    installEvent.prompt()
    await installEvent.userChoice
    setInstallEvent(null)
  }

  /* ---------- launching / AI ---------- */
  const openApp = (app) => {
    const url = toHttpUrl(app.url)
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
      notify({ title: `Opening ${app.title}`, body: url })
    } else {
      notify({ title: `Launching ${app.title}`, body: 'Simulated. Add its URL in Customize to open it for real.' })
    }
  }

  const askAI = (item) => {
    const base = toHttpUrl(settings.askAiUrl)
    notify({ title: 'Opening Open WebUI', body: item.prompt })
    if (base) window.open(`${base.replace(/\/$/, '')}/?q=${encodeURIComponent(item.prompt)}`, '_blank', 'noopener,noreferrer')
  }

  /* ---------- schedule (timeline blocks) ---------- */
  const closeTimeline = useCallback(() => setTimelineOpen(false), [])
  const toggleBlock = (id) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, done: !b.done } : b)))
  const openNewBlock = (start) => setBlockEditor({ open: true, block: { id: '', title: '', start, dur: 30, type: 'work', done: false } })
  const closeBlockEditor = useCallback(() => setBlockEditor((e) => ({ ...e, open: false })), [])

  const saveBlock = (block) => {
    if (block.id) {
      setBlocks((bs) => bs.map((b) => (b.id === block.id ? block : b)))
    } else {
      setBlocks((bs) => [...bs, { ...block, id: uid() }])
      notify({ title: 'Task added', body: block.title })
    }
    closeBlockEditor()
  }

  const deleteBlock = (id) => {
    setBlocks((bs) => remove(bs, id))
    closeBlockEditor()
    notify({ title: 'Block removed' })
  }

  /* ---------- calendar events ---------- */
  // New events go to a synced Nextcloud calendar (or to a calendar the user created by hand). Nothing is created implicitly.
  const writableCalendars = useMemo(() => [...remote.calendars, ...ownCalendars], [remote.calendars, ownCalendars])
  const openNewEvent = (date) => {
    if (writableCalendars.length === 0) {
      notify({ title: 'No calendar to add to', body: 'Connect Nextcloud in Customize to add events.' })
      openSettings('settings-calendar-integration')
      return
    }
    const { start, end } = defaultEventTimes(now)
    setEventEditor({ open: true, event: { id: '', title: '', calendarId: writableCalendars[0].id, date: date || activeDate, allDay: false, start, end, note: '', yearly: false } })
  }
  const closeEventEditor = useCallback(() => setEventEditor((e) => ({ ...e, open: false })), [])

  // Rejects when Nextcloud refuses; the editor stays open and shows the message.
  const saveEvent = async (event) => {
    if (isRemoteCalendar(event.calendarId)) {
      await calendarApi.create(toCreatePayload(event))
      await remote.reload() // show the real synced state right away
    } else {
      setEvents((list) => upsert(list, event))
    }
    closeEventEditor()
    notify({ title: eventEditor.event?.id ? 'Event updated' : 'Event added', body: event.title })
  }

  const deleteEvent = async (id) => {
    const target = events.find((e) => e.id === id)
    if (target?.readOnly) {
      await calendarApi.remove(target.remoteId)
      await remote.reload()
    } else {
      setEvents((list) => remove(list, id))
    }
    closeEventEditor()
    notify({ title: 'Event removed' })
  }

  /* ---------- timeline (bound Nextcloud calendar + completion overlay) ---------- */
  const openNewTimelineEvent = (startMin, date) => {
    const target = remote.calendars.find((c) => c.serverId === selectedTimelineCalendar)
    if (!target) {
      notify({ title: 'Daily Timeline Calendar not found', body: 'Pick a synced Nextcloud calendar in Customize.' })
      openSettings('settings-timeline')
      return
    }
    const fallback = defaultEventTimes(now)
    const rawStart = Number.isFinite(startMin) ? startMin : fallback.start
    const start = Math.min(Math.max(DAY_START, rawStart), DAY_END - EVENT_SLOT)
    const end = Math.min(DAY_END, start + EVENT_SLOT)
    const targetDate = typeof date === 'string' && date ? date : activeDate
    setEventEditor({ open: true, event: { id: '', title: '', calendarId: target.id, date: targetDate, allDay: false, start, end, note: '', yearly: false } })
  }

  const toggleTimelineEvent = async (event) => {
    if (!event?.uid) return
    try {
      await timelineApi.toggle(event.uid, event.remoteCalendarId)
      await remote.reload()
    } catch (e) {
      notify({ title: 'Could not update task', body: errorText(e) })
    }
  }

  const dismissTaskForTonight = (uid, reason) => {
    setTriageDismissed((prev) => ({
      ...(prev && typeof prev === 'object' ? prev : {}),
      [activeDate]: { ...(prev?.[activeDate] ?? {}), [uid]: reason },
    }))
  }

  const rescheduleTask = async (task, payload) => {
    try {
      await timelineApi.reschedule(task.uid, { calendarId: task.remoteCalendarId, ...payload })
      dismissTaskForTonight(task.uid, 'rescheduled')
      await remote.reload()
      notify({ title: 'Task rescheduled', body: task.title })
    } catch (e) {
      notify({ title: 'Could not reschedule task', body: errorText(e) })
      throw e
    }
  }

  const deleteTask = async (task) => {
    try {
      await timelineApi.remove(task.uid)
      await remote.reload()
      notify({ title: 'Task deleted', body: task.title })
    } catch (e) {
      notify({ title: 'Could not delete task', body: errorText(e) })
      throw e
    }
  }

  const dismissedTonight = triageDismissed?.[activeDate]
  const unfinishedTasks = useMemo(() => {
    if (!selectedTimelineCalendar) return []
    const seen = new Set()
    return remote.events
      .filter((e) => e.date === activeDate && isUnfinishedTask(e, selectedTimelineCalendar, now) && !dismissedTonight?.[e.uid])
      .filter((e) => {
        if (!e.uid || seen.has(e.uid)) return false
        seen.add(e.uid)
        return true
      })
      .sort((a, b) => (a.start ?? 0) - (b.start ?? 0))
  }, [remote.events, activeDate, selectedTimelineCalendar, now, dismissedTonight])

  const deleteCalendar = (id) => {
    setCalendars((list) => remove(list, id))
    setEvents((list) => list.filter((e) => e.calendarId !== id))
  }
  const eventCount = (calendarId) => ownEvents.filter((e) => e.calendarId === calendarId).length

  /* ---------- countdowns ---------- */
  const closeCountdownEditor = useCallback(() => setCountdownEditor((e) => ({ ...e, open: false })), [])
  const saveCountdown = (countdown) => {
    setCountdowns((list) => upsert(list, countdown))
    closeCountdownEditor()
  }
  const deleteCountdown = (id) => {
    setCountdowns((list) => remove(list, id))
    closeCountdownEditor()
    notify({ title: 'Countdown removed' })
  }

  /* ---------- to-dos ---------- */
  const todosForDay = useMemo(() => todos.filter((t) => (t.date ?? today) === activeDate), [todos, today, activeDate])
  const toggleTodo = (id) => setTodos((list) => list.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
  const addTodo = ({ title, tag }) => setTodos((list) => [{ id: uid(), title, tag, done: false, date: activeDate }, ...list])
  const clearDoneTodos = () => setTodos((list) => list.filter((t) => !(t.done && (t.date ?? today) === activeDate)))

  /* ---------- journal ---------- */
  const activeEntry = journal[activeDate]
  const history = useMemo(() => Object.entries(journal).filter(([day]) => day !== activeDate).sort(([a], [b]) => b.localeCompare(a)).slice(0, 3), [journal, activeDate])
  const closeJournal = useCallback(() => setJournalOpen(false), [])
  const saveEntry = (entry) => {
    setJournal((j) => ({ ...j, [activeDate]: { ...entry, savedAt: new Date().toISOString() } }))
    setJournalOpen(false)
    notify({ title: 'Goodnight', body: 'Your reflection was saved.' })
  }

  /* ---------- settings ---------- */
  const openSettings = (section = '') => setSettingsState({ open: true, section })
  const closeSettings = useCallback(() => setSettingsState((s) => ({ ...s, open: false })), [])

  const resetAll = () => {
    setSettings(hydrateSettings())
    setBlocks([])
    setJournal({})
    setApps([])
    setCalendars([])
    setEvents([])
    setCountdowns([])
    setTodos([])
    setViewedDate(null)
    closeSettings()
    notify({ title: 'Everything reset' })
  }

  const { widgets } = settings
  const feedRow = widgets.news || widgets.serverPulse

  return (
    <div className="min-h-dvh">
      <Background {...settings.background} />

      <main className="mx-auto max-w-[1500px] px-4 pb-24 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-8">
        <TopBar
          now={now}
          canInstall={!!installEvent}
          onInstall={install}
          onOpenSettings={() => openSettings()}
          viewedDate={activeDate}
          today={today}
          isToday={isToday}
          onPickDay={goToDate}
          onToday={goToToday}
        />

        <DayBanner viewedDate={activeDate} today={today} onToday={goToToday} />

        <div className="space-y-4 md:space-y-5">
          <QuickLaunchBar apps={apps} onOpen={openApp} onManage={() => openSettings('settings-apps')} />

          <GreetingCard
            now={now}
            viewedDate={activeDate}
            today={today}
            period={period}
            blocks={blocks}
            events={events}
            calendars={calendars}
            todos={todosForDay}
            briefingItems={briefing.items}
            location={settings.location}
            weather={dayWeather}
            briefingPrefs={settings.briefing}
            journalEntry={activeEntry}
            onOpenJournal={() => setJournalOpen(true)}
            onToggleTodo={toggleTodo}
            onAddTodo={addTodo}
            onClearDone={clearDoneTodos}
            notify={notify}
          />

          <div className="grid gap-4 md:gap-5 lg:grid-cols-12">
            <div className={widgets.calendar ? 'min-w-0 overflow-hidden lg:col-span-5' : 'min-w-0 overflow-hidden lg:col-span-12'}>
              <Schedule
                now={now}
                today={today}
                date={activeDate}
                blocks={blocks}
                events={timelineEvents}
                timelineCalendar={selectedTimelineCalendar}
                onToggle={toggleBlock}
                onAdd={selectedTimelineCalendar ? openNewTimelineEvent : openNewBlock}
                onEdit={(block) => setBlockEditor({ open: true, block })}
                onToggleEvent={toggleTimelineEvent}
                onEditEvent={(event) => setEventEditor({ open: true, event })}
                onNavigate={goToDate}
                onOpenTimeline={() => setTimelineOpen(true)}
                delay={0.12}
              />
            </div>
            {widgets.calendar && (
              <div className="min-w-0 overflow-hidden lg:col-span-7">
                <CalendarPanel
                  now={now}
                  today={today}
                  viewedDate={activeDate}
                  events={events}
                  calendars={calendars}
                  syncError={remote.error}
                  onAdd={openNewEvent}
                  onEdit={(event) => setEventEditor({ open: true, event })}
                  onChangeDate={goToDate}
                  onToday={goToToday}
                  delay={0.16}
                />
              </div>
            )}
          </div>

          {widgets.countdowns && isToday && <Countdowns now={now} countdowns={countdowns} events={events} onAdd={() => setCountdownEditor({ open: true, countdown: blankCountdown(now) })} onEdit={(countdown) => setCountdownEditor({ open: true, countdown })} delay={0.2} />}

          {feedRow && (
            <div className="grid gap-4 md:gap-5 lg:grid-cols-12">
              {widgets.news && (
                <div className={widgets.serverPulse ? 'lg:col-span-8' : 'lg:col-span-12'}>
                  <NewsCard items={newsItems} onAskAI={askAI} onToggleTts={briefing.setIncluded} onDismiss={briefing.dismiss} onClear={() => briefing.clear('news')} onSetup={() => openSettings('settings-briefing-feed')} briefingNewsOn={settings.briefing.news} readOnly={!isToday} delay={0.24} />
                </div>
              )}
              {widgets.serverPulse && (
                <div className={`lg:self-start ${widgets.news ? 'lg:col-span-4' : 'lg:col-span-12'}`}>
                  <ServerPulse notices={serverNotices} onDismiss={briefing.dismiss} onClear={() => briefing.clear('server')} readOnly={!isToday} delay={0.28} />
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <DayNavigator viewedDate={activeDate} onNavigate={navigateDay} />
      {!isToday && (
        <div
          aria-hidden
          className={`pointer-events-none fixed inset-0 z-40 border-2 ${relation.direction < 0 ? 'border-amber-400/25' : 'border-accent/30'}`}
        />
      )}

      <Toasts toasts={toasts} />

      <TimelineSheet
        open={timelineOpen}
        onClose={closeTimeline}
        now={now}
        today={today}
        date={activeDate}
        blocks={blocks}
        events={timelineEvents}
        timelineCalendar={selectedTimelineCalendar}
        onToggle={toggleBlock}
        onAdd={selectedTimelineCalendar ? openNewTimelineEvent : openNewBlock}
        onEdit={(block) => setBlockEditor({ open: true, block })}
        onToggleEvent={toggleTimelineEvent}
        onEditEvent={(event) => setEventEditor({ open: true, event })}
        onNavigate={goToDate}
      />
      <BlockEditor open={blockEditor.open} block={blockEditor.block} onClose={closeBlockEditor} onSave={saveBlock} onDelete={deleteBlock} />
      <EventEditor open={eventEditor.open} event={eventEditor.event} calendars={writableCalendars} onClose={closeEventEditor} onSave={saveEvent} onDelete={deleteEvent} />
      <CountdownEditor open={countdownEditor.open} countdown={countdownEditor.countdown} events={events} now={now} onClose={closeCountdownEditor} onSave={saveCountdown} onDelete={deleteCountdown} />
      <JournalSheet
        open={journalOpen}
        onClose={closeJournal}
        entry={activeEntry}
        history={history}
        date={activeDate}
        isToday={isToday}
        onSave={saveEntry}
        unfinishedTasks={unfinishedTasks}
        onRescheduleTask={rescheduleTask}
        onDeleteTask={deleteTask}
        onLeaveTask={(task) => dismissTaskForTonight(task.uid, 'left')}
        onSaveToRoadmap={(task) => {
          dismissTaskForTonight(task.uid, 'roadmap')
          notify({ title: 'Roadmap integration coming in next phase', body: task.title })
        }}
      />
      <SettingsSheet
        open={settingsState.open}
        section={settingsState.section}
        onClose={closeSettings}
        settings={settings}
        update={updateSettings}
        apps={apps}
        setApps={setApps}
        calendars={ownCalendars}
        setCalendars={setCalendars}
        remoteCalendars={remote.calendars}
        eventCount={eventCount}
        onDeleteCalendar={deleteCalendar}
        onCalendarSynced={remote.reload}
        onReset={resetAll}
      />
    </div>
  )
}
