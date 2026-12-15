import { Batch, rgb, blend, tint, tau } from './geometry.js'
import { lines, ground, posts, trails, tunnel, mix, cableHeight } from './world.js'

const orange = rgb(0xff631f),
  dark = rgb(0x202138),
  shell = rgb(0xffe7bc)
const metal = rgb(0x596073),
  light = rgb(0xfff3a2),
  glass = rgb(0x132c43)

function pennant(b, x, y, z, size) {
  b.beam([x, y - 0.09, z], [x, y + size * 3.9, z], 0.053 * size, metal, 7, 0.027 * size)
  for (let i = 0; i < 3; i++)
    b.beam([x, y + size * (2.55 + i * 0.47), z], [x, y + size * (2.71 + i * 0.47), z], 0.042 * size, shell)
  for (const [w, h, drop] of [
    [2.42, 0.58, 0],
    [1.68, 0.14, 0.67],
  ]) {
    function edge(t, v) {
      return [
        x + t * w * size,
        y + (3.78 - drop - 0.41 * t + 0.149 * Math.sin(7 * t) - h * v * (1 - t * 0.53)) * size,
        z + Math.sin(8 * t) * 0.16 * size,
      ]
    }
    for (let i = 0; i < 24; i++) {
      const t = i / 24,
        u = (i + 1) / 24
      const c = i === 3 || i === 4 || i === 19 ? shell : orange
      const shade = tint(c, 0.9 + 0.16 * Math.cos(8 * t))
      b.tri(edge(t, 0), edge(t, 1), edge(u, 1), shade, shade, shade, t, t, u)
      b.tri(edge(t, 0), edge(u, 0), edge(u, 1), shade, shade, shade, t, u, u)
    }
  }
}

function dish(b, x, y, z, size) {
  const surface = (a, r) => {
    const v = Math.sin(a) * r,
      h = Math.cos(a) * r,
      d = r * r * 0.37
    return [
      x + size * (h * 0.8 + v * 0.34 - d * 0.45),
      y + size * (v * 0.79 + d * 0.61),
      z + size * (-h * 0.6 + v * 0.49 - d * 0.64),
    ]
  }
  const receiver = [x - 0.34 * size, y + 0.47 * size, z - 0.49 * size]
  for (let i = 0; i < 20; i++) {
    const a = (tau * i) / 20,
      next = (tau * (i + 1)) / 20
    const c = tint(i === 6 || i === 7 ? orange : shell, 0.88 + 0.12 * Math.sin(a))
    for (let j = 0; j < 3; j++) {
      const r = j / 3,
        s = (j + 1) / 3
      b.quad(surface(a, r), surface(next, r), surface(next, s), surface(a, s), tint(c, 0.71 + 0.26 * r), c)
    }
    b.beam(surface(a, 1), surface(next, 1), 0.022 * size, metal, 4)
    if (i % 5 === 0) b.beam(surface(a, 1), receiver, 0.012 * size, dark, 4)
  }
  b.beam([x, y, z], receiver, 0.08 * size, dark, 8, 0.046 * size)
  b.beam(receiver, blend(receiver, [x, y, z], 0.23), 0.115 * size, orange)
}

function station(b, x, z, final, glows, solids, shade) {
  const y = ground(x, z)
  solids.push({ x, z, r: 0.87 })
  shade(x, z, 1.85, 1.6)
  for (let j = 0; j < 27; j++) {
    const q = x - 0.13 * j,
      s = z - 0.29 * j
    shade(q, s, 0.31, 0.62, 0.54)
    if (j > 9) shade(q, s, 0.89, 1.18, 0.45)
  }
  for (let j = 0; j < 3; j++) {
    const a = (tau * j) / 3 + 0.27,
      q = x + 1.14 * Math.cos(a),
      s = z + 1.14 * Math.sin(a),
      g = ground(q, s)
    b.beam([q, g, s], [x, y + 1.38, z], 0.067, dark, 6)
    b.beam([q, g, s], blend([q, g, s], [x, y + 1.38, z], 0.6), 0.093, shell, 6)
    b.box(q, g, s, 0.32, 0.24, 0.32, dark)
    b.beam([q, g + 0.08, s], [x, y + 3.1, z], 0.013, metal, 4)
    shade(q, s, 0.4, 0.35)
  }
  b.box(x, y + 1.26, z, 1.12, 0.88, 0.87, shell)
  b.box(x, y + 1.28, z, 1.19, 0.56, 0.93, orange)
  b.box(x, y + 1.32, z - 0.49, 0.94, 0.49, 0.11, dark)
  b.box(x, y + 1.32, z - 0.56, 0.72, 0.32, 0.04, glass)
  for (let j = 0; j < 12; j++)
    b.box(x - 0.29 + 0.052 * j, y + 1.31, z - 0.59, 0.024, 0.04 + 0.15 * Math.sin(j * 0.76) ** 6, 0.02, light)
  b.beam([x, y + 1.68, z], [x, y + 3.19, z], 0.112, metal)
  b.beam([x, y + 1.74, z], [x, y + 2.55, z], 0.17, shell)
  b.beam([x, y + 1.94, z], [x, y + 2.21, z], 0.18, orange)
  dish(b, x, y + 3.05, z, 1.03)
  pennant(b, x + 0.66, y, z + 0.47, 1.56)
  b.beam([x - 0.41, y + 1.62, z], [x - 0.41, y + 4.2, z], 0.029, metal, 5)
  b.beam([x - 0.41, y + 4.12, z], [x - 0.41, y + 4.3, z], 0.067, light)
  glows.push([x - 0.41, y + 4.28, z, 2.8], [x, y + 1.34, z - 0.65, 0.57])
  for (const j of [0, 1]) {
    const q = x + 1.5 + j * 0.54,
      s = z - 0.7 + j * 0.85,
      h = ground(q, s)
    b.box(q, h + 0.21, s, 0.72, 0.54, 0.56, orange)
    b.box(q, h + 0.46, s, 0.77, 0.09, 0.61, shell)
    for (const k of [-1, 1]) b.box(q + k * 0.25, h + 0.24, s, 0.067, 0.56, 0.62, dark)
    shade(q, s, 0.82, 0.68)
  }
  if (final) {
    const q = x - 9,
      s = z + 6
    b.beam([q, ground(q, s) - 2, s], [q, y + 10, s], 1.4, metal, 8, 0.75)
    for (let j = 0; j < 4; j++) b.beam([q, y + 6 + j, s], [q, y + 6.5 + j, s], 1.15, j % 2 ? orange : shell)
    dish(b, q, y + 11, s, 7)
    solids.push({ x: q, z: s, r: 1.8 })
    shade(q, s, 5, 4)
  }
}

function anchor(b, x, z, glows, shade, solids) {
  const y = ground(x, z)
  for (const side of [-1, 1]) {
    const q = x + side * 1.75
    solids.push({ x: x + side * 1.48, z, r: 0.37, top: y + 2.6 })
    b.beam([q, y - 1, z], [x + side * 0.48, y + 5.3, z], 0.15, metal)
    b.beam([q, y - 0.9, z], [x + side * 1.2, y + 2.2, z], 0.22, orange)
    b.box(q, y - 0.25, z, 0.65, 1.1, 0.82, dark)
    b.box(x + side * 1.24, y + 1.72, z, 0.42, 0.18, 0.47, light)
    shade(q, z, 0.9, 0.9)
  }
  b.box(x, y + 5.3, z, 1.83, 0.35, 0.55, shell)
  b.box(x, y + 5.42, z, 1.03, 0.65, 0.64, orange)
  b.beam([x, y + 5.73, z], [x, y + 6.13, z], 0.12, light)
  glows.push([x, y + 6, z, 2.6])
}

export function stations(scene, mat, glows, solids, shade) {
  const b = new Batch()
  posts.forEach(([x, z], i) => station(b, x, z, i === 2, glows, solids, shade))
  let last
  for (let z = -151; z <= -3; z++) {
    const x = tunnel(z).x - 1.18
    const p = [x, ground(x, z) + 0.14, z]
    if (last) b.beam(last, p, 0.042, orange, 5)
    if (z % 13 === 0) {
      b.box(x, p[1], z, 0.36, 0.39, 0.42, metal)
      b.box(x, p[1] + 0.22, z, 0.29, 0.16, 0.35, light)
      glows.push([x, p[1] + 0.31, z, 1.65])
    }
    last = p
  }
  for (const path of trails)
    for (let j = 1; j < path.length; j++) {
      const [x, z] = path[j - 1],
        [q, s] = path[j]
      const steps = Math.ceil(Math.hypot(x - q, z - s) / 34)
      for (let i = 0; i < steps; i++) {
        const u = mix(x, q, i / steps) + 2.65,
          v = mix(z, s, i / steps)
        if (v <= 0 || posts.some(([a, c]) => Math.hypot(a - u, c - v) < 9)) continue
        const y = ground(u, v),
          h = y < 4 ? 3.4 : 1.86
        b.beam([u, y - 0.45, v], [u, y + h, v], 0.093, dark, 6, 0.062)
        b.beam([u, y + h - 0.46, v], [u, y + h, v], 0.097, orange)
        b.beam([u, y + h - 0.66, v], [u, y + h - 0.52, v], 0.095, shell)
        b.beam([u, y + h, v], [u, y + h + 0.18, v], 0.1, light)
        glows.push([u, y + h + 0.08, v, 1.24])
        for (let k = 0; k < 7; k++) shade(u - 0.09 * k, v - 0.21 * k, 0.21, 0.34, 0.47)
      }
    }
  for (const [x, z] of [
    [-102, 239],
    [164, 542],
    [-126, 675],
    [76, 43],
    [73, 346],
  ])
    pennant(b, x, ground(x, z), z, 1.05)
  const cables = lines.map(([a, c]) => {
    for (const [x, z] of [a, c]) anchor(b, x, z, glows, shade, solids)
    const line = new Batch()
    function point(t) {
      return [mix(a[0], c[0], t), cableHeight(a, c, t), mix(a[1], c[1], t)]
    }
    for (let i = 0; i < 42; i++) {
      const p = point(i / 42),
        q = point((i + 1) / 42)
      line.beam(p, q, 0.058, dark, 5)
      if (i % 7 === 3) line.box(...p, 0.14, 0.19, 0.46, orange)
    }
    const mesh = line.add(scene, mat)
    mesh.visible = false
    return mesh
  })
  b.add(scene, mat)
  return cables
}
