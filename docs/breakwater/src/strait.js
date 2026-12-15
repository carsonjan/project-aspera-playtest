// Local metres east, up and north. Each landing field is tangent to a globe.
import { Vector3 } from 'three'
import { clamp, mix, noise, smooth } from './world.js'

export const passage = 27000
export const worlds = [
  { name: 'Lysara', radius: 10200, tilt: 0.46 },
  { name: 'Vesper', radius: 4300, tilt: -0.57 },
]

export function across(v, from, point = true) {
  const a = worlds[from].tilt - worlds[1 - from].tilt
  const b = worlds[1 - from].tilt
  const offset = point ? (from ? passage : -passage) : 0
  return new Vector3(
    v.x,
    v.y * Math.cos(a) - v.z * Math.sin(a) + offset * Math.sin(b),
    v.y * Math.sin(a) + v.z * Math.cos(a) + offset * Math.cos(b)
  )
}

export const port = { name: 'Crown Port', x: 0, z: 0 }
export const cove = { name: 'South Cove', x: 62, z: -186 }
export const spur = { name: 'Split Spur', x: 34, z: -82 }
export const summit = { name: 'Kite Ridge', x: -64, z: 222 }
export const recorder = { name: 'Weather kite', x: -89, z: 222 }
export const thermal = { name: 'Hot springs', x: 0, z: -20 }
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const sq = (x) => x * x
const bell = (x, z) => Math.exp(-x * x - z * z)

export function shape(moon, x, z) {
  const r = Math.hypot(x, z)
  const rough = noise(x / 47, z / 45) * 8 + noise(x / 16, z / 17) * 3 + noise(x / 6, z / 5) * 1.1
  if (!moon) {
    const coast = Math.hypot((x + 14) / 1.65, z + 17) + rough * 2
    const islands = 112 * noise(x / 97, z / 117) + rough * 2 - 53
    return mix(27, mix(32 + rough, islands, smooth(51, 103, coast)), smooth(24, 54, r))
  }
  const wall = smooth(100, 275, Math.abs(x + 31 * Math.sin(z / 57)))
  const rim = smooth(245, 380, Math.abs(z))
  const mountains = (wall + rim) * Math.max(4, 70 + noise(x / 82, z / 78) * 83 + rough * 3)
  let y = 13 + mountains + rough
  y += 92 * bell((x + 68) / 91, (z - 226) / 68) + 62 * bell((x - 24) / 40, (z - 181) / 36)
  y += 38 * bell((x + 64) / 22, (z + 118) / 40) + 23 * bell((x - 22) / 22, (z + 122) / 23)
  y += 24 * bell((x - 99) / 25, (z + 51) / 32) + 19 * bell((x + 20) / 26, (z + 74) / 19)
  // Two terraces around the mineral seam, with different approaches.
  y = mix(16 + 0.012 * x + 0.14 * noise(x / 5, z / 7) + 4 * smooth(-9, 10, z), y, smooth(48, 75, r))
  y += 6 * bell((x - 9) / 17, z / 5) + 4 * bell((x + 29) / 14, (z - 7) / 7)
  for (const [site, h, size] of [
    [cove, 9, 29],
    [spur, 26, 16],
    [summit, 103, 29],
  ])
    y = mix(h, y, smooth(size, size + 26, Math.hypot(x - site.x, z - site.z)))
  return y
}

// The displayed grid and collision sampler use the same triangle diagonal.
const step = 2,
  half = 400,
  count = (2 * half) / step + 1
export const maps = worlds.map((_, moon) =>
  Float32Array.from({ length: count * count }, (_, i) =>
    shape(moon, (i % count) * step - half, Math.floor(i / count) * step - half)
  )
)
export function floor(moon, x, z) {
  if (Math.max(Math.abs(x), Math.abs(z)) >= half) return shape(moon, x, z)
  const u = (x + half) / step,
    v = (z + half) / step,
    i = Math.floor(u),
    j = Math.floor(v)
  const a = u - i,
    b = v - j,
    k = i + j * count,
    g = maps[moon]
  return a + b < 1
    ? g[k] + (g[k + 1] - g[k]) * a + (g[k + count] - g[k]) * b
    : g[k + count + 1] + (g[k + count] - g[k + count + 1]) * (1 - a) + (g[k + 1] - g[k + count + 1]) * (1 - b)
}
export const groundPoint = (moon, site, height = 0) =>
  new Vector3(site.x, floor(moon, site.x, site.z) + height, site.z)

export function slope(moon, { x, z }, size = 6) {
  const h = floor(moon, x, z)
  let max = 0
  for (const a of [-1, 0, 1])
    for (const b of [-1, 0, 1]) max = Math.max(max, Math.abs(floor(moon, x + size * a, z + size * b) - h))
  return max / size
}

export function climate(x, z) {
  const jet = (1 - smooth(47, 125, Math.abs(z))) * (1 - smooth(95, 172, Math.abs(x)))
  const ridge = smooth(110, 205, z)
  const lee = bell((x - 6) / 31, (z + 104) / 30) + bell((x - 69) / 29, (z + 59) / 32)
  return clamp(0.15 + 0.91 * jet + 0.62 * ridge - 0.51 * lee, 0.1, 1)
}

export function footprint({ wide }) {
  return wide ? { length: 47, width: 62 } : { length: 96, width: 32 }
}

export function cover(screen, x, z) {
  if (!screen) return 0
  const dx = x - screen.x,
    dz = Math.abs(z - screen.z)
  const { length, width } = footprint(screen)
  return smooth(0, 6, dx) * (1 - smooth(length - 7, length, dx)) * (1 - smooth(width / 2 - 4, width / 2, dz))
}

export function wind(p, point = p.pos, altitude = 0, peak = false) {
  if (!p.moon) return 0
  const { x, z } = point
  const gust = peak ? 1 : 0.84 + 0.16 * Math.sin(p.time * 0.81 - x * 0.025 + z * 0.014)
  const shade = Math.max(cover(p.screen, x, z), p.base ? 1 - smooth(15, 34, distance(p.base, point)) : 0)
  return (
    climate(x, z) *
    gust *
    (1 - 0.96 * shade * (1 - smooth(9, 32, altitude))) *
    (1 - smooth(55, 155, altitude))
  )
}

export function landable(moon, site) {
  if (distance(port, site) > 365) return 'Beyond survey area'
  if (!moon && floor(0, site.x, site.z) < 2) return 'Open water'
  if (slope(moon, site) > 0.31) return 'Uneven ground'
  return ''
}

export function warm({ x, z }) {
  return sq(x / 44) + sq(z / 41) <= 1
}

// Reserve room for the hull and eastward drift on the last metres of descent.
const sites = []
for (let z = -36; z <= 36; z += 4)
  for (let x = -40; x <= 40; x += 4) {
    if ([-5, 0, 6].every((dx) => warm({ x: x + dx, z }) && !landable(1, { x: x + dx, z })))
      sites.push({ x, z, name: 'Sheltered landing' })
  }
export function landingSite(screen) {
  if (!screen) return
  let result,
    best = Infinity
  for (const pt of sites) {
    const { x, z } = pt
    if (x < screen.x + 14 || cover(screen, x + 7, z + 6) < 0.98 || cover(screen, x + 7, z - 6) < 0.98)
      continue
    const cost = Math.hypot(x, z - Math.sign(screen.z || -1) * 20) + Math.abs(z - screen.z) * 1.8
    if (cost < best) {
      best = cost
      result = pt
    }
  }
  return result
}
