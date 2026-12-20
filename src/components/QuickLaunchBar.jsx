import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { AppIcon } from '../lib/icons'

const FALLBACK = '#d4d7e0'
const tint = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, transparent)`

/** Horizontal, scrollable launcher rendered entirely from the `apps` state. */
export default function QuickLaunchBar({ apps, onOpen, onManage, tone }) {
  return (
    <motion.nav
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Quick launch"
      className={`glass !rounded-[28px] p-2.5 md:p-3 ${tone?.card ?? ''}`}
    >
      <ul className="no-scrollbar flex snap-x snap-mandatory items-stretch gap-1.5 overflow-x-auto overscroll-x-contain scroll-px-2 md:gap-2">
        {apps.map((app) => {
          const color = app.color || FALLBACK
          return (
            <li key={app.id} className="snap-start">
              <motion.button
                type="button"
                onClick={() => onOpen(app)}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                aria-label={`Open ${app.title}`}
                style={{ '--c': color }}
                className="group flex w-[5.25rem] flex-col items-center gap-2 rounded-2xl px-2 py-2.5 transition-[box-shadow,background-color] duration-300 hover:bg-white/[0.04] hover:shadow-[0_14px_30px_-18px_var(--c)] md:w-28"
              >
                <span
                  style={{ backgroundColor: tint(color, 13), borderColor: tint(color, 28), color }}
                  className="grid h-12 w-12 place-items-center rounded-2xl border transition-transform duration-300 group-hover:scale-105 md:h-[3.25rem] md:w-[3.25rem]"
                >
                  <AppIcon name={app.icon} size={22} strokeWidth={1.6} />
                </span>
                <span className="w-full truncate text-center text-xs text-zinc-400 transition-colors group-hover:text-zinc-100">{app.title}</span>
              </motion.button>
            </li>
          )
        })}

        <li className="snap-start">
          <motion.button
            type="button"
            onClick={onManage}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.94 }}
            aria-label="Add or edit apps"
            className="group flex w-[5.25rem] flex-col items-center gap-2 rounded-2xl px-2 py-2.5 hover:bg-white/[0.04] md:w-28"
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-dashed border-white/15 text-zinc-500 transition-colors group-hover:border-white/30 group-hover:text-zinc-200 md:h-[3.25rem] md:w-[3.25rem]">
              <Plus size={20} strokeWidth={1.6} />
            </span>
            <span className="text-xs text-zinc-600 group-hover:text-zinc-400">{apps.length ? 'Edit' : 'Add app'}</span>
          </motion.button>
        </li>
      </ul>
    </motion.nav>
  )
}
