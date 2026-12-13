import { useState } from 'react'
import { Check, Repeat, Trash2 } from 'lucide-react'
import Sheet from './Sheet'
import Toggle from './Toggle'
import { fmtTime, uid } from '../lib/time'

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** `event` is a draft without an id when creating, or an existing event when editing. */
export default function EventEditor({ open, event, calendars, onClose, onSave, onDelete }) {
  const isNew = !event?.id
  return (
    <Sheet open={open} onClose={onClose} title={isNew ? 'New event' : 'Edit event'} subtitle={isNew ? 'Add it to one of your calendars.' : 'Adjust or remove this event.'}>
      {event && <EventForm event={event} isNew={isNew} calendars={calendars} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  )
}

function EventForm({ event, isNew, calendars, onSave, onDelete }) {
  const [draft, setDraft] = useState(event)
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const timeOk = draft.allDay || draft.end > draft.start
  const valid = draft.title.trim() && draft.date && draft.calendarId && timeOk

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSave({ ...draft, id: draft.id || uid(), title: draft.title.trim(), note: draft.note.trim() })
      }}
    >
      <label className="block">
        <span className="eyebrow mb-2 block">Title</span>
        <input autoFocus value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="What is happening?" className="field" />
      </label>

      <div>
        <span className="eyebrow mb-2 block">Calendar</span>
        <div className="flex flex-wrap gap-2">
          {calendars.map((c) => {
            const active = draft.calendarId === c.id
            return (
              <button key={c.id} type="button" onClick={() => set({ calendarId: c.id })} aria-pressed={active} className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${active ? 'border-white/25 bg-white/10 text-zinc-50' : 'border-white/[0.07] text-zinc-400 hover:bg-white/[0.05]'}`}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                {c.label}
              </button>
            )
          })}
        </div>
      </div>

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

      <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
        <span className="flex items-center gap-2 text-sm text-zinc-300">
          <Repeat size={14} className="text-zinc-500" /> Repeats every year
        </span>
        <Toggle checked={!!draft.yearly} onChange={(yearly) => set({ yearly })} label="Repeats every year" />
      </div>

      <label className="block">
        <span className="eyebrow mb-2 block">Note</span>
        <input value={draft.note} onChange={(e) => set({ note: e.target.value })} placeholder="Optional details" className="field" />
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
          {isNew ? 'Add event' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
