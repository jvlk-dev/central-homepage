import { useState } from 'react'
import { motion } from 'framer-motion'
import { Angry, Annoyed, CircleCheck, Laugh, ListTodo, Meh, Minus, Moon, RotateCw, Smile, Star, X } from 'lucide-react'
import Sheet from './Sheet'
import { rescheduleTimes, taskTimeLabel } from '../lib/timeline'
import { fmtDateCz, parseKey, toLocalInput } from '../lib/time'

const MOODS = [
  { value: 1, label: 'Drained', Icon: Angry },
  { value: 2, label: 'Low', Icon: Annoyed },
  { value: 3, label: 'Okay', Icon: Meh },
  { value: 4, label: 'Good', Icon: Smile },
  { value: 5, label: 'Great', Icon: Laugh },
]

export default function JournalSheet({
  open,
  onClose,
  entry,
  history,
  onSave,
  unfinishedTasks = [],
  onRescheduleTask,
  onDeleteTask,
  onLeaveTask,
  onSaveToRoadmap,
  date,
  isToday = true,
}) {
  // The form mounts fresh each time the sheet opens, so it re-seeds from the viewed day's entry.
  const baseDate = date ? parseKey(date) : new Date()
  const subtitle = isToday ? 'Close the loop on today.' : `Close the loop on ${fmtDateCz(baseDate)}.`
  return (
    <Sheet open={open} onClose={onClose} title="Evening Goodbye" subtitle={subtitle}>
      <JournalForm
        entry={entry}
        history={history}
        onSave={onSave}
        unfinishedTasks={unfinishedTasks}
        onRescheduleTask={onRescheduleTask}
        onDeleteTask={onDeleteTask}
        onLeaveTask={onLeaveTask}
        onSaveToRoadmap={onSaveToRoadmap}
        isToday={isToday}
        baseDate={baseDate}
      />
    </Sheet>
  )
}

const pill =
  'inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-zinc-50 disabled:cursor-not-allowed disabled:opacity-40'

function UnfinishedTasks({ tasks, onRescheduleTask, onDeleteTask, onLeaveTask, onSaveToRoadmap, baseDate }) {
  const [openPicker, setOpenPicker] = useState(null)
  const [customTime, setCustomTime] = useState('')
  const [busy, setBusy] = useState('')

  const togglePicker = (task) => {
    if (openPicker === task.uid) {
      setOpenPicker(null)
      return
    }
    const suggested = rescheduleTimes(task, 'tomorrow-0900', undefined, baseDate)
    setCustomTime(suggested && !suggested.allDay ? toLocalInput(new Date(suggested.start)) : '')
    setOpenPicker(task.uid)
  }

  const run = async (task, action) => {
    if (busy) return
    setBusy(task.uid)
    try {
      await action()
      setOpenPicker(null)
    } catch {
      /* the parent surfaces the error and keeps the card in place */
    } finally {
      setBusy('')
    }
  }

  const reschedule = (task, mode) => {
    const payload = rescheduleTimes(task, mode, mode === 'custom' ? customTime : undefined, baseDate)
    if (!payload) return
    run(task, () => onRescheduleTask?.(task, payload))
  }

  return (
    <div>
      <p className="eyebrow mb-2 flex items-center gap-2">
        <ListTodo size={13} /> UNFINISHED TASKS
      </p>
      {tasks.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-sage/20 bg-sage/[0.06] px-3.5 py-3 text-xs text-sage">
          <CircleCheck size={14} className="shrink-0" /> All clear! No pending tasks left.
        </p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((task) => {
            const uid = task.uid ?? task.id
            const isBusy = busy === uid
            return (
              <li key={uid} className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3 md:backdrop-blur-md">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-100">{task.title}</p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-zinc-500">{taskTimeLabel(task)}</p>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <button type="button" title="Reschedule (↻)" aria-label="Reschedule (↻)" disabled={isBusy} onClick={() => togglePicker(task)} className={pill}>
                    <RotateCw size={12} /> Reschedule
                  </button>
                  <button type="button" title="Delete (✕)" aria-label="Delete (✕)" disabled={isBusy} onClick={() => run(task, () => onDeleteTask?.(task))} className={`${pill} hover:!border-blush/30 hover:!bg-blush/15 hover:!text-blush`}>
                    <X size={12} /> Delete
                  </button>
                  <button type="button" title="Leave it (—)" aria-label="Leave it (—)" disabled={isBusy} onClick={() => onLeaveTask?.(task)} className={pill}>
                    <Minus size={12} /> Leave it
                  </button>
                  <button type="button" title="Save into Roadmap (★)" aria-label="Save into Roadmap (★)" disabled={isBusy} onClick={() => onSaveToRoadmap?.(task)} className={`${pill} hover:!border-gold/30 hover:!bg-gold/10 hover:!text-gold`}>
                    <Star size={12} /> Roadmap
                  </button>
                </div>

                {openPicker === uid && (
                  <div className="mt-2 space-y-2 rounded-xl border border-white/[0.07] bg-black/20 p-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" disabled={isBusy} onClick={() => reschedule(task, 'tomorrow-0900')} className={pill}>
                        Tomorrow 09:00
                      </button>
                      <button type="button" disabled={isBusy} onClick={() => reschedule(task, 'plus-one-day')} className={pill}>
                        +1 Day (same time)
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="datetime-local"
                        value={customTime}
                        onChange={(e) => setCustomTime(e.target.value)}
                        aria-label="Custom reschedule time"
                        className="field min-w-0 flex-1 !px-2 !py-1.5 text-xs [color-scheme:dark]"
                      />
                      <button type="button" disabled={isBusy || !customTime} onClick={() => reschedule(task, 'custom')} className={pill}>
                        Apply
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function JournalForm({ entry, history, onSave, unfinishedTasks, onRescheduleTask, onDeleteTask, onLeaveTask, onSaveToRoadmap, isToday, baseDate }) {
  const [mood, setMood] = useState(entry?.mood ?? 0)
  const [note, setNote] = useState(entry?.note ?? '')
  const [tomorrow, setTomorrow] = useState(entry?.tomorrow ?? '')

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (mood) onSave({ mood, note: note.trim(), tomorrow: tomorrow.trim() })
      }}
    >
      <div>
        <p className="eyebrow mb-3">How are you feeling?</p>
        <div className="grid grid-cols-5 gap-2">
          {MOODS.map(({ value, label, Icon }) => {
            const active = mood === value
            return (
              <motion.button key={value} type="button" whileTap={{ scale: 0.92 }} onClick={() => setMood(value)} aria-pressed={active} className={`flex flex-col items-center gap-1.5 rounded-2xl border py-3 text-[11px] transition-colors ${active ? 'border-accent/40 bg-accent/15 text-indigo-100' : 'border-white/[0.07] bg-white/[0.03] text-zinc-500 hover:bg-white/[0.06]'}`}>
                <Icon size={22} strokeWidth={1.5} />
                {label}
              </motion.button>
            )
          })}
        </div>
      </div>

      <label className="block">
        <span className="eyebrow mb-2 block">{isToday ? 'What was today about?' : 'What was that day about?'}</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={5} placeholder="Wins, frustrations, something you're grateful for…" className="field resize-none" />
      </label>

      <UnfinishedTasks
        tasks={unfinishedTasks}
        onRescheduleTask={onRescheduleTask}
        onDeleteTask={onDeleteTask}
        onLeaveTask={onLeaveTask}
        onSaveToRoadmap={onSaveToRoadmap}
        baseDate={baseDate}
      />

      <label className="block">
        <span className="eyebrow mb-2 block">{isToday ? 'One focus for tomorrow' : 'One focus for the next day'}</span>
        <input value={tomorrow} onChange={(e) => setTomorrow(e.target.value)} placeholder="e.g. Finish the server migration" className="field" />
      </label>

      <button type="submit" disabled={!mood} className="btn btn-primary w-full py-3 disabled:cursor-not-allowed disabled:opacity-40">
        <Moon size={15} />
        {entry ? 'Update reflection' : isToday ? 'Save & say goodnight' : 'Save reflection'}
      </button>

      {history.length > 0 && (
        <div>
          <p className="eyebrow mb-3">Previous nights</p>
          <ul className="space-y-2">
            {history.map(([day, e]) => (
              <li key={day} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                <p className="text-xs text-zinc-500">
                  {new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {MOODS.find((m) => m.value === e.mood)?.label}
                </p>
                {e.note && <p className="mt-1 line-clamp-2 text-sm text-zinc-300">{e.note}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  )
}
