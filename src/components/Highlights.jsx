import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Cake, CalendarHeart, ListTodo, Plus, Wrench } from 'lucide-react'
import CheckCircle from './CheckCircle'
import { eventsOn } from '../lib/events'
import { dateKey } from '../lib/time'

const BIRTHDAY = /birthday|narozen/i

function Row({ icon: Icon, tint, title, meta, tag, tagColor, leading, muted }) {
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-white/[0.035] ${muted ? 'opacity-50' : ''}`}>
      {leading ?? (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border" style={{ borderColor: `color-mix(in srgb, ${tint} 30%, transparent)`, backgroundColor: `color-mix(in srgb, ${tint} 12%, transparent)`, color: tint }}>
          <Icon size={15} strokeWidth={1.7} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm ${muted ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>{title}</p>
        {meta && <p className="truncate text-xs text-zinc-500">{meta}</p>}
      </div>
      {tag && (
        <span className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium" style={{ color: tagColor, borderColor: `color-mix(in srgb, ${tagColor} 28%, transparent)`, backgroundColor: `color-mix(in srgb, ${tagColor} 10%, transparent)` }}>
          {tag}
        </span>
      )}
    </motion.li>
  )
}

/** Scrollable list of the day highlights: all-day milestones, server notices and to-dos. */
export default function Highlights({ now, events, calendars, notices, todos, onToggleTodo, onAddTodo, onClearDone }) {
  const [draft, setDraft] = useState('')
  const milestones = eventsOn(events, dateKey(now)).filter((e) => e.allDay)
  const open = todos.filter((t) => !t.done)
  const finished = todos.length - open.length
  const count = milestones.length + notices.length + open.length

  const submit = (e) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    const m = text.match(/^([^:]{1,24}):\s*(.+)$/) // "Groceries: Buy milk" becomes tag + title
    onAddTodo(m ? { tag: m[1].trim(), title: m[2].trim() } : { tag: '', title: text })
    setDraft('')
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-white/[0.07] bg-white/[0.025]">
      <div className="flex items-center justify-between px-4 pb-1 pt-3.5">
        <p className="eyebrow">Day highlights</p>
        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] tabular-nums text-zinc-400">{count}</span>
      </div>

      <ul className="max-h-60 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-1 lg:max-h-none lg:min-h-[9rem]">
        <AnimatePresence initial={false}>
          {milestones.map((e) => {
            const cal = calendars.find((c) => c.id === e.calendarId)
            const color = cal?.color ?? '#9aa8f5'
            return <Row key={e.id} icon={BIRTHDAY.test(e.title) ? Cake : CalendarHeart} tint={color} title={e.title} meta={e.note || 'All day'} tag={cal?.label} tagColor={color} />
          })}

          {notices.map((n) => (
            <Row key={n.id} icon={Wrench} tint="#e2bd7c" title={n.title} meta={n.source || n.summary} tag="Notice" tagColor="#e2bd7c" />
          ))}

          {todos.map((t) => (
            <Row
              key={t.id}
              muted={t.done}
              title={t.tag ? `${t.tag}: ${t.title}` : t.title}
              tag={t.done ? undefined : 'To-do'}
              tagColor="#8dbbe6"
              leading={<CheckCircle checked={t.done} onChange={() => onToggleTodo(t.id)} label={`Mark ${t.title} ${t.done ? 'open' : 'done'}`} size={22} />}
            />
          ))}
        </AnimatePresence>
        {milestones.length + notices.length + todos.length === 0 && (
          <li className="flex items-center gap-2 px-2.5 py-3 text-xs text-zinc-600">
            <ListTodo size={13} /> No highlights for today. Add a to-do below.
          </li>
        )}
      </ul>

      <form onSubmit={submit} className="flex items-center gap-2 border-t border-white/[0.06] p-2.5">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a to-do (Groceries: Buy milk)" aria-label="Add a to-do" className="field !rounded-lg !py-2 text-xs" />
        <button type="submit" aria-label="Add to-do" disabled={!draft.trim()} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-zinc-300 transition-colors hover:bg-white/10 disabled:opacity-40">
          <Plus size={15} />
        </button>
        {finished > 0 && (
          <button type="button" onClick={onClearDone} className="shrink-0 text-[11px] text-zinc-500 hover:text-zinc-300">
            Clear {finished} done
          </button>
        )}
      </form>
    </div>
  )
}
