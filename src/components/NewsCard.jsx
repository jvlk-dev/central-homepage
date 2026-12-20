import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bookmark, BookmarkCheck, ChevronDown, ExternalLink, Newspaper, Sparkles, X } from 'lucide-react'
import Card, { CardHeader } from './Card'
import { fmtAgo } from '../lib/time'

const stop = (fn) => (e) => {
  e.stopPropagation()
  fn()
}

function AskAI({ onClick }) {
  return (
    <motion.span
      role="button"
      tabIndex={0}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      onClick={stop(onClick)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), stop(onClick)(e))}
      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-indigo-200 transition-colors hover:bg-accent/20"
    >
      <Sparkles size={11} />
      Ask AI
    </motion.span>
  )
}

function BriefingToggle({ on, onClick }) {
  const Icon = on ? BookmarkCheck : Bookmark
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      aria-label="Include in Audio Briefing"
      title={on ? 'Included in the audio briefing' : 'Include in Audio Briefing'}
      whileTap={{ scale: 0.85 }}
      onClick={stop(onClick)}
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border transition-colors ${on ? 'border-sage/35 bg-sage/15 text-sage' : 'border-white/[0.08] bg-white/[0.03] text-zinc-500 hover:bg-white/10 hover:text-zinc-200'}`}
    >
      <Icon size={14} />
    </motion.button>
  )
}

function DismissButton({ title, onClick }) {
  return (
    <button type="button" aria-label={`Dismiss ${title}`} title="Dismiss" onClick={stop(onClick)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-zinc-600 transition-colors hover:bg-blush/15 hover:text-blush">
      <X size={14} />
    </button>
  )
}

const askPrompt = (n) => `Summarise this and tell me what matters: ${n.title}. ${n.summary}${n.url ? ` (${n.url})` : ''}`.trim()

/** News cards pushed to the briefing API (n8n, RSS). Read-only for historical days. */
export default function NewsCard({ items, onAskAI, onToggleTts, onDismiss, onClear, onSetup, briefingNewsOn, readOnly = false, tone, delay }) {
  const [openId, setOpenId] = useState(null)
  const included = items.filter((n) => n.include_in_tts).length

  return (
    <Card delay={delay} className={`p-5 md:p-6 ${tone?.card ?? ''}`} hover={false}>
      <CardHeader
        icon={Newspaper}
        title="Briefing feed"
        right={
          items.length > 0 && (
            <div className="flex items-center gap-3">
              {readOnly ? (
                <span className="eyebrow">
                  {items.length} {items.length === 1 ? 'card' : 'cards'}
                </span>
              ) : (
                <>
                  <span className="eyebrow">
                    {included} of {items.length} in audio briefing
                  </span>
                  <button onClick={() => window.confirm(`Dismiss all ${items.length} cards in the briefing feed?`) && onClear()} className="text-[11px] text-zinc-500 transition-colors hover:text-blush">
                    Clear all
                  </button>
                </>
              )}
            </div>
          )
        }
      />
      {items.length > 0 && !briefingNewsOn && !readOnly && <p className="-mt-2 mb-3 rounded-xl border border-gold/20 bg-gold/[0.06] px-3.5 py-2 text-xs text-gold">Tech news is switched off in the briefing preferences, so these picks are not read out yet.</p>}

      {items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center">
          <p className="text-sm text-zinc-400">{readOnly ? 'No briefing items for this day' : 'No briefing items yet'}</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-zinc-600">Cards appear here when your workflow posts to the briefing API or an RSS feed delivers new articles.</p>
          {!readOnly && (
            <button onClick={onSetup} className="mt-2 text-xs text-accent hover:underline">
              Set up the briefing feed
            </button>
          )}
        </div>
      )}

      <ul className="space-y-2 lg:max-h-[34rem] lg:overflow-y-auto">
        <AnimatePresence initial={false}>
          {items.map((n) => {
            const open = openId === n.id
            const toggleOpen = () => setOpenId(open ? null : n.id)
            return (
              <motion.li key={n.id} layout exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }}>
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={open}
                  onClick={toggleOpen}
                  onKeyDown={(e) => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggleOpen())}
                  className={`cursor-pointer rounded-2xl border p-4 transition-colors ${open ? 'border-white/10 bg-white/[0.05]' : 'border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.04]'} ${n.dismissed ? 'opacity-70' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                        <span className="rounded-full border border-gold/20 bg-gold/10 px-2 py-0.5 font-medium capitalize text-gold">{n.category}</span>
                        {n.dismissed && <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-medium text-zinc-500">Dismissed</span>}
                        {n.include_in_tts && <span className="rounded-full border border-sage/25 bg-sage/10 px-2 py-0.5 font-medium text-sage">In briefing</span>}
                        <span>{[n.source, fmtAgo(n.created_at)].filter(Boolean).join(' · ')}</span>
                      </div>
                      <h3 className="font-medium leading-snug text-zinc-100">{n.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <AskAI onClick={() => onAskAI({ prompt: askPrompt(n) })} />
                      {!readOnly && <BriefingToggle on={n.include_in_tts} onClick={() => onToggleTts(n.id, !n.include_in_tts)} />}
                      {!readOnly && <DismissButton title={n.title} onClick={() => onDismiss(n.id)} />}
                      <ChevronDown size={16} className={`text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                        <p className="pt-3 text-sm leading-relaxed text-zinc-400">{n.summary || 'No summary was provided.'}</p>
                        {n.url && (
                          <a href={n.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="mt-3 inline-flex items-center gap-1.5 text-xs text-accent hover:underline">
                            <ExternalLink size={12} />
                            Open source
                          </a>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
    </Card>
  )
}
