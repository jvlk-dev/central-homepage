// Dependency-free PNG icon generator. Run: npm run icons
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const OUT = new URL('../public/icons/', import.meta.url)
mkdirSync(OUT, { recursive: true })

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
const encodePng = (size, rgba) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const BG = [9, 10, 15]
const A = [154, 168, 245]
const B = [134, 201, 173]

// Returns [r,g,b,a] for a point in unit space (0..1).
function sample(u, v, maskable) {
  const dx = u - 0.5
  const dy = v - 0.5
  const r = Math.hypot(dx, dy)

  // Rounded-square silhouette for "any" icons; maskable ones are full-bleed.
  let alpha = 1
  if (!maskable) {
    const k = 0.22
    const qx = Math.abs(dx) - (0.5 - k)
    const qy = Math.abs(dy) - (0.5 - k)
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - k
    alpha = d > 0 ? 0 : 1
  }

  const scale = maskable ? 0.78 : 1 // keep glyph inside the maskable safe zone
  const t = Math.min(1, Math.max(0, ((dx + dy) * 0.9) / scale + 0.5))
  const accent = mix(A, B, t)

  let col = [...BG]
  col = mix(col, A, Math.max(0, 1 - r / (0.43 * scale)) ** 2 * 0.18) // ambient glow

  const ringR = 0.258 * scale
  const ringW = 0.035 * scale
  if (Math.abs(r - ringR) < ringW / 2) col = accent
  if (r < 0.07 * scale) col = accent
  return [...col, alpha * 255]
}

function render(size, maskable) {
  const SS = 3
  const buf = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0, 0]
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const [r, g, b, a] = sample((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size, maskable)
          acc[0] += r * a
          acc[1] += g * a
          acc[2] += b * a
          acc[3] += a
        }
      }
      const i = (y * size + x) * 4
      const a = acc[3]
      buf[i] = a ? acc[0] / a : 0
      buf[i + 1] = a ? acc[1] / a : 0
      buf[i + 2] = a ? acc[2] / a : 0
      buf[i + 3] = a / (SS * SS)
    }
  }
  return encodePng(size, buf)
}

const targets = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true], // iOS applies its own rounding
]
for (const [name, size, maskable] of targets) {
  writeFileSync(new URL(name, OUT), render(size, maskable))
  console.log('wrote', name)
}
