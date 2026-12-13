import { useMemo, useState } from 'react'
import { CalendarClock, Check, Timer, Trash2 } from 'lucide-react'
import Sheet from './Sheet'
import { nextOccurrence } from '../lib/events'
import { addDays, fmtDayMonth, fmtTime, toLocalInput, uid } from '../lib/time'

/** `countdown` is a draft without an id when creating, or an existing countdown when editing. */
export default function CountdownEditor({ open, countdown, events, now, onClose, onSave, onDelete }) {
  const isNew = !countdown?.id
  return (
    <Sheet open={open} onClose={onClose} title={isNew ? 'New countdown' : 'Edit countdown'} subtitle="Bind it to a calendar event or pick any date.">
      {countdown && <CountdownForm countdown={countdown} isNew={isNew} events={events} now={now} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  )
}

export const blankCountdown = (now) => ({
  id: '',
  label: '',
  mode: 'event',
  eventId: '',
  target: toLocalInput(new Date(addDays(now, 1).setHours(9, 0, 0, 0))),
})

function CountdownForm({ countdown, isNew, events, now, onSave, onDelete }) {
  const [draft, setDraft] = useState(countdown)
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))

  // Upcoming occurrences, soonest first; the currently bound event is always listed so it can be kept.
  const options = useMemo(
    () =>
      events
        .map((e) => ({ event: e, at: nextOccurrence(e, now) }))
        .filter(({ event, at }) => at >= now || event.id === countdown.eventId)
        .sort((a, b) => a.at - b.at),
    [events, now, countdown.eventId],
  )

  const mode = draft.mode === 'event' && options.length === 0 ? 'custom' : draft.mode
  const eventId = options.some((o) => o.event.id === draft.eventId) ? draft.eventId : options[0]?.event.id ?? ''
  const chosen = options.find((o) => o.event.id === eventId)?.event
  const valid = mode === 'event' ? !!eventId : !!draft.label.trim() && !Number.isNaN(new Date(draft.target).getTime())

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        const base = { id: draft.id || uid(), label: draft.label.trim(), mode }
        onSave(mode === 'event' ? { ...base, eventId } : { ...base, target: draft.target })
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        {[
          { key: 'event', label: 'Calendar event', Icon: CalendarClock, off: options.length === 0 },
          { key: 'custom', label: 'Custom date', Icon: Timer },
        ].map(({ key, label, Icon, off }) => (
          <button key={key} type="button" disabled={off} onClick={() => set({ mode: key })} aria-pressed={mode === key} className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm transition-colors disabled:opacity-35 ${mode === key ? 'border-accent/40 bg-accent/15 text-indigo-100' : 'border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06]'}`}>
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {mode === 'event' ? (
        <label className="block">
          <span className="eyebrow mb-2 block">Event</span>
          <select value={eventId} onChange={(e) => set({ eventId: e.target.value })} className="field">
            {options.map(({ event, at }) => (
              <option key={event.id} value={event.id} className="bg-ink-800">
                {event.title} · {fmtDayMonth(at)}
                {event.allDay ? '' : ` ${fmtTime(event.start)}`}
              </option>
            ))}
          </select>
          <span className="mt-2 block text-xs text-zinc-600">The timer follows the event: edit its date in the calendar and the countdown moves with it.</span>
        </label>
      ) : (
        <label className="block">
          <span className="eyebrow mb-2 block">Target date and time</span>
          <input type="datetime-local" value={draft.target} onChange={(e) => set({ target: e.target.value })} className="field [color-scheme:dark]" />
        </label>
      )}

      <label className="block">
        <span className="eyebrow mb-2 block">Label {mode === 'event' && <span className="normal-case tracking-normal text-zinc-600">(optional)</span>}</span>
        <input value={draft.label} onChange={(e) => set({ label: e.target.value })} placeholder={mode === 'event' ? chosen?.title ?? 'Uses the event title' : 'e.g. Holiday in Italy'} className="field" />
      </label>

      <div className="flex gap-3">
        {!isNew && (
          <button type="button" onClick={() => onDelete(draft.id)} className="btn !border-blush/25 !bg-blush/10 text-blush hover:!bg-blush/20">
            <Trash2 size={15} />
            Delete
          </button>
        )}
        <button type="submit" disabled={!valid} className="btn btn-primary flex-1 py-3 disabled:cursor-not-allowed disabled:opacity-40">
          <Check size={15} />
          {isNew ? 'Add countdown' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
