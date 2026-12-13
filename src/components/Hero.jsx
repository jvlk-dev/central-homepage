import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BookHeart, Cloud, Crosshair, Mail, Moon, MoonStar, PenLine, ShieldCheck, Square, Sun, Sunrise, Volume2 } from 'lucide-react'
import Card from './Card'
import { OVERNIGHT, QUOTES } from '../data/mock'
import { DAY_END, DAY_START, fmtRelative, fmtTime, minutesOf } from '../lib/time'

const OVERNIGHT_ICONS = { mail: Mail, shield: ShieldCheck, cloud: Cloud }
const MOODS = { 1: 'Drained', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' }

const MotionDiv = motion.div
const fade = {
  initial: { opacity: 0, y: 14, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -10, filter: 'blur(6px)' },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
}

function greetingFor(period, hour, name) {
  if (period === 'morning') return { Icon: Sunrise, text: `Good morning, ${name}` }
  if (period === 'afternoon') return { Icon: Sun, text: `Good afternoon, ${name}` }
  return hour >= 22 || hour < 5 ? { Icon: MoonStar, text: `Good night, ${name}` } : { Icon: Moon, text: `Good evening, ${name}` }
}

export default function Hero({ now, period, name, blocks, todayEntry, onOpenJournal, notify }) {
  const [speaking, setSpeaking] = useState(false)
  const [focus, setFocus] = useState(false)

  const nowMin = minutesOf(now)
  const { Icon, text: greeting } = greetingFor(period, now.getHours(), name)

  const quote = useMemo(() => {
    const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000)
    return QUOTES[dayOfYear % QUOTES.length]
  }, [now])

  const done = blocks.filter((b) => b.done).length
  const pct = blocks.length ? Math.round((done / blocks.length) * 100) : 0
  const dayPct = Math.round(Math.min(1, Math.max(0, (nowMin - DAY_START) / (DAY_END - DAY_START))) * 100)
  const next = blocks.filter((b) => !b.done && b.start + b.dur > nowMin).sort((a, b) => a.start - b.start)[0]

  // Stop speech when leaving the page or when the hero swaps to another time of day.
  useEffect(() => {
    return () => window.speechSynthesis?.cancel()
  }, [period])

  const toggleBriefing = () => {
    const synth = window.speechSynthesis
    if (!synth) return notify({ title: 'Speech unavailable', body: 'This browser has no text-to-speech support.' })
    if (speaking) {
      synth.cancel()
      setSpeaking(false)
      return
    }
    const overnight = OVERNIGHT.map((o) => `${o.label}, ${o.detail}`).join('. ')
    const nextLine = next ? `First up: ${next.title} at ${fmtTime(next.start)}.` : 'Your schedule is clear.'
    const u = new SpeechSynthesisUtterance(`${greeting}. Overnight: ${overnight}. ${nextLine} Quote of the day: ${quote.text}`)
    u.onend = u.onerror = () => setSpeaking(false)
    synth.cancel()
    synth.speak(u)
    setSpeaking(true)
  }

  return (
    <Card className="relative overflow-hidden p-6 md:p-8" hover={false}>
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />

      <div className="relative flex items-start justify-between gap-4">
        <p className="eyebrow">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <p className="text-sm tabular-nums text-zinc-400">
          {fmtTime(nowMin)}
          <span className="text-zinc-600">:{String(now.getSeconds()).padStart(2, '0')}</span>
        </p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <MotionDiv key={period} {...fade} className="relative mt-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/[0.05] text-accent">
              <Icon size={20} strokeWidth={1.6} />
            </span>
            <h1 className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent md:text-5xl">{greeting}</h1>
          </div>

          {period === 'morning' && (
            <div className="mt-6 space-y-5">
              <p className="max-w-xl text-zinc-400">Here is what happened while you slept.</p>
              <div className="flex flex-wrap gap-2">
                {OVERNIGHT.map((o) => {
                  const OIcon = OVERNIGHT_ICONS[o.icon]
                  return (
                    <span key={o.label} className="chip">
                      <OIcon size={13} className="text-zinc-400" />
                      {o.label}
                      <span className="text-zinc-500">· {o.detail}</span>
                    </span>
                  )
                })}
              </div>
              <blockquote className="border-l border-accent/30 pl-4">
                <p className="max-w-2xl text-balance text-lg leading-relaxed text-zinc-200">“{quote.text}”</p>
                <footer className="mt-1.5 text-xs text-zinc-500">— {quote.by}</footer>
              </blockquote>
              <motion.button whileTap={{ scale: 0.96 }} onClick={toggleBriefing} className={`btn ${speaking ? 'btn-primary' : ''}`}>
                {speaking ? <Square size={14} fill="currentColor" /> : <Volume2 size={15} />}
                {speaking ? 'Stop briefing' : 'Listen to Briefing (TTS)'}
                {speaking && <Equalizer />}
              </motion.button>
            </div>
          )}

          {period === 'afternoon' && (
            <div className="mt-6 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <motion.button whileTap={{ scale: 0.96 }} onClick={() => setFocus((f) => !f)} className={`btn ${focus ? 'btn-primary' : ''}`}>
                  <Crosshair size={15} />
                  {focus ? 'Focus mode on' : 'Enter focus mode'}
                  {focus && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />}
                </motion.button>
                <p className="text-sm text-zinc-400">{focus ? 'Notifications muted. One thing at a time.' : 'Deep-work window. Protect it.'}</p>
              </div>

              <div>
                <div className="mb-2 flex items-end justify-between">
                  <p className="eyebrow">Daily progress</p>
                  <p className="text-sm tabular-nums text-zinc-300">
                    {done}/{blocks.length} <span className="text-zinc-500">tasks · {pct}%</span>
                  </p>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-accent/70 to-sage/80" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
                  <div className="h-px flex-1 bg-white/[0.06]">
                    <div className="h-px bg-white/30" style={{ width: `${dayPct}%` }} />
                  </div>
                  {dayPct}% of the day elapsed
                </div>
              </div>

              {next && (
                <p className="text-sm text-zinc-400">
                  Up next <span className="text-zinc-200">{next.title}</span> · {fmtTime(next.start)} <span className="text-zinc-500">({fmtRelative(next.start - nowMin)})</span>
                </p>
              )}
            </div>
          )}

          {period === 'evening' && (
            <div className="mt-6 space-y-5">
              <p className="max-w-xl text-zinc-400">
                {pct === 100 ? 'Everything done. ' : `${done} of ${blocks.length} tasks completed today. `}
                Take a breath and close the loop on the day.
              </p>
              {todayEntry ? (
                <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="eyebrow flex items-center gap-2">
                      <BookHeart size={13} /> Tonight’s reflection · {MOODS[todayEntry.mood]}
                    </p>
                    <button onClick={onOpenJournal} className="text-xs text-accent hover:underline">
                      Edit
                    </button>
                  </div>
                  {todayEntry.note && <p className="mt-2 line-clamp-3 text-sm text-zinc-300">{todayEntry.note}</p>}
                </div>
              ) : (
                <motion.button whileTap={{ scale: 0.96 }} onClick={onOpenJournal} className="btn btn-primary">
                  <PenLine size={15} />
                  Evening Goodbye
                </motion.button>
              )}
            </div>
          )}
        </MotionDiv>
      </AnimatePresence>
    </Card>
  )
}

function Equalizer() {
  return (
    <span className="ml-1 flex h-3.5 items-end gap-[2px]">
      {[0, 1, 2, 3].map((i) => (
        <motion.span key={i} className="w-[2px] rounded-full bg-current" animate={{ height: ['30%', '100%', '45%', '80%', '30%'] }} transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }} />
      ))}
    </span>
  )
}
