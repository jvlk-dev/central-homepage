import { AnimatePresence, motion } from 'framer-motion'
import { CircleCheck } from 'lucide-react'

export default function Toasts({ toasts }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-2xl border border-white/10 bg-ink-700/95 px-4 py-3 shadow-glass md:bg-ink-700/90 md:backdrop-blur-xl"
          >
            <CircleCheck size={16} className="mt-0.5 shrink-0 text-sage" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-100">{t.title}</p>
              {t.body && <p className="mt-0.5 line-clamp-2 text-xs text-zinc-400">{t.body}</p>}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
