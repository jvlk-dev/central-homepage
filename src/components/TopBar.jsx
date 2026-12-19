import { motion } from 'framer-motion'
import { Download, Settings2 } from 'lucide-react'
import DayPicker from './DayPicker'
import { fmtClock, fmtDateCz } from '../lib/time'

/** Prominent Czech 24-hour date & time, with Day Picker, install and settings controls on the right. */
export default function TopBar({ now, canInstall, onInstall, onOpenSettings, viewedDate, today, isToday, onPickDay, onToday }) {
  const [hm, ss] = [fmtClock(now).slice(0, 5), fmtClock(now).slice(6)]

  return (
    <header className="flex items-start justify-between gap-4 pb-4 pt-3 md:pb-6 md:pt-5">
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} aria-label={`${fmtDateCz(now)} · ${fmtClock(now)}`} role="timer">
        <p className="flex items-center gap-2.5 text-sm font-medium text-zinc-400 md:text-lg">
          <span className="h-px w-5 bg-gradient-to-r from-accent/70 to-transparent md:w-8" />
          {fmtDateCz(now)}
        </p>
        <p className="mt-1 bg-gradient-to-b from-white via-zinc-100 to-zinc-500 bg-clip-text text-[2.9rem] font-extralight leading-none tracking-tight text-transparent tabular-nums md:text-[4.75rem]">
          {hm}
          <span className="ml-1.5 align-baseline text-[0.42em] font-light tracking-normal text-zinc-500">{ss}</span>
        </p>
      </motion.div>

      <div className="flex items-center gap-2 pt-1">
        {canInstall && (
          <button onClick={onInstall} className="btn !px-3.5 !py-2 text-xs">
            <Download size={14} />
            Install
          </button>
        )}
        <DayPicker viewedDate={viewedDate} today={today} isToday={isToday} onPickDay={onPickDay} onToday={onToday} />
        <motion.button whileTap={{ scale: 0.9, rotate: 30 }} whileHover={{ rotate: 45 }} onClick={() => onOpenSettings()} aria-label="Open settings" className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-zinc-900/80 text-zinc-300 transition-colors hover:bg-white/10 md:bg-white/[0.05] md:backdrop-blur-xl">
          <Settings2 size={18} />
        </motion.button>
      </div>
    </header>
  )
}
