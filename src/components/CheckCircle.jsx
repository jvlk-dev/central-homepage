import { motion } from 'framer-motion'

/** Round checkbox whose tick draws itself. */
export default function CheckCircle({ checked, onChange, label, size = 22, tone = '#86c9ad' }) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      whileTap={{ scale: 0.82 }}
      animate={{
        backgroundColor: checked ? tone : 'rgba(255,255,255,0)',
        borderColor: checked ? tone : 'rgba(255,255,255,0.22)',
      }}
      transition={{ duration: 0.25 }}
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center rounded-full border"
    >
      <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill="none" stroke="#090a0f" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        />
      </svg>
    </motion.button>
  )
}
