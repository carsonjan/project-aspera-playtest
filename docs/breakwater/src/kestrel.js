import * as T from 'three'
import { Batch, rgb, tint, tau } from './geometry.js'
import { smooth } from './world.js'

export const hull = rgb(0xe9e1ce),
  shadow = rgb(0x222938),
  silver = rgb(0x848a94),
  ochre = rgb(0xf06422),
  light = rgb(0xc4ffff)
const rubber = rgb(0x101521),
  glass = rgb(0x175474),
  gold = rgb(0xe9a858)

// Cut corners give consecutive cross sections a common set of longerons.
function shell(batch, sections, colors) {
  let last
  for (const [i, [z, x, y, w, h, cut]] of sections.entries()) {
    const ring = [
      [-w + cut, h],
      [w - cut, h],
      [w, h - cut],
      [w, -h + cut],
      [w - cut, -h],
      [-w + cut, -h],
      [-w, -h + cut],
      [-w, h - cut],
    ].map(([u, v]) => [x + u, y + v, z])
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8
      if (last)
        batch.quad(
          last[j],
          ring[j],
          ring[k],
          last[k],
          tint(colors[i - 1], [1, 0.94, 0.8, 0.64, 0.46, 0.64, 0.8, 0.94][j])
        )
      if (!i || i === sections.length - 1) batch.tri([x, y, z], ring[j], ring[k], shadow)
    }
    last = ring
  }
}

function insignia(group, x, y, z, w, h, yaw, text) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#172437'
  ctx.font = '900 106px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(text, 256, 102, 480)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const panel = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  )
  panel.rotation.y = yaw
  panel.position.set(x, y, -z)
  group.add(panel)
}

function plume(group, r, length) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(r * 0.32, r, length, 24, 1, true),
    new T.ShaderMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;
      void main(){gl_FragColor=vec4(mix(vec3(.06,.35,1.),vec3(.49,.94,1.),pow(1.-v.y,5.)),pow(1.-v.y,2.)*.74);}`,
    })
  )
  mesh.geometry.translate(0, length / 2, 0)
  group.add(mesh)
  return mesh
}

export function kestrel(scene, material) {
  const ship = new T.Group(),
    body = new Batch(),
    gear = new Batch(),
    cargo = new Batch(),
    fins = new Batch()
  scene.add(ship)
  // Pressure hull, raised observation deck, chin sensors and aft docking collar.
  shell(
    body,
    [
      [-6, 0, 2.55, 1.68, 1.18, 0.48],
      [-5.5, 0, 2.55, 2, 1.45, 0.48],
      [-4.9, 0, 2.55, 2, 1.45, 0.48],
      [-4.76, 0, 2.55, 2, 1.45, 0.48],
      [1.4, 0, 2.55, 2, 1.45, 0.48],
      [1.63, 0, 2.55, 2, 1.45, 0.48],
      [4.6, 0, 2.62, 1.74, 1.15, 0.54],
      [7, 0, 2.39, 1.05, 0.54, 0.27],
      [7.32, 0, 2.36, 0.82, 0.36, 0.2],
    ],
    [silver, ochre, shadow, hull, ochre, hull, hull, rubber]
  )
  shell(
    body,
    [
      [-2, 0, 3.8, 1.34, 0.29, 0.24],
      [0.9, 0, 4, 1.58, 0.98, 0.37],
      [1.28, 0, 4, 1.58, 0.98, 0.37],
      [3.33, 0, 4, 1.55, 0.93, 0.38],
      [3.45, 0, 4, 1.55, 0.93, 0.38],
      [5.48, 0, 3.23, 1.34, 0.58, 0.29],
      [5.59, 0, 3.2, 1.31, 0.53, 0.27],
      [6.2, 0, 2.92, 1, 0.34, 0.2],
    ],
    [silver, ochre, shadow, hull, glass, rubber, hull]
  )
  for (const i of [-1, 0, 1]) body.beam([i * 1.15, 4.94, 3.43], [i * 1.07, 3.83, 5.53], 0.052, shadow)
  body.beam([0, 2.72, 6.67], [0, 2.72, 8.05], 0.05, shadow)
  body.box(0, 2.49, 7.32, 0.65, 0.11, 0.05, light)
  body.box(0, 4.08, -2.73, 2.45, 0.25, 3.7, shadow)
  for (let j = 0; j < 16; j++) body.box(0, 4.25, -4.28 + j * 0.192, 2.22, 0.075, 0.074, silver)
  body.box(0, 4.43, -3.23, 0.16, 0.29, 1.98, hull)
  body.beam([0, 2.55, -6], [0, 2.55, -6.24], 1.03, silver, 16)
  body.beam([0, 2.55, -6.24], [0, 2.55, -6.33], 0.85, rubber, 16)
  cargo.box(0, 2.6, -6.55, 1.48, 1.48, 0.62, ochre)
  for (const y of [2, 3.2]) cargo.box(0, y, -6.88, 1.45, 0.095, 0.08, shadow)
  cargo.box(0, 2.6, -6.88, 0.6, 0.15, 0.06, hull)
  cargo.box(0, 2.6, -6.89, 0.15, 0.6, 0.06, hull)
  const jets = [],
    hover = []
  for (const s of [-1, 1]) {
    // Swept shoulders carrying two independent high-bypass engine pods.
    for (const [a, b, c] of [
      [0.3, 0.46, silver],
      [0.46, 0.53, shadow],
      [0.53, 0.86, hull],
      [0.86, 1, ochre],
    ]) {
      const pt = (u, v, k) => [
        s * (1 + u * 5),
        2.72 - 0.43 * u + k * (0.6 - u * 0.41),
        3.2 - 3.1 * u - v * (7 - 2 * u),
      ]
      for (const side of [-1, 1])
        body.quad(pt(a, 0, side), pt(b, 0, side), pt(b, 1, side), pt(a, 1, side), side === 1 ? c : shadow)
      for (const side of [0, 1])
        body.quad(pt(a, side, 1), pt(b, side, 1), pt(b, side, -1), pt(a, side, -1), silver)
    }
    const x = 4.16 * s
    body.box(s * 1.29, 2.58, -6.07, 0.27, 1.33, 0.24, rubber)
    for (const y of [2.08, 2.47, 2.86, 3.25])
      body.box(s * 1.29, y, -6.215, 0.19, 0.12, 0.076, y < 2.5 ? ochre : light)
    body.beam([s * 1.77, 3.75, -4.71], [s * 1.77, 3.75, 0.9], 0.085, silver)
    body.beam([s * 1.57, 3.98, -4.71], [s * 1.57, 3.98, 0.9], 0.047, rubber)
    for (const z of [-3.9, -2.6, -1.3, 0]) {
      body.box(s * 1.68, 3.87, z, 0.34, 0.13, 0.12, shadow)
      body.box(s * 2.45, 3.4, z, 0.38, 0.07, 0.35, silver)
    }
    body.box(x, 3.85, -1.58, 1.12, 0.05, 0.9, silver)
    body.box(x, 3.89, -1.58, 0.97, 0.04, 0.78, hull)
    body.box(x, 3.93, -1.58, 0.82, 0.03, 0.09, ochre)
    shell(
      body,
      [
        [-5.38, x, 2.51, 1.14, 1.12, 0.59],
        [-4.9, x, 2.51, 1.29, 1.33, 0.64],
        [-3.98, x, 2.51, 1.29, 1.33, 0.64],
        [-3.77, x, 2.51, 1.29, 1.33, 0.64],
        [-0.9, x, 2.51, 1.29, 1.33, 0.64],
        [-0.68, x, 2.51, 1.29, 1.33, 0.64],
        [0.3, x, 2.51, 1.18, 1.22, 0.6],
        [2.3, x, 2.34, 0.78, 0.81, 0.4],
        [2.55, x, 2.34, 0.61, 0.57, 0.28],
      ],
      [silver, shadow, ochre, hull, shadow, ochre, hull, shadow]
    )
    for (const [a, b, r, end, c] of [
      [-5.2, -5.7, 1.23, 1.15, rubber],
      [-5.7, -6, 1.16, 1.12, silver],
      [-6, -6.16, 1.15, 1, ochre],
      [-6.16, -6.87, 1, 1.18, shadow],
      [-6.87, -6.95, 1.18, 1.18, silver],
      [-6.95, -7, 1.05, 1.05, rubber],
      [-7, -7.02, 0.86, 0.86, glass],
      [-7.02, -7.04, 0.64, 0.64, light],
      [-7.04, -7.05, 0.46, 0.46, glass],
    ])
      body.beam([x, 2.5, a], [x, 2.5, b], r, c, 24, end)
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16,
        pt = (d, z) => [x + d * Math.cos(a), 2.5 + d * Math.sin(a), z]
      body.beam(pt(1.04, -6.26), pt(1.18, -6.88), 0.047, silver, 5)
    }
    const jet = plume(ship, 0.81, 9)
    jet.position.set(x, 2.5, 7.06)
    jet.rotation.x = Math.PI / 2
    jets.push(jet)
    // Canted tail, outboard vanes, position lights.
    for (const i of [-0.09, 0.09]) {
      const a = (h, z) => [x + s * (0.31 + h * 0.28) + i, 3.6 + h, z]
      body.quad(a(0, -1), a(2.12, -4), a(2.12, -5.21), a(0, -4.59), hull)
      body.quad(a(2.12, -4), a(2.6, -4.65), a(2.6, -5.34), a(2.12, -5.21), ochre)
    }
    body.box(x + s * 0.7, 5.0, -4.23, 0.28, 0.19, 1.21, shadow)
    body.beam([x + 0.31 * s, 3.6, -1], [x + 0.99 * s, 6.2, -4.65], 0.091, silver)
    body.beam([x + 0.31 * s, 3.6, -4.59], [x + 0.99 * s, 6.2, -5.34], 0.091, shadow)
    fins.quad([s * 5, 2.6, 0], [s * 8.35, 3.1, -3.84], [s * 8.18, 3, -5], [s * 5, 2.6, -4], silver, hull)
    fins.beam([s * 5, 2.6, 0], [s * 8.35, 3.1, -3.84], 0.115, ochre)
    body.box(5.95 * s, 2.3, -3, 0.21, 0.35, 4, shadow)
    body.box(5.95 * s, 2.33, -4.92, 0.23, 0.25, 0.35, s === 1 ? light : rgb(0xff4441))
    body.box(x, 2.34, 2.57, 0.9, 0.12, 0.06, light)
    body.beam([s * 2.49, 3.08, -4.78], [s * 2.49, 3.08, 1.5], 0.35, shadow, 12)
    for (let j = 0; j < 7; j++) body.box(x, 3.87, -3.6 + 0.19 * j, 1.18, 0.07, 0.094, shadow)
    for (let j = 0; j < 3; j++) body.box(2.01 * s, 3.33, 1.98 + j * 0.54, 0.078, 0.34, 0.42, glass)
    for (const z of [-3.48, 2.8]) {
      const foot = s * (z < 0 ? 4.4 : 2.7)
      const mount = s * (z < 0 ? 4.16 : 1.39)
      gear.beam([mount, 1.98, z], [foot, 0.24, z + 0.35], 0.14, silver)
      gear.beam([mount * 0.81, 1.62, z - 1], [foot, 0.32, z + 0.35], 0.076, shadow)
      gear.beam([foot, 0.2, z + 0.35], [foot, 0.6, z + 0.35], 0.16, ochre)
      gear.box(foot, 0.12, z + 0.35, 1, 0.22, 1.42, shadow)
      body.beam([mount, 1.6, z], [mount, 1.1, z], 0.52, rubber, 12, 0.65)
      const thruster = plume(ship, 0.58, 3.7)
      thruster.position.set(mount, 1.09, -z)
      thruster.rotation.z = Math.PI
      hover.push(thruster)
    }
    insignia(ship, s * 5.46, 2.58, -2.28, 2, 0.53, (s * Math.PI) / 2, 'KESTREL')
    insignia(ship, s * 2.01, 2.87, -1.27, 2.2, 0.54, (s * Math.PI) / 2, 'AE  /  07')
    body.beam([s * 1.32, 3.52, -5.2], [s * 1.45, 5.04, -5.8], 0.047, silver)
    body.box(s * 1.45, 5.04, -5.8, 0.14, 0.16, 0.14, light)
  }
  body.add(ship, material)
  const legs = gear.add(ship, material),
    box = cargo.add(ship, material),
    wings = fins.add(ship, material)
  return {
    ship,
    update(p, h) {
      legs.scale.y = 1 - 0.91 * smooth(3, 24, h)
      legs.position.y = 1.5 * (1 - legs.scale.y)
      box.visible = !p.base
      wings.visible = !p.boots
      const throttle = Math.max(0, p.power) * (p.boosting ? 1.9 : 1)
      for (const jet of jets)
        jet.scale.y = 0.015 + throttle * (0.78 + 0.08 * Math.cos(p.time * 43)) * smooth(1, 50, h)
      for (const jet of hover)
        jet.scale.y =
          p.mode === 'fly'
            ? (1 - smooth(60, 185, h)) * (0.61 + throttle * 0.23 + 0.08 * Math.sin(p.time * 28))
            : 0
    },
  }
}
