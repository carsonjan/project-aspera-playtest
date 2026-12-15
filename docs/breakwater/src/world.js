// Map coordinates are metres east, north, elevation, shelf radius.
export const approach = [
  [-16, -145, 8, 35],
  [-15, -119, 10, 38],
  [7, -90, 14, 42],
  [10, -68, 18, 40],
  [-5, -39, 26, 52],
  [-4, -14, 39, 45],
  [0, 0, 42, 38],
  [24, 29, 38, 32],
  [76, 43, 31, 36],
  [99, 78, 23, 53],
  [68, 125, 12, 56],
  [40, 146, 9, 41],
  [36, 174, 10, 27],
]
export const flats = [
  [36, 174, 10, 27],
  [-3, 157, 5, 25],
  [-45, 174, 2.7, 30],
  [-72, 197, 0.42, 15],
  [-95, 220, 0.38, 13],
  [-103, 239, 3.6, 26],
  [-88, 259, 0.36, 13],
  [-59, 278, 0.35, 14],
  [-37, 292, 4, 25],
  [3, 300, 8, 36],
  [39, 282, 13, 30],
]
export const arch = [
  [39, 282, 13, 30],
  [68, 313, 17, 38],
  [73, 346, 24, 52],
  [48, 389, 31, 54],
  [12, 414, 36, 47],
  [-12, 446, 42, 48],
  [0, 479, 48, 26],
]
export const ridge = [
  [0, 479, 48, 26],
  [46, 461, 42, 34],
  [107, 471, 35, 36],
  [153, 508, 48, 37],
  [164, 542, 57, 34],
  [139, 579, 68, 31],
  [88, 606, 81, 40],
  [36, 595, 82, 41],
  [-28, 574, 74, 31],
]
export const summit = [
  [-28, 574, 74, 31],
  [-78, 590, 74, 41],
  [-125, 632, 85, 43],
  [-126, 675, 94, 42],
  [-95, 694, 99, 38],
  [-53, 691, 91, 30],
  [-14, 717, 89, 45],
  [4, 752, 98, 41],
  [-4, 790, 116, 46],
  [17, 817, 124, 38],
]
export const trails = [approach, flats, arch, ridge, summit]
// Tower positions and suspension heights above each bank.
export const lines = [
  [
    [36, 174, 5.4],
    [39, 282, 8.4],
  ],
  [
    [0, 479, 5.4],
    [-28, 574, 14.4],
  ],
]
export const posts = [
  [1, 22],
  [16, 416],
  [20, 817],
]
export const chimes = [
  [-103, 239],
  [-119, 518],
  [-79, 818],
]
export const clamp = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, t) => {
  t = clamp((t - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
const rng = random(884)
const values = Float32Array.from({ length: 65536 }, () => rng() * 2 - 1)
const lattice = (x, z) => values[(x & 255) + ((z & 255) << 8)]
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z)
  const u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j)
  return mix(mix(lattice(i, j), lattice(i + 1, j), u), mix(lattice(i, j + 1), lattice(i + 1, j + 1), u), v)
}

export const step = 2,
  left = -320,
  south = -224,
  cols = 321,
  rows = 609
const segments = trails.flatMap((path) =>
  path.slice(1).map((b, i) => {
    const a = path[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1]
    return { a, b, dx, dz, len2: dx * dx + dz * dz }
  })
)
export const heights = new Float32Array(cols * rows)
export const distances = new Float32Array(cols * rows)
export function makeMap() {
  for (let i = 0; i < heights.length; i++) {
    const x = left + (i % cols) * step,
      z = south + Math.floor(i / cols) * step
    let d2 = Infinity,
      level = 0,
      width = 0
    for (const { a, b, dx, dz, len2 } of segments) {
      const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / len2)
      const r2 = (x - a[0] - dx * t) ** 2 + (z - a[1] - dz * t) ** 2
      if (r2 >= d2) continue
      d2 = r2
      level = mix(a[2], b[2], t)
      width = mix(a[3], b[3], t)
    }
    const d = (distances[i] = Math.sqrt(d2))
    if (d > 95) {
      heights[i] = -16
      continue
    }
    const h = smooth(1, 10, level)
    const hills = 13 * noise(x / 36, z / 38) + 4 * noise(x / 13, z / 13) + 1.5 * noise(x / 6, z / 5)
    const edge = d / width + smooth(5, 25, d) * (0.23 * noise(x / 26, z / 26) + 0.09 * noise(x / 7, z / 7))
    const shelf = level + hills * smooth(3, 32, d) * h + noise(x / 6, z / 6) * (0.04 + 0.36 * h)
    heights[i] = mix(shelf, -16, smooth(0.64, 1.34, edge))
  }
}

// Sample the same diagonal as the rendered triangles.
export function sample(grid, x, z) {
  const u = clamp((x - left) / step, 0, cols - 1.001),
    v = clamp((z - south) / step, 0, rows - 1.001)
  const i = Math.floor(u),
    j = Math.floor(v),
    k = i + j * cols
  const a = u - i,
    b = v - j
  return a + b < 1
    ? grid[k] + (grid[k + 1] - grid[k]) * a + (grid[k + cols] - grid[k]) * b
    : grid[k + cols + 1] +
        (grid[k + cols] - grid[k + cols + 1]) * (1 - a) +
        (grid[k + 1] - grid[k + cols + 1]) * (1 - b)
}
export const ground = (x, z) => sample(heights, x, z)
export function stackTop(x, z, solids) {
  let y = -Infinity
  for (const obj of solids) {
    if (obj.surface && (x - obj.x) ** 2 + (z - obj.z) ** 2 <= obj.r ** 2) y = Math.max(y, obj.surface(x, z))
  }
  return y
}
export const pathDistance = (x, z) => sample(distances, x, z)

export function tunnel(z) {
  const i = approach.findIndex((p) => p[1] >= z)
  const b = approach[Math.max(0, i)],
    a = approach[Math.max(0, i - 1)]
  const x = a === b ? a[0] : mix(a[0], b[0], (z - a[1]) / (b[1] - a[1]))
  const width = 8 + 2.5 * Math.sin(z * 0.11) + 5 * smooth(-100, -113, z)
  return { x, width }
}
export const tide = (t) => 0.41 + 1.07 * Math.cos((2 * Math.PI * t) / 54)
export const dist = (p, [x, z]) => Math.hypot(p.x - x, p.z - z)
export const anchorHeight = (end) => ground(...end) + end[2]
export function cableHeight(a, b, t) {
  return mix(anchorHeight(a), anchorHeight(b), t) - 2.3 * Math.sin(t * Math.PI)
}
