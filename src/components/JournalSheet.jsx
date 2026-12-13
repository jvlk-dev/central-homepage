import { useState } from 'react'
import { motion } from 'framer-motion'
import { Angry, Annoyed, Laugh, Meh, Moon, Smile } from 'lucide-react'
import Sheet from './Sheet'

const MOODS = [
  { value: 1, label: 'Drained', Icon: Angry },
  { value: 2, label: 'Low', Icon: Annoyed },
  { value: 3, label: 'Okay', Icon: Meh },
  { value: 4, label: 'Good', Icon: Smile },
  { value: 5, label: 'Great', Icon: Laugh },
]

export default function JournalSheet({ open, onClose, entry, history, onSave }) {
  // The form mounts fresh each time the sheet opens, so it re-seeds from today's entry.
  return (
    <Sheet open={open} onClose={onClose} title="Evening Goodbye" subtitle="Close the loop on today.">
      <JournalForm entry={entry} history={history} onSave={onSave} />
    </Sheet>
  )
}

function JournalForm({ entry, history, onSave }) {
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
        <span className="eyebrow mb-2 block">What was today about?</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={5} placeholder="Wins, frustrations, something you're grateful for…" className="field resize-none" />
      </label>

      <label className="block">
        <span className="eyebrow mb-2 block">One focus for tomorrow</span>
        <input value={tomorrow} onChange={(e) => setTomorrow(e.target.value)} placeholder="e.g. Finish the server migration" className="field" />
      </label>

      <button type="submit" disabled={!mood} className="btn btn-primary w-full py-3 disabled:cursor-not-allowed disabled:opacity-40">
        <Moon size={15} />
        {entry ? 'Update reflection' : 'Save & say goodnight'}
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
