import { useImageStatus } from '../hooks/useImageStatus'
import { useMediaQuery } from '../hooks/useMediaQuery'

/** Ambient gradient base + optional user image with adjustable blur and darkness. */
export default function Background({ url, mobileUrl, blur, darkness }) {
  const mobile = useMediaQuery('(max-width: 767px)')
  const imageUrl = mobile && mobileUrl ? mobileUrl : url
  const status = useImageStatus(imageUrl)
  const showImage = status === 'loaded'
  const imageBlur = mobile ? Math.min(Number(blur) || 0, 2) : Number(blur) || 0

  return (
    <div
      className="ambient-backdrop bg-ink-950"
      style={{ position: 'fixed', inset: 0, zIndex: -1, transform: 'translateZ(0)', willChange: 'transform', pointerEvents: 'none' }}
      aria-hidden
    >
      {/* ambient light */}
      <div className="absolute -left-[10%] -top-[20%] h-[60vmax] w-[60vmax] animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(110,124,220,0.16),transparent)]" />
      <div className="absolute -bottom-[25%] -right-[15%] h-[55vmax] w-[55vmax] animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(90,170,150,0.10),transparent)] [animation-delay:-9s]" />

      <div
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-1000"
        style={{
          backgroundImage: showImage ? `url("${imageUrl}")` : undefined,
          opacity: showImage ? 1 : 0,
          filter: imageBlur ? `blur(${imageBlur}px)` : undefined,
          transform: 'translateZ(0) scale(1.08)', // own compositor layer, hides blurred edges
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
