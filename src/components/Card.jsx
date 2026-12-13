import { motion } from 'framer-motion'

/** Bento tile: staggered entrance + gentle hover lift. */
export default function Card({ children, className = '', delay = 0, hover = true, as = 'section', ...rest }) {
  const Tag = motion[as]
  return (
    <Tag
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={hover ? { y: -2 } : undefined}
      className={`glass ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function CardHeader({ icon: Icon, title, right }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className="grid h-8 w-8 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.04] text-zinc-300">
            <Icon size={15} strokeWidth={1.75} />
          </span>
        )}
        <h2 className="text-sm font-medium tracking-wide text-zinc-200">{title}</h2>
      </div>
      {right}
    </div>
  )
}
