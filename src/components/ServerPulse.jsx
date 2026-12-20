import { AnimatePresence, motion } from 'framer-motion'
import { Activity, ExternalLink, Volume2, X } from 'lucide-react'
import Card from './Card'
import { fmtAgo } from '../lib/time'

/**
 * Server notices pushed to the briefing API (Gitea maintenance alerts, n8n workflows, ...).
 * The card is calm when there are none and lists them, newest first, when there are. Read-only for historical days.
 */
export default function ServerPulse({ notices, onDismiss, onClear, readOnly = false, tone, delay }) {
  const quiet = notices.length === 0

  return (
    <Card delay={delay} className={`p-5 md:p-6 ${tone?.card ?? ''}`} hover={false}>
      <div className="mb-4 flex items-center justify-between">
        <p className="eyebrow">Server pulse</p>
        <div className="flex items-center gap-3">
          {!readOnly && notices.length > 1 && (
            <button onClick={() => window.confirm(`Dismiss all ${notices.length} server notices?`) && onClear()} className="text-[11px] text-zinc-500 transition-colors hover:text-blush">
              Clear all
            </button>
          )}
          <Activity size={14} className="text-zinc-600" />
        </div>
      </div>

      <div className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${quiet ? 'border-sage/20 bg-sage/[0.07]' : 'border-gold/25 bg-gold/[0.07]'}`}>
        <span className="relative grid h-2.5 w-2.5 shrink-0 place-items-center">
          {!quiet && <span className="absolute inset-0 animate-pulseRing rounded-full bg-gold" />}
          <span className={`relative h-2.5 w-2.5 rounded-full ${quiet ? 'bg-sage' : 'bg-gold'}`} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-zinc-100">{quiet ? `No server notices${readOnly ? ' for this day' : ''}` : `${notices.length} server ${notices.length === 1 ? 'notice' : 'notices'}`}</span>
          <span className="block text-xs text-zinc-400">{quiet ? (readOnly ? 'Nothing was pushed on this day.' : 'Maintenance alerts and workflow messages show up here.') : 'Pushed by your workflows. Dismiss them once handled.'}</span>
        </span>
      </div>

      <ul className="mt-3 space-y-1.5 lg:max-h-72 lg:overflow-y-auto">
        <AnimatePresence initial={false}>
          {notices.map((n) => (
            <motion.li key={n.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className={`flex items-start gap-2.5 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 ${n.dismissed ? 'opacity-70' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug text-zinc-100">{n.title}</p>
                {n.summary && <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">{n.summary}</p>}
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-600">
                  <span className="capitalize">{n.category}</span>
                  {n.dismissed && <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-medium text-zinc-500">Dismissed</span>}
                  {n.source && <span>· {n.source}</span>}
                  <span>· {fmtAgo(n.created_at)}</span>
                  {n.include_in_tts && <Volume2 size={11} className="text-sage" aria-label="Read in the audio briefing" />}
                  {n.url && (
                    <a href={n.url} target="_blank" rel="noopener noreferrer" aria-label="Open source" className="text-accent hover:underline">
                      <ExternalLink size={11} />
                    </a>
                  )}
                </p>
              </div>
              {!readOnly && (
                <button type="button" aria-label={`Dismiss ${n.title}`} title="Dismiss" onClick={() => onDismiss(n.id)} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-zinc-600 transition-colors hover:bg-blush/15 hover:text-blush">
                  <X size={13} />
                </button>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Card>
  )
}
