import { useState } from 'react'
import { Check, Trash2 } from 'lucide-react'
import Sheet from './Sheet'
import CheckCircle from './CheckCircle'
import { BLOCK_TYPES } from '../data/options'
import { DAY_END, DAY_START, fmtTime } from '../lib/time'

const STARTS = Array.from({ length: (DAY_END - DAY_START) / 30 }, (_, i) => DAY_START + i * 30)
const DURATIONS = [15, 30, 45, 60, 90, 120, 180]

/** `block` is a draft (no id) when creating, or an existing block when editing. */
export default function BlockEditor({ open, block, onClose, onSave, onDelete }) {
  const isNew = !block?.id
  return (
    <Sheet open={open} onClose={onClose} title={isNew ? 'New task' : 'Edit block'} subtitle={isNew ? `Starting ${block ? fmtTime(block.start) : ''}` : 'Adjust, complete or remove this block.'}>
      {block && <BlockForm block={block} isNew={isNew} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  )
}

function BlockForm({ block, isNew, onSave, onDelete }) {
  const [draft, setDraft] = useState(block)
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const end = draft.start + draft.dur
  const valid = draft.title.trim() && end <= DAY_END

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSave({ ...draft, title: draft.title.trim() })
      }}
    >
      <label className="block">
        <span className="eyebrow mb-2 block">Title</span>
        <input autoFocus value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="What needs doing?" className="field" />
      </label>

      <div>
        <span className="eyebrow mb-2 block">Type</span>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(BLOCK_TYPES).map(([key, t]) => (
            <button key={key} type="button" onClick={() => set({ type: key })} aria-pressed={draft.type === key} className={`rounded-xl border py-2.5 text-sm transition-colors ${draft.type === key ? 'border-accent/40 bg-accent/15 text-indigo-100' : 'border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06]'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="eyebrow mb-2 block">Start</span>
          <select value={draft.start} onChange={(e) => set({ start: Number(e.target.value) })} className="field">
            {STARTS.map((m) => (
              <option key={m} value={m} className="bg-ink-800">
                {fmtTime(m)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="eyebrow mb-2 block">Duration</span>
          <select value={draft.dur} onChange={(e) => set({ dur: Number(e.target.value) })} className="field">
            {DURATIONS.map((d) => (
              <option key={d} value={d} className="bg-ink-800">
                {d} min
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className={`-mt-3 text-xs ${end > DAY_END ? 'text-blush' : 'text-zinc-500'}`}>{end > DAY_END ? 'This runs past midnight — shorten it or start earlier.' : `Ends at ${fmtTime(end)}`}</p>

      {!isNew && (
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
          <CheckCircle checked={draft.done} onChange={(done) => set({ done })} label="Completed" />
          <span className="text-sm text-zinc-300">{draft.done ? 'Completed' : 'Mark as completed'}</span>
        </div>
      )}

      <div className="flex gap-3">
        {!isNew && (
          <button type="button" onClick={() => onDelete(block.id)} className="btn !border-blush/25 !bg-blush/10 text-blush hover:!bg-blush/20">
            <Trash2 size={15} />
            Delete
          </button>
        )}
        <button type="submit" disabled={!valid} className="btn btn-primary flex-1 py-3 disabled:cursor-not-allowed disabled:opacity-40">
          <Check size={15} />
          {isNew ? 'Add to timeline' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
