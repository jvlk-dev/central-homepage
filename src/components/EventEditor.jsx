import { useState } from 'react'
import { Check, Cloud, Repeat, Trash2, TriangleAlert } from 'lucide-react'
import Sheet from './Sheet'
import Toggle from './Toggle'
import { ApiError } from '../lib/api'
import { timeLabel } from '../lib/events'
import { fmtDateCz, fmtTime, parseKey, uid } from '../lib/time'

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

const errorText = (e) => (e instanceof ApiError ? e.message : 'Could not reach the server.')

/**
 * `event` is a draft without an id when creating, an own event when editing, or a Nextcloud event (`readOnly`) that can be viewed
 * and, unless it repeats, deleted. New events are written to the calendar picked in the dropdown.
 */
export default function EventEditor({ open, event, calendars, onClose, onSave, onDelete }) {
  const isNew = !event?.id
  const title = isNew ? 'New event' : event?.readOnly ? 'Nextcloud event' : 'Edit event'
  const subtitle = isNew ? 'It is saved to the calendar you pick.' : event?.readOnly ? 'Synced from Nextcloud.' : 'Adjust or remove this event.'
  return (
    <Sheet open={open} onClose={onClose} title={title} subtitle={subtitle}>
      {event && (event.readOnly ? <EventDetails event={event} calendars={calendars} onDelete={onDelete} /> : <EventForm event={event} isNew={isNew} calendars={calendars} onSave={onSave} onDelete={onDelete} />)}
    </Sheet>
  )
}

/** Runs an async action, tracking `busy` and the server's error message. */
function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (action) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
    // on success the editor closes (and unmounts), so there is nothing to reset
  }
  return { busy, error, run }
}

function ErrorNote({ message }) {
  if (!message) return null
  return (
    <p role="alert" className="flex items-start gap-1.5 text-xs text-blush">
      <TriangleAlert size={13} className="mt-px shrink-0" />
      <span>{message}</span>
    </p>
  )
}

/** Read-only view of a synced event, with Delete unless it is part of a repeating series. */
function EventDetails({ event, calendars, onDelete }) {
  const { busy, error, run } = useAction()
  const calendar = calendars.find((c) => c.id === event.calendarId)
  const color = calendar?.color ?? '#9aa8f5'
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} />
          <div className="min-w-0">
            <p className="text-base font-medium text-zinc-100">{event.title}</p>
            <p className="mt-0.5 text-sm tabular-nums text-zinc-400">
              {fmtDateCz(parseKey(event.date))} · {timeLabel(event)}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
              <Cloud size={12} /> {calendar?.label ?? 'Nextcloud'}
            </p>
          </div>
        </div>
        {event.note && <p className="mt-3 whitespace-pre-line text-sm text-zinc-400">{event.note}</p>}
      </div>

      {event.recurring ? (
        <p className="flex items-start gap-2 text-xs text-zinc-500">
          <Repeat size={13} className="mt-px shrink-0" />
          This event repeats. Edit or delete the series in Nextcloud, so nothing is removed by accident.
        </p>
      ) : (
        <>
          <ErrorNote message={error} />
          <button type="button" disabled={busy} onClick={() => window.confirm(`Delete “${event.title}” from Nextcloud?`) && run(() => onDelete(event.id))} className="btn !border-blush/25 !bg-blush/10 text-blush hover:!bg-blush/20 disabled:opacity-50">
            <Trash2 size={15} />
            {busy ? 'Deleting…' : 'Delete from Nextcloud'}
          </button>
        </>
      )}
    </div>
  )
}

function CalendarSelect({ calendars, value, onChange }) {
  const remote = calendars.filter((c) => c.remote)
  const own = calendars.filter((c) => !c.remote)
  const option = (c) => (
    <option key={c.id} value={c.id} className="bg-ink-800">
      {c.label}
    </option>
  )
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Calendar" className="field">
      {remote.length > 0 && own.length > 0 ? (
        <>
          <optgroup label="Nextcloud" className="bg-ink-800">
            {remote.map(option)}
          </optgroup>
          <optgroup label="On this device" className="bg-ink-800">
            {own.map(option)}
          </optgroup>
        </>
      ) : (
        calendars.map(option)
      )}
    </select>
  )
}

function EventForm({ event, isNew, calendars, onSave, onDelete }) {
  const [draft, setDraft] = useState(event)
  const { busy, error, run } = useAction()
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const calendar = calendars.find((c) => c.id === draft.calendarId)
  const toNextcloud = !!calendar?.remote
  const timeOk = draft.allDay || draft.end > draft.start
  const valid = draft.title.trim() && draft.date && calendar && timeOk

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid && !busy) run(() => onSave({ ...draft, id: draft.id || uid(), title: draft.title.trim(), note: (draft.note ?? '').trim(), yearly: toNextcloud ? false : draft.yearly }))
      }}
    >
      <label className="block">
        <span className="eyebrow mb-2 block">Title</span>
        <input autoFocus value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="What is happening?" className="field" />
      </label>

      <label className="block">
        <span className="eyebrow mb-2 block">Calendar</span>
        <CalendarSelect calendars={calendars} value={draft.calendarId} onChange={(calendarId) => set({ calendarId })} />
        {toNextcloud && (
          <span className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-600">
            <Cloud size={12} /> Saved straight to Nextcloud.
          </span>
        )}
      </label>

      <label className="block">
        <span className="eyebrow mb-2 block">Date</span>
        <input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} className="field [color-scheme:dark]" />
      </label>

      <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
        <span className="text-sm text-zinc-300">All day</span>
        <Toggle checked={!!draft.allDay} onChange={(allDay) => set({ allDay })} label="All day" />
      </div>

      {!draft.allDay && (
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="eyebrow mb-2 block">Start</span>
            <input type="time" value={fmtTime(draft.start)} onChange={(e) => e.target.value && set({ start: toMin(e.target.value) })} className="field [color-scheme:dark]" />
          </label>
          <label className="block">
            <span className="eyebrow mb-2 block">End</span>
            <input type="time" value={fmtTime(draft.end)} onChange={(e) => e.target.value && set({ end: toMin(e.target.value) })} className="field [color-scheme:dark]" />
          </label>
          {!timeOk && <p className="col-span-2 -mt-1 text-xs text-blush">The end time must be after the start time.</p>}
        </div>
      )}

      {!toNextcloud && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
          <span className="flex items-center gap-2 text-sm text-zinc-300">
            <Repeat size={14} className="text-zinc-500" /> Repeats every year
          </span>
          <Toggle checked={!!draft.yearly} onChange={(yearly) => set({ yearly })} label="Repeats every year" />
        </div>
      )}

      <label className="block">
        <span className="eyebrow mb-2 block">{toNextcloud ? 'Description' : 'Note'}</span>
        <input value={draft.note ?? ''} onChange={(e) => set({ note: e.target.value })} placeholder="Optional details" className="field" />
      </label>

      <ErrorNote message={error} />

      <div className="flex gap-3">
        {!isNew && (
          <button type="button" disabled={busy} onClick={() => run(() => onDelete(draft.id))} className="btn !border-blush/25 !bg-blush/10 text-blush hover:!bg-blush/20 disabled:opacity-50">
            <Trash2 size={15} />
            Delete
          </button>
        )}
        <button type="submit" disabled={!valid || busy} className="btn btn-primary flex-1 py-3 disabled:cursor-not-allowed disabled:opacity-40">
          <Check size={15} />
          {busy ? 'Saving…' : isNew ? 'Add event' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
