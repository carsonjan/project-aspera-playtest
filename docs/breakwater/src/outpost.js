import * as T from 'three'
import { Batch, tint, rgb, tau } from './geometry.js'
import { random, smooth } from './world.js'
import { climate, floor, footprint, recorder } from './strait.js'
import { habitat, plan } from './crossing.js'
import { hull, light, shadow, silver, ochre } from './kestrel.js'

function mast(b, x, h, z, s) {
  b.beam([x, h - 1, z], [x, h + 12 * s, z], 0.35 * s, silver, 8, 0.12 * s)
  for (const sign of [-1, 1]) {
    b.beam([x + sign * 2 * s, h, z], [x, h + 7 * s, z], 0.15 * s, hull)
    b.beam([x, h + 6 * s, z], [x + sign * 2 * s, h + 7 * s, z], 0.12 * s, silver)
    b.box(x + sign * 2 * s, h + 7 * s, z, 0.36 * s, 3 * s, 0.5 * s, ochre)
  }
  for (let j = 1; j < 12; j++) b.box(x, h + j * s, z + 0.32 * s, 0.86 * s, 0.08 * s, 0.22 * s, shadow)
  b.beam([x, h + 11 * s, z], [x, h + 12 * s, z], 0.17 * s, light)
}

function port(group, mat) {
  const b = new Batch()
  b.beam([0, 26, 0], [0, 27.04, 0], 13, shadow, 48)
  b.beam([0, 27.04, 0], [0, 27.06, 0], 12.68, silver, 48)
  b.beam([0, 27.06, 0], [0, 27.07, 0], 12.17, rgb(0x484853), 48)
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32,
      x = Math.sin(a),
      z = Math.cos(a)
    b.beam([x * 10, 27.11, z * 10], [x * 12, 27.11, z * 12], 0.052, i % 4 ? ochre : hull, 4)
    b.beam([x * 7, 27.09, z * 7], [x * 10, 27.09, z * 10], 0.026, shadow)
    if (i % 4 === 0) {
      b.box(x * 13.5, 27.26, z * 13.5, 0.23, 0.65, 0.23, shadow)
      b.box(x * 13.5, 27.66, z * 13.5, 0.23, 0.17, 0.23, light)
    }
  }
  b.box(-6.7, 27.13, -10.5, 1.2, 0.05, 0.13, ochre)
  mast(b, 18, 27, -5, 1.8)
  for (let i = 0; i < 2; i++) {
    const z = -9 + i * 16
    b.beam([24, 29, z - 5], [24, 29, z + 5], 3.2, hull, 12)
    b.beam([24, 29, z - 4], [24, 29, z - 3], 3.24, ochre, 12)
    for (let j = 0; j < 6; j++) b.box(20.92, 29, z - 3 + j * 1.3, 0.25, 0.97, 0.9, shadow)
  }
  for (let i = 0; i < 6; i++) {
    const z = -23 + i * 4
    b.beam([15, 25, z], [15, 29.7, z], 0.1, silver)
    b.quad([12, 28, z - 1.9], [18, 30, z - 1.9], [18, 30, z + 1.9], [12, 28, z + 1.9], rgb(0x1a3255))
    for (let q = 0; q <= 5; q++)
      b.beam([12 + 1.2 * q, 28 + 0.4 * q, z - 1.9], [12 + 1.2 * q, 28 + 0.4 * q, z + 1.9], 0.04, silver)
  }
  b.add(group, mat)
  const grass = new Batch(),
    rand = random(714)
  for (let i = 0; i < 43500; i++) {
    const x = rand() * 128 - 64,
      z = rand() * 111 - 49,
      h = floor(0, x, z)
    if (h < 1 || Math.hypot(x, z) < 14) continue
    const c = tint(rand() < 0.47 ? hull : rgb(0xffb550), 0.68 + rand() * 0.55)
    const height = 0.19 + rand() ** 2 * 0.72
    grass.tri(
      [x - 0.067, h - 0.13, z],
      [x + 0.067, h - 0.13, z],
      [x + height * 0.37, h + height, z],
      rgb(0xaa5046),
      c,
      c,
      0,
      0,
      height
    )
  }
  return grass
}

function refuge(group, mat) {
  const base = new T.Group(),
    b = new Batch()
  group.add(base)
  for (const [y, r, c] of [
    [-0.5, 5.7, shadow],
    [0.42, 5.46, ochre],
    [1.33, 5.35, hull],
    [2.24, 5.35, rgb(0xffc579)],
    [3.15, 5.4, silver],
  ]) {
    b.beam([0, y - 0.48, 0], [0, y + 0.46, 0], r, c, 24)
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      x = Math.cos(a),
      z = Math.sin(a)
    const pt = (r, y) => [r * x, y, r * z]
    b.beam(pt(5.5, -1.6), pt(5.5, 3.6), 0.16, shadow)
    b.beam(pt(5.5, 3.6), pt(3.8, 5.8), 0.14, shadow)
    b.beam(pt(3.8, 5.8), pt(0, 6.4), 0.13, shadow)
    b.box(x * 4.2, 5.35, z * 4.2, 0.31, 0.32, 0.3, light)
  }
  b.beam([0, 3.6, 0], [0, 5.76, 0], 5.32, hull, 24, 3.75)
  b.beam([0, 5.76, 0], [0, 6.38, 0], 3.75, ochre, 24, 0.9)
  b.box(-5, 0.85, 0, 3.3, 4, 3.4, shadow)
  b.box(-6.7, 1.84, 0, 0.1, 1.6, 2, rgb(0xffd889))
  mast(b, 3, 0, 5, 0.9)
  b.add(base, mat)
  return base
}

function screenMesh(group, material) {
  const b = new Batch()
  for (let j = -3; j <= 3; j++) {
    const z = j * 5
    b.beam([0, -6, z], [0, 8, z], 0.086, silver)
    b.beam([2, 0, z], [0, 6, z], 0.082, shadow)
    b.box(0, 8, z, 0.23, 0.21, 0.23, light)
    if (j === 3) break
    for (let i = 3; i < 8; i++) {
      const x = 0.72 * Math.sin((i * Math.PI) / 8),
        x2 = 0.72 * Math.sin(((i + 1) * Math.PI) / 8)
      b.quad(
        [x, i, z],
        [x, i, z + 5],
        [x2, i + 0.82, z + 5],
        [x2, i + 0.82, z],
        i === 7 || i === 3 ? ochre : rgb(0xf8c16b)
      )
    }
  }
  return b.add(group, material)
}

export function outposts(fields, mat, uniforms) {
  const [home, moon] = fields.map((f) => f.group)
  const grass = port(home, mat)
  const swayMat = mat.clone()
  swayMat.uniforms = uniforms
  swayMat.vertexShader =
    'uniform float clock;attribute float sway;' +
    mat.vertexShader.replace(
      'vec4(position,1.)',
      'vec4(position+vec3(sway*.22*sin(clock*2.+position.x*.51+position.z*.22),0.,0.),1.)'
    )
  grass.add(home, swayMat)
  const base = refuge(moon, mat)
  const screen = screenMesh(moon, mat)
  const preview = screenMesh(
    moon,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false })
  )
  const kite = new Batch()
  const { x: kx, z: kz } = recorder
  kite.box(kx, 103.85, kz, 1.5, 1.7, 1.5, ochre)
  kite.box(kx, 104.15, kz, 1.55, 0.3, 1.54, light)
  for (const sign of [-1, 1]) {
    const tip = [kx + 4, 113, kz + 2],
      wing = [kx + 9, 109, kz + sign * 6],
      tail = [kx + 8, 106, kz + 1]
    kite.tri(tip, wing, tail, hull, ochre, ochre)
    kite.beam(tip, wing, 0.095, shadow)
    kite.beam([kx, 104, kz], wing, 0.04, silver)
    kite.beam(wing, [kx + 16, 107, kz + sign * 7], 0.12, ochre)
  }
  const balloon = kite.add(moon, mat)
  const rand = random(774)
  const streaks = []
  for (let i = 0; i < 5400; i++) {
    const x = rand() * 360 - 180,
      z = rand() * 495 - 225,
      y = floor(1, x, z) + rand() ** 2 * 18
    const gust = climate(x, z)
    streaks.push(x, y, -z, 0, gust, x, y, -z, rand() * gust * 6 + 0.24, gust)
  }
  const attributes = new T.InterleavedBuffer(new Float32Array(streaks), 5)
  const geometry = new T.BufferGeometry()
  for (const [name, count, offset] of [
    ['position', 3, 0],
    ['tail', 1, 3],
    ['gust', 1, 4],
  ])
    geometry.setAttribute(name, new T.InterleavedBufferAttribute(attributes, count, offset))
  const snow = new T.LineSegments(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `attribute float tail,gust; uniform vec4 lee; uniform float clock;
      varying float a;
      void main(){
        vec3 p=position;float phase=fract(clock*(.13+.75*gust)+p.z*15.);
        p.x+=(phase-.5)*19.+tail;
        vec2 v=vec2(p.x,-p.z)-lee.xy;
        float calm=step(0.,v.x)*step(v.x,lee.z)*step(abs(v.y),lee.w);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        a=(1.-calm)*(.5-.5*cos(phase*6.283))*(1.-smoothstep(45.,210.,length(mv.xyz)))*gust;
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader: `varying float a;void main(){gl_FragColor=vec4(.64,.97,1.,a*.48);}`,
    })
  )
  moon.add(snow)
  const ring = new T.Mesh(
    new T.RingGeometry(9.45, 10, 64),
    new T.MeshBasicMaterial({ color: 0x70fff1, side: T.DoubleSide, transparent: true, opacity: 0.91 })
  )
  ring.rotation.x = -Math.PI / 2
  moon.add(ring)
  const shadowBlob = new T.Mesh(
    new T.PlaneGeometry(18, 19),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;void main(){gl_FragColor=vec4(.04,.06,.16,.68*(1.-smoothstep(.23,.51,length(v-.5))));}`,
    })
  )
  shadowBlob.rotation.x = -Math.PI / 2
  function position(mesh, pt) {
    mesh.visible = !!pt
    if (!pt) return
    mesh.position.set(pt.x, floor(1, pt.x, pt.z), -pt.z)
  }
  return (p, h) => {
    const proposal = p.preview ? plan(p) : null
    position(preview, proposal?.screen)
    if (proposal) {
      preview.material.color.set(proposal.issue ? 0xff7358 : 0x40ffe9)
      preview.scale.z = footprint(proposal.screen).width / 30
    }
    position(screen, p.screen)
    if (p.screen) screen.scale.z = footprint(p.screen).width / 30
    position(base, p.base && habitat(p))
    if (base.visible) base.scale.y = 0.04 + 0.96 * smooth(0, 2, p.time - (p.unpacked ?? -5))
    position(ring, proposal ? proposal.site : p.base || p.lee)
    ring.position.y += 0.52
    balloon.visible = !p.kite && !p.recovered
    const site = p.mode === 'walk' ? p.craft : p.pos
    if (shadowBlob.parent !== fields[p.moon].group) fields[p.moon].group.add(shadowBlob)
    shadowBlob.visible = h < 48
    if (shadowBlob.visible)
      shadowBlob.position.set(site.x, Math.max(0, floor(p.moon, site.x, site.z)) + 0.17, -site.z)
  }
}
