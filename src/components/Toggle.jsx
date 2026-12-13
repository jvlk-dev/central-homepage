import { motion } from 'framer-motion'

export default function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${checked ? 'border-accent/40 bg-accent/30' : 'border-white/10 bg-white/[0.06]'}`}>
      <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} className={`absolute top-0.5 h-[18px] w-[18px] rounded-full ${checked ? 'right-0.5 bg-indigo-100' : 'left-0.5 bg-zinc-400'}`} />
    </button>
  )
}
