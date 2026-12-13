import { useImageStatus } from '../hooks/useImageStatus'

/** Ambient gradient base + optional user image with adjustable blur and darkness. */
export default function Background({ url, blur, darkness }) {
  const status = useImageStatus(url)
  const showImage = status === 'loaded'

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink-950" aria-hidden>
      {/* ambient light */}
      <div className="absolute -left-[10%] -top-[20%] h-[60vmax] w-[60vmax] animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(110,124,220,0.16),transparent)]" />
      <div className="absolute -bottom-[25%] -right-[15%] h-[55vmax] w-[55vmax] animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(90,170,150,0.10),transparent)] [animation-delay:-9s]" />

      <div
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-1000"
        style={{
          backgroundImage: showImage ? `url("${url}")` : undefined,
          opacity: showImage ? 1 : 0,
          filter: `blur(${blur}px)`,
          transform: 'scale(1.08)', // hide blurred edges
        }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{ backgroundColor: '#090a0f', opacity: showImage ? darkness / 100 : 0 }}
      />
      {/* subtle vignette keeps cards legible on any image */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(9,10,15,0.65)_100%)]" />
    </div>
  )
}
