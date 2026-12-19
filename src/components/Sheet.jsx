import { useEffect } from 'react'
import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { X } from 'lucide-react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { isPrimaryPointer } from '../lib/mouse'

let bodyScrollLocks = 0
let savedBodyOverflow = ''
let savedRootOverflow = ''

/** Prevents the page behind a modal sheet from scrolling, including with stacked sheets. */
function useBodyScrollLock(locked) {
  useEffect(() => {
    if (!locked) return undefined
    if (bodyScrollLocks === 0) {
      savedBodyOverflow = document.body.style.overflow
      savedRootOverflow = document.documentElement.style.overflow
      document.body.style.overflow = 'hidden'
      document.documentElement.style.overflow = 'hidden'
    }
    bodyScrollLocks += 1
    return () => {
      bodyScrollLocks -= 1
      if (bodyScrollLocks === 0) {
        document.body.style.overflow = savedBodyOverflow
        document.documentElement.style.overflow = savedRootOverflow
      }
    }
  }, [locked])
}

/**
 * Slide-over on desktop, draggable bottom sheet on mobile.
 */
export default function Sheet({ open, onClose, title, subtitle, children, footer, panelClassName = '', bodyClassName = '' }) {
  const desktop = useMediaQuery('(min-width: 768px)')
  const controls = useDragControls()
  useBodyScrollLock(open)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const hidden = desktop ? { x: '100%' } : { y: '100%' }
  const shown = desktop ? { x: 0 } : { y: 0 }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            key="scrim"
            className="absolute inset-0 bg-black/60 md:backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.aside
            key="panel"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={hidden}
            animate={shown}
            exit={hidden}
            transition={{ type: 'spring', damping: 34, stiffness: 320 }}
            drag={desktop ? false : 'y'}
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => (info.offset.y > 110 || info.velocity.y > 600) && onClose()}
            className={`absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col rounded-t-[28px] border border-white/10 bg-ink-800/95 shadow-2xl md:inset-y-0 md:backdrop-blur-2xl md:left-auto md:right-0 md:max-h-none md:w-[480px] md:rounded-l-[28px] md:rounded-tr-none ${panelClassName}`}
          >
            <div className="flex cursor-grab touch-none justify-center pb-1 pt-3 active:cursor-grabbing md:hidden" onPointerDown={(e) => isPrimaryPointer(e) && controls.start(e)}>
              <span className="h-1 w-10 rounded-full bg-white/20" />
            </div>
            <header className="flex items-start justify-between gap-4 px-6 pb-4 pt-3 md:pt-6">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-zinc-50">{title}</h2>
                {subtitle && <p className="mt-0.5 text-sm text-zinc-500">{subtitle}</p>}
              </div>
              <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100">
                <X size={16} />
              </button>
            </header>
            <div className={bodyClassName || 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6'}>{children}</div>
            {footer && <footer className="border-t border-white/[0.06] px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</footer>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
