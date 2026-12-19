import { motion } from 'framer-motion'
import { CloudOff, Moon, Sun, Sunrise, Sunset } from 'lucide-react'
import { fmtLocationTime, solarState } from '../lib/solar'
import { fmtSpan } from '../lib/time'
import { describeWeather } from '../lib/weather'

// Quadratic arc across the tile; the sun rides it from sunrise to sunset.
const P0 = [12, 62]
const C = [110, -38]
const P2 = [208, 62]
const along = (t) => [0, 1].map((i) => (1 - t) ** 2 * P0[i] + 2 * (1 - t) * t * C[i] + t ** 2 * P2[i])
// Control point of the sub-curve from the start of the arc to t (de Casteljau).
const subControl = (t) => [0, 1].map((i) => P0[i] + t * (C[i] - P0[i]))

const badge = 'inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-xs text-zinc-400'

function WeatherBadge({ location, weather, status, isToday }) {
  if (isToday) {
    if (weather) {
      const { label, Icon } = describeWeather(weather.code, weather.isDay)
      return (
        <span className={badge} title={`High ${weather.high}° · Low ${weather.low}° · Wind ${weather.wind} km/h`}>
          <Icon size={13} className="text-mist" />
          {location.name} · {weather.temp}°C · {label}
        </span>
      )
    }
    if (status === 'error') {
      return (
        <span className={badge}>
          <CloudOff size={13} className="text-zinc-500" />
          Weather unavailable
        </span>
      )
    }
    return <span className={`${badge} animate-pulse`}>Loading weather…</span>
  }
  if (status === 'loading') return <span className={`${badge} animate-pulse`}>Loading weather record…</span>
  if (weather) {
    const { label, Icon } = describeWeather(weather.code, weather.isDay ?? true)
    return (
      <span className={badge} title={`Recorded high ${weather.high}° · low ${weather.low}° · wind ${weather.wind} km/h`}>
        <Icon size={13} className="text-mist" />
        {location.name} · {weather.high}° / {weather.low}° · {label}
      </span>
    )
  }
  return (
    <span className={badge}>
      <CloudOff size={13} className="text-zinc-500" />
      No weather record
    </span>
  )
}

/** Day/night indicator from the location's real sunrise and sunset + a live or historical weather badge. */
export default function SolarWeather({ now, location, weather: { weather, status }, isToday = true }) {
  const s = solarState(now, location)
  const [x, y] = along(s.isDay ? s.progress : 0.5)
  const Orb = s.isDay ? Sun : Moon
  const until = fmtSpan(s.nextChange - now)

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm text-zinc-300">
          <Orb size={15} className={s.isDay ? 'text-gold' : 'text-accent'} />
          {s.isDay ? 'Daylight' : 'Night'} in {location.name}
        </p>
        <WeatherBadge location={location} weather={weather} status={status} isToday={isToday} />
      </div>

      <svg viewBox="0 0 220 70" className="mt-2 h-20 w-full" aria-hidden>
        <defs>
          <linearGradient id="arc" x1="0" x2="1">
            <stop offset="0" stopColor="#e2bd7c" stopOpacity="0.15" />
            <stop offset="0.5" stopColor="#e2bd7c" stopOpacity="0.55" />
            <stop offset="1" stopColor="#e2bd7c" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        <line x1="2" x2="218" y1="62" y2="62" stroke="white" strokeOpacity="0.1" />
        <path d={`M${P0} Q${C} ${P2}`} fill="none" stroke={s.isDay ? 'url(#arc)' : 'rgba(255,255,255,0.12)'} strokeWidth="1.5" strokeDasharray={s.isDay ? undefined : '3 4'} />
        {s.isDay && <path d={`M${P0} Q${subControl(s.progress)} ${along(s.progress)}`} fill="none" stroke="#e2bd7c" strokeOpacity="0.8" strokeWidth="2" strokeLinecap="round" />}
        <motion.circle initial={false} animate={{ cx: x, cy: y }} transition={{ type: 'spring', stiffness: 60, damping: 18 }} r="9" fill={s.isDay ? '#e2bd7c' : '#9aa8f5'} fillOpacity="0.18" />
        <motion.circle initial={false} animate={{ cx: x, cy: y }} transition={{ type: 'spring', stiffness: 60, damping: 18 }} r="4.5" fill={s.isDay ? '#e2bd7c' : '#c9d0fa'} />
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs tabular-nums text-zinc-500">
        <span className="flex items-center gap-1.5">
          <Sunrise size={13} /> {fmtLocationTime(s.sunrise, location.tz)}
        </span>
        <span className="text-zinc-400">
          {s.isDay ? 'Sunset' : 'Sunrise'} in {until}
        </span>
        <span className="flex items-center gap-1.5">
          <Sunset size={13} /> {fmtLocationTime(s.sunset, location.tz)}
        </span>
      </div>
    </div>
  )
}
