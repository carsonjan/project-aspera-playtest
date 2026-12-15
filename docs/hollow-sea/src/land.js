import { Batch, rgb, blend, tint, tau } from './geometry.js'
import {
  ground,
  heights,
  distances,
  noise,
  step,
  cols,
  rows,
  left,
  south,
  tunnel,
  clamp,
  mix,
  smooth,
  random,
  pathDistance,
} from './world.js'

const slate = rgb(0x28233b),
  stone = rgb(0x514059),
  clay = rgb(0xc36852)
const soil = rgb(0x924054),
  dune = rgb(0xf2b177),
  ice = rgb(0x68aeb2)
export function terrain(scene, material) {
  const batch = new Batch()
  const ids = new Int32Array(heights.length).fill(-1)
  function vertex(i) {
    if (ids[i] >= 0) return ids[i]
    const y = heights[i],
      d = distances[i]
    const x = left + (i % cols) * step,
      z = south + Math.floor(i / cols) * step
    const dx = (heights[i + 1] - heights[i - 1]) / (step * 2)
    const dz = (heights[i + cols] - heights[i - cols]) / (step * 2)
    const ny = 1 / Math.hypot(dx, 1, dz)
    let shadow = 0
    for (let j = 1; j < 42; j += 1 + Math.floor(j * 0.2)) {
      const delta = (heights[i + j * cols + Math.round(j * 0.36)] - y) / (j * step)
      shadow = Math.max(shadow, smooth(0.29, 0.57, delta))
    }
    const light = clamp(0.48 + (0.25 - dx * 0.42 - dz) * ny * 0.85) * (1 - 0.72 * shadow)
    const patch = noise(x * 0.067, z * 0.067) + 0.32 * noise(x * 0.37, z * 0.37)
    const path =
      1 -
      smooth(1.05, 3.7, Math.min(d, Math.hypot(x - 1, Math.max(0, z - 22), Math.min(z, 0))) + patch * 1.42)
    let c = blend(soil, clay, 0.5 + 0.48 * patch)
    c = blend(c, dune, 0.16 + 0.74 * path)
    c = blend(blend(stone, slate, 0.6 - 0.35 * patch), c, smooth(0.52, 0.94, ny))
    c = blend(ice, c, smooth(1.5, 4, y))
    c = blend(slate, tint(c, 1.21), 0.29 + light * 0.75)
    const frost = smooth(65, 104, y + patch * 15)
    c = blend(
      c,
      blend(rgb(0x313452), rgb(0x91b8c9), 0.27 + light * 0.54 + path * 0.17),
      frost * smooth(0.52, 0.94, ny)
    )
    if (z < -26)
      c = blend(
        c,
        blend(rgb(0x112437), rgb(0x448085), 0.22 + path * 0.47 + 0.19 * patch),
        smooth(-26, -50, z)
      )
    return (ids[i] = batch.vertex([x, y, z], c))
  }
  for (let j = 1; j < rows - 2; j++)
    for (let k = 1; k < cols - 2; k++) {
      const i = j * cols + k
      if (Math.max(heights[i], heights[i + 1], heights[i + cols], heights[i + cols + 1]) < -2) continue
      const a = vertex(i),
        b = vertex(i + 1),
        c = vertex(i + cols),
        d = vertex(i + cols + 1)
      batch.indices.push(a, b, c, c, b, d)
    }
  batch.add(scene, material)
}

// Irregular rings give each outcrop a continuous silhouette and chipped facets.
export function rock(batch, rand, x, y, z, r, h, lean = 0, base = stone, tip = clay, spire = false) {
  const sides = spire ? 9 : 6,
    phase = rand() * tau,
    aspect = 0.58 + rand() * 0.49
  const radii = Array.from({ length: sides }, () => 0.68 + rand() * 0.48)
  const rings = spire
    ? [
        [0, 1.2],
        [0.31, 0.92],
        [0.69, 0.66],
        [0.91, 0.44],
        [1, 0.27],
      ]
    : [
        [0, 1],
        [0.55, 0.93],
        [0.91, 0.57],
        [1, 0.23],
      ]
  let previous
  for (const [t, w] of rings) {
    const ring = radii.map((scale, i) => {
      const a = phase + (tau * i) / sides,
        width = r * w * scale * (0.89 + rand() * 0.23)
      return [
        x + lean * t + width * Math.cos(a),
        y + h * (t + (rand() - 0.48) * (t === 1 ? 0.035 : 0.13)),
        z + aspect * width * Math.sin(a),
      ]
    })
    if (previous)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides,
          a = phase + (tau * (i + 0.5)) / sides
        const light = clamp((Math.sin(a) + Math.cos(a) * 0.5) * 0.86 + (1 - w) * 0.38)
        let c = blend(base, tip, light * (0.48 + 0.52 * t))
        c = tint(c, (0.69 + 0.32 * t) * (0.83 + 0.34 * rand()))
        batch.tri(previous[i], previous[j], ring[i], c)
        batch.tri(ring[i], ring[j], previous[j], tint(c, 0.87 + rand() * 0.28))
      }
    previous = ring
  }
  for (let i = 1; i < sides - 1; i++) batch.tri(previous[0], previous[i], previous[i + 1], tip)
}

function cavern(batch, rand) {
  let prior
  for (let z = -159; z <= -27; z += 3) {
    const { x, width } = tunnel(z),
      y = ground(x, z)
    const cross = []
    for (let j = 0; j <= 16; j++) {
      const a = (j * Math.PI) / 16
      const f = width * (1.02 + rand() * 0.17)
      const edge = j === 0 || j === 16
      cross.push([x + f * Math.cos(a), y + (edge ? -9 : Math.sin(a) * (0.74 * f + 4) + rand() * 1.1), z])
    }
    if (!prior) {
      for (let j = 0; j < 16; j++) batch.tri(cross[j], cross[j + 1], [x, y - 9, z], slate)
    } else
      for (let j = 0; j < 16; j++) {
        const s = 0.4 + 0.23 * Math.sin(j * 0.7) + 0.34 * rand()
        const c = blend(rgb(0x0a1326), rgb(0x244756), s)
        batch.tri(cross[j], cross[j + 1], prior[j], c)
        batch.tri(prior[j], prior[j + 1], cross[j + 1], tint(c, 0.75 + rand() * 0.52))
      }
    prior = cross
  }
  for (let z = -156; z < -25; z += 6) {
    const { x, width } = tunnel(z)
    for (const i of [-1, 1])
      rock(
        batch,
        rand,
        x + i * (width + 9),
        ground(x, z) - 8,
        z,
        11,
        22 + 12 * rand(),
        -i * 4,
        slate,
        stone,
        true
      )
  }
}

function mountains(batch, rand) {
  for (let j = 0; j < 3; j++) {
    let prev
    for (let i = 0; i <= 512; i++) {
      const a = (i * tau) / 512,
        x = Math.sin(a),
        z = Math.cos(a)
      const r = 590 + 185 * j + 55 * noise(x * 9, z * 9) + 152 * smooth(0.47, 1, z)
      const h = Math.max(
        38,
        98 + 46 * j + 79 * noise(x * 7 + j, z * 7) + 35 * noise(x * 28, z * 28) + rand() * 14
      )
      const low = [x * r, -26, 370 + z * r * 1.21]
      const high = [x * r, h, 370 + z * r * 1.21]
      const mid = [x * (r - 58), h * 0.65, 370 + z * (r - 58) * 1.21]
      if (prev) {
        const c = blend(rgb(0x473754), rgb(0xad6b6a), 0.23 + 0.16 * noise(x * 15, z * 15) + rand() * 0.12)
        batch.quad(prev[0], low, mid, prev[1], slate, c)
        batch.tri(prev[1], mid, high, c)
        batch.tri(prev[1], prev[2], high, tint(c, 1.25))
      }
      prev = [low, mid, high]
    }
  }
}

export function geology(scene, material, solids) {
  const rand = random(7)
  const b = new Batch()
  mountains(b, rand)
  cavern(b, rand)
  // Basalt fins frame the sea, with two ribs of a collapsed arch at the turn.
  for (const [x, z, r, h, lean] of [
    [-97, 88, 31, 110, 21],
    [-121, 93, 14, 72, 9],
    [-120, 49, 19, 46, 11],
    [166, 102, 31, 145, -29],
    [138, 111, 16, 73, -8],
    [-197, 220, 44, 155, 30],
    [133, 274, 24, 93, 14],
    [143, 234, 15, 53, 6],
    [-34, 346, 24, 90, 23],
    [-88, 353, 20, 74, 12],
    [-194, 486, 41, 138, 21],
    [215, 536, 24, 136, 5],
    [65, 673, 30, 106, -8],
    [-198, 680, 24, 148, 2],
    [-170, 833, 48, 170, 30],
    [147, 866, 26, 223, -23],
    [175, 869, 19, 173, -13],
    [-47, 863, 15, 174, 8],
  ]) {
    rock(b, rand, x, -12, z, r, h, lean, slate, clay, true)
    for (let j = 0; j < 8; j++) {
      const q = x + (rand() - 0.5) * r * 3.5,
        s = z + (rand() - 0.5) * r * 2.7
      if (pathDistance(q, s) > r * 0.85 + 10)
        rock(
          b,
          rand,
          q,
          -10,
          s,
          r * (0.3 + rand() * 0.5),
          h * (0.18 + rand() * 0.5),
          lean * 0.35,
          slate,
          stone,
          true
        )
    }
  }
  for (const k of [-1, 1]) {
    const x = 16 + k * 32,
      z = 412 + k * 19
    rock(b, rand, x, -8, z, 19, 117, -k * 13, slate, clay, true)
    rock(b, rand, x + k * 13, -9, z - 1, 12, 99, -k * 11, slate, clay, true)
    solids.push({ x, z, r: 13 })
  }
  for (let i = -5; i <= 5; i++) {
    rock(b, rand, 16 + 4.7 * i, 91 - i * i * 0.94, 412 + 2.65 * i, 9, 16 + rand() * 8, i * -1.2, slate, clay)
  }
  for (let i = 0; i < 270; i++) {
    const x = (rand() - 0.5) * 620,
      z = rand() * 1040 - 120
    if (ground(x, z) > -10 || pathDistance(x, z) < 52) continue
    const r = 3 + rand() ** 2 * 19
    rock(b, rand, x, -10, z, r, 11 + r * (0.5 + rand() * 2), r * 0.4, slate, stone, true)
  }
  b.add(scene, material)
}
