import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarDays, ChevronDown, CloudSun, Newspaper, Play, Square, Sunrise, Wrench } from 'lucide-react'
import { joinSegments } from '../lib/briefing'

const SEGMENT_ICONS = { intro: Sunrise, weather: CloudSun, agenda: CalendarDays, maintenance: Wrench, news: Newspaper }
const BARS = 40

// Deterministic pseudo-random heights so the visualizer looks organic but stays stable between renders.
const WAVE = Array.from({ length: BARS }, (_, i) => {
  const r = (n) => 0.25 + 0.75 * Math.abs(Math.sin(i * 12.9898 + n * 78.233))
  return { keys: [r(1), r(2), r(3), r(4), r(1)], dur: 0.9 + (i % 7) * 0.12 }
})

const mmss = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function Visualizer({ playing, progress }) {
  return (
    <div className="flex h-10 min-w-[8rem] flex-1 items-center gap-[3px]" aria-hidden>
      {WAVE.map((bar, i) => {
        const reached = i / BARS <= progress && progress > 0
        return (
          <motion.span
            key={i}
            className={`h-full w-full min-w-[2px] rounded-full ${reached ? 'bg-accent' : 'bg-white/15'}`}
            animate={playing ? { scaleY: bar.keys } : { scaleY: 0.18 + 0.12 * bar.keys[0] }}
            transition={playing ? { duration: bar.dur, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.5 }}
          />
        )
      })}
    </div>
  )
}

/**
 * Mock TTS pipeline: reads the generated script aloud with the browser speech engine when available,
 * while a progress bar, visualizer and transcript follow along (driven by speech boundaries, or by a timer as fallback).
 */
export default function BriefingPlayer({ segments, notify }) {
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [open, setOpen] = useState(false)
  const [snapshot, setSnapshot] = useState(null) // script frozen at play time, so edits mid-playback do not shift the transcript
  const run = useRef({ timer: 0, boundary: false })

  const live = useMemo(() => ({ ...joinSegments(segments), segments }), [segments])
  const script = playing && snapshot ? snapshot : live

  const stop = () => {
    clearInterval(run.current.timer)
    window.speechSynthesis?.cancel()
    setPlaying(false)
    setProgress(0)
  }

  useEffect(
    () => () => {
      clearInterval(run.current.timer)
      window.speechSynthesis?.cancel()
    },
    [],
  )

  const play = () => {
    if (playing) return stop()
    const frozen = live
    setSnapshot(frozen)
    setOpen(true)
    setProgress(0)
    setPlaying(true)

    const synth = window.speechSynthesis
    const startedAt = Date.now()
    run.current.boundary = false

    const finish = () => {
      clearInterval(run.current.timer)
      setProgress(0)
      setPlaying(false)
    }

    if (synth) {
      const u = new SpeechSynthesisUtterance(frozen.text)
      u.onboundary = (e) => {
        run.current.boundary = true
        setProgress(Math.min(0.99, e.charIndex / frozen.text.length))
      }
      u.onend = finish
      u.onerror = (e) => e.error !== 'canceled' && e.error !== 'interrupted' && finish()
      synth.cancel()
      synth.speak(u)
    } else {
      notify({ title: 'Audio unavailable', body: 'No speech engine in this browser, so the briefing plays as a silent simulation.' })
    }

    clearInterval(run.current.timer)
    run.current.timer = setInterval(() => {
      const elapsed = Date.now() - startedAt
      if (!run.current.boundary) setProgress(Math.min(synth ? 0.99 : 1, elapsed / frozen.estimatedMs))
      const stalled = synth && elapsed > 1500 && !synth.speaking && !synth.pending
      if ((!synth && elapsed >= frozen.estimatedMs) || stalled) finish()
    }, 120)
  }

  const charPos = progress * script.text.length
  const activeIdx = playing ? script.ranges.findIndex(([a, b]) => charPos >= a && charPos < b + 1) : -1

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
      <div className="flex flex-wrap items-center gap-3 md:flex-nowrap md:gap-4">
        <motion.button whileTap={{ scale: 0.96 }} onClick={play} className={`btn shrink-0 !py-2.5 ${playing ? 'btn-primary' : ''}`}>
          {playing ? <Square size={14} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
          {playing ? 'Stop briefing' : 'Play Morning Briefing'}
        </motion.button>
        <Visualizer playing={playing} progress={progress} />
        <div className="ml-auto flex shrink-0 items-center gap-2 text-xs tabular-nums text-zinc-500">
          {mmss(progress * script.estimatedMs)} / {mmss(script.estimatedMs)}
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Toggle script preview" className="grid h-7 w-7 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-400 hover:bg-white/10">
            <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.07]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Briefing progress">
        <div className="h-full rounded-full bg-gradient-to-r from-accent/80 to-sage/80 transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="space-y-1 pt-3 lg:max-h-64 lg:overflow-y-auto">
              {script.segments.map((s, i) => {
                const Icon = SEGMENT_ICONS[s.id] ?? Sunrise
                const active = i === activeIdx
                return (
                  <li key={s.id} className={`flex gap-3 rounded-xl px-3 py-2.5 transition-colors ${active ? 'bg-accent/10' : ''}`}>
                    <Icon size={15} className={`mt-0.5 shrink-0 ${active ? 'text-accent' : 'text-zinc-600'}`} />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">{s.label}</p>
                      <p className={`text-sm leading-relaxed transition-colors ${active ? 'text-zinc-100' : 'text-zinc-400'}`}>{s.text}</p>
                    </div>
                  </li>
                )
              })}
            </div>
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  )
}
