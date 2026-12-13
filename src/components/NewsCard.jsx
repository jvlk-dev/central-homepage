import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Newspaper, Sparkles } from 'lucide-react'
import Card, { CardHeader } from './Card'
import { NEWS } from '../data/mock'

function Sparkline({ data }) {
  const min = Math.min(...data)
  const max = Math.max(...data)
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${30 - ((v - min) / (max - min || 1)) * 26 - 2}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-28" aria-hidden>
      <motion.polyline points={pts} fill="none" stroke="#86c9ad" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: 'easeOut' }} />
    </svg>
  )
}

function AskAI({ onClick }) {
  return (
    <motion.span
      role="button"
      tabIndex={0}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          onClick()
        }
      }}
      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-indigo-200 transition-colors hover:bg-accent/20"
    >
      <Sparkles size={11} />
      Ask AI
    </motion.span>
  )
}

export default function NewsCard({ onAskAI, delay }) {
  const [openId, setOpenId] = useState(NEWS[0].id)

  return (
    <Card delay={delay} className="p-5 md:p-6" hover={false}>
      <CardHeader icon={Newspaper} title="Briefing feed" right={<span className="eyebrow">Today</span>} />
      <ul className="space-y-2">
        {NEWS.map((n) => {
          const open = openId === n.id
          return (
            <li key={n.id}>
              <motion.div
                layout
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : n.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpenId(open ? null : n.id))}
                whileHover={{ x: 2 }}
                className={`cursor-pointer rounded-2xl border p-4 transition-colors ${open ? 'border-white/10 bg-white/[0.05]' : 'border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.04]'}`}
              >
                <motion.div layout="position" className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1.5 flex items-center gap-2 text-[11px] text-zinc-500">
                      <span className="rounded-full border border-gold/20 bg-gold/10 px-2 py-0.5 font-medium text-gold">{n.tag}</span>
                      {n.source} · {n.ago}
                    </div>
                    <h3 className="font-medium leading-snug text-zinc-100">{n.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <AskAI onClick={() => onAskAI(n)} />
                    <ChevronDown size={16} className={`text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </div>
                </motion.div>

                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                      <p className="pt-3 text-sm leading-relaxed text-zinc-400">{n.summary}</p>
                      <div className="mt-3 flex items-end justify-between gap-4">
                        <ul className="space-y-1 text-xs text-zinc-500">
                          {n.points.map((p) => (
                            <li key={p} className="flex items-center gap-2">
                              <span className="h-1 w-1 rounded-full bg-zinc-600" />
                              {p}
                            </li>
                          ))}
                        </ul>
                        {n.trend && <Sparkline data={n.trend} />}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
