import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import ColorPicker from '../ColorPicker'
import { SWATCHES } from '../../data/options'
import { uid } from '../../lib/time'

/** Rename calendars, recolour their tags, add new ones, or delete them together with their events. */
export default function CalendarsManager({ calendars, eventCount, onChange, onDelete }) {
  const [openColor, setOpenColor] = useState(null)
  const [draft, setDraft] = useState('')
  const [confirm, setConfirm] = useState(null)

  const patch = (id, p) => onChange(calendars.map((c) => (c.id === id ? { ...c, ...p } : c)))
  const add = (e) => {
    e.preventDefault()
    const label = draft.trim()
    if (!label) return
    onChange([...calendars, { id: uid(), label, color: SWATCHES[calendars.length % SWATCHES.length] }])
    setDraft('')
  }
  const confirmDelete = (id) => {
    onDelete(id)
    setConfirm(null)
  }

  return (
    <div className="space-y-2">
      {calendars.length === 0 && <p className="rounded-xl border border-dashed border-white/10 px-4 py-4 text-center text-xs text-zinc-600">No device-only calendars. New events go to your Nextcloud calendars; add one below only if you want events that stay on this device.</p>}
      {calendars.map((c) => (
        <div key={c.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setOpenColor(openColor === c.id ? null : c.id)} aria-label={`Change colour of ${c.label}`} aria-expanded={openColor === c.id} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg hover:bg-white/[0.06]">
              <span className="h-4 w-4 rounded-full ring-2 ring-white/10" style={{ backgroundColor: c.color }} />
            </button>
            <input value={c.label} onChange={(e) => patch(c.id, { label: e.target.value })} aria-label="Calendar label" className="field !border-transparent !bg-transparent !px-2 !py-1.5" />
            {confirm === c.id ? (
              <div className="flex shrink-0 items-center gap-1 text-xs">
                <button onClick={() => confirmDelete(c.id)} className="rounded-lg bg-blush/15 px-2 py-1.5 text-blush hover:bg-blush/25">
                  Delete{eventCount(c.id) ? ` + ${eventCount(c.id)} events` : ''}
                </button>
                <button onClick={() => setConfirm(null)} className="rounded-lg px-2 py-1.5 text-zinc-400 hover:bg-white/10">
                  Keep
                </button>
              </div>
            ) : (
              <button type="button" aria-label={`Delete ${c.label}`} title={`Delete ${c.label}`} onClick={() => setConfirm(c.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-zinc-500 transition-colors hover:bg-blush/15 hover:text-blush">
                <Trash2 size={14} />
              </button>
            )}
          </div>
          {openColor === c.id && (
            <div className="px-2 pb-2 pt-2.5">
              <ColorPicker value={c.color} onChange={(color) => patch(c.id, { color })} />
            </div>
          )}
        </div>
      ))}

      <form onSubmit={add} className="flex gap-2 pt-1">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="New calendar label" aria-label="New calendar label" className="field" />
        <button type="submit" disabled={!draft.trim()} className="btn shrink-0 disabled:opacity-40">
          <Plus size={14} />
          Add
        </button>
      </form>
    </div>
  )
}
