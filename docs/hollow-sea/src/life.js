import * as T from 'three'
import { Batch, rgb, tint, blend, tau } from './geometry.js'
import { rock } from './land.js'
import { ground, random, pathDistance, noise, clamp, tunnel } from './world.js'

export function shadows(uniforms) {
  const width = 1800,
    height = 4096
  const data = new Uint8Array(width * height)
  const map = new T.DataTexture(data, width, height, T.RedFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  uniforms.shade = { value: map }
  map.needsUpdate = true
  return (x, z, w, h, strength = 0.76) => {
    const a = 4 * x + width / 2,
      b = 4 * z + 680
    for (let j = Math.floor(b - 4 * h); j <= b + 4 * h; j++)
      for (let i = Math.floor(a - 4 * w); i <= a + 4 * w; i++) {
        const f = 1 - ((i + 0.5 - a) / (4 * w)) ** 2 - ((j + 0.5 - b) / (4 * h)) ** 2
        if (f > 0) data[j * width + i] = Math.max(data[j * width + i], f * strength * 255)
      }
  }
}

const plum = rgb(0x441e3f),
  red = rgb(0xed4430),
  gold = rgb(0xffca68)
const blue = rgb(0x122540),
  mint = rgb(0x65f6e0)
function tuft(b, rand, x, y, z, h, cave, reed) {
  const alpine = y > 71 + noise(x * 0.18, z * 0.18) * 9
  const base = cave || alpine ? blue : plum
  let tip = cave ? blend(rgb(0x247787), mint, rand()) : blend(red, gold, reed ? 0.89 : rand() ** 2)
  if (alpine) tip = blend(rgb(0x61aab2), rgb(0xfff7cb), tip[1])
  for (let j = 0; j < 7; j++) {
    const a = rand() * tau,
      f = rand() * 0.61 + 0.32,
      r = h * (1 - f) * 0.68
    const u = x + Math.cos(a) * r,
      v = z + Math.sin(a) * r
    const w = (0.056 + rand() * 0.079) * h,
      dx = w * Math.cos(a),
      dz = w * Math.sin(a)
    const c = tint(tip, 0.64 + rand() * 0.47)
    const end = [u + dx * 3 + 0.24 * h, y + h * f, v + dz * 3]
    b.tri([u - dz, y - 0.09, v + dx], [u + dz, y - 0.09, v - dx], end, base, base, c, 0, 0, 0.22 * h)
    if (reed && j < 3) {
      const p = [u + 0.35 * h, y + h * (f + 0.31), v]
      b.tri([u, y - 0.06, v], [u + 0.04, y - 0.06, v], p, base, base, tip, 0, 0, 0.26 * h)
      b.tri(
        [p[0] - 0.048 * h, p[1], v],
        [p[0] + 0.048 * h, p[1], v],
        [p[0] + h * 0.14, p[1] + 0.33 * h, v],
        tip,
        tip,
        tint(tip, 1.32),
        0.26 * h,
        0.26 * h,
        0.3 * h
      )
    }
  }
}

// Stalks share a luminous umbrella. Their colour reappears in the summit response.
function bloom(b, rand, x, y, z, h, glows, cave) {
  const top = cave ? mint : gold
  const root = cave ? blue : plum
  const cap = [x + h * 0.21, y + h, z]
  b.beam([x, y - 0.18, z], cap, 0.036 * h, root, 5, 0.018 * h)
  const point = (a, r, dy) => [cap[0] + Math.cos(a) * h * r, cap[1] + dy * h, z + Math.sin(a) * h * r]
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9,
      u = ((i + 1) * tau) / 9,
      c = tint(top, 0.76 + rand() * 0.41)
    b.tri(cap, point(a, 0.15, 0.12), point(u, 0.15, 0.12), root, c, c)
    b.quad(
      point(a, 0.15, 0.12),
      point(u, 0.15, 0.12),
      point(u, 0.22, 0.095),
      point(a, 0.22, 0.095),
      c,
      tint(c, 1.36)
    )
    b.tri(point(a, 0.22, 0.095), point(u, 0.22, 0.095), point(a + 0.34, 0.29, 0.037), c, c, root)
  }
  glows.push([cap[0], cap[1] + 0.1 * h, z, h * 1.18, cave])
}

export function scatter(scene, material, glows, solids, shade) {
  const rand = random(655),
    chunks = new Map(),
    rocks = new Batch()
  for (let i = 0; i < 57000; i++) {
    const x = rand() * 360 - 165,
      z = rand() * 1010 - 155,
      y = ground(x, z)
    if (y < 0.85) continue
    const d = pathDistance(x, z),
      cave = z < -28
    if (cave && Math.abs(tunnel(z).x - x) > tunnel(z).width) continue
    const lush = noise(x / 11, z / 14) + 0.38 * noise(x * 0.52, z * 0.52)
    const boulder = rand() < 0.14
    if (boulder) {
      const r = Math.min(Math.max(0.14, d * 0.27), 0.095 + rand() ** 4 * 3.8)
      if ((d < 2 && r > 0.23) || d > 26 || Math.hypot(x - 1, z - 22) < 3) continue
      const h = r * (0.5 + rand() * 1.2)
      rock(
        rocks,
        rand,
        x,
        y - h * 0.39,
        z,
        r,
        h,
        r * 0.12,
        cave ? blue : rgb(0x292237),
        cave ? rgb(0x285262) : rgb(0x925159)
      )
      if (h > 1.13) solids.push({ x, z, r: r * 0.84, top: y + h * 0.6 })
      shade(x, z, r * 1.68, r * 1.37)
      continue
    }
    if (
      (z > 0 && z < 22 && Math.abs(x - 1) < 1.2) ||
      d < 1.58 + lush ||
      lush < -0.37 ||
      d > 29 ||
      Math.hypot(x - 1, z - 22) < 1.5
    )
      continue
    const key = Math.floor(x / 40) + Math.floor(z / 40) * 32
    if (!chunks.has(key)) chunks.set(key, new Batch())
    const b = chunks.get(key)
    const size = (0.37 + 0.59 * rand()) * clamp(0.71 + lush * 0.59, 0.4, 1.5)
    if (cave ? rand() < 0.2 : z > 320 && z < 480 && rand() < 0.074) {
      for (let j = 0; j < 3; j++) {
        const u = x + rand() * 1.6,
          v = z + rand() * 1.6
        bloom(b, rand, u, ground(u, v), v, 0.57 + rand() ** 2 * 2.7, glows, cave)
        shade(u, v, 0.78, 0.78, 0.42)
      }
    } else
      for (let j = 0; j < 7; j++) {
        const u = x + rand() * 1.45,
          v = z + rand() * 1.45
        const h = size * (0.65 + 0.66 * rand())
        tuft(b, rand, u, ground(u, v), v, h, cave, rand() < 0.16)
        shade(u, v, h * 0.98, h * 0.83, 0.59)
      }
  }
  // A windswept shelf on the lip of the lookout.
  for (let i = 0; i < 290; i++) {
    const x = rand() * 13 - 10,
      z = rand() * 8 + 15
    if (Math.abs(x - 1) < 1.6 || z < 16) continue
    const h = 0.16 + rand() ** 2 * 0.68
    tuft(rocks, rand, x, ground(x, z), z, h, false, rand() < 0.27)
    shade(x, z, h, h * 0.9, 0.5)
  }
  rocks.add(scene, material)
  const patches = [...chunks.values()].map((b) => b.add(scene, material))
  for (const patch of patches) patch.geometry.computeBoundingSphere()
  return (camera) => {
    for (const patch of patches) {
      const { center, radius } = patch.geometry.boundingSphere
      patch.visible = center.distanceTo(camera.position) < radius + 93
    }
  }
}

export function lamps(scene, uniforms, glows) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      glows.flatMap(([x, y, z]) => [x, y, -z]),
      3
    )
  )
  geometry.setAttribute(
    'size',
    new T.Float32BufferAttribute(
      glows.map((g) => g[3] * (g[4] ? -1 : 1)),
      1
    )
  )
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute float size;
      uniform float clock;
      varying vec3 color;
      void main(){
        vec4 p=viewMatrix*vec4(position,1.);
        float k=1.-smoothstep(55.,size<0.?85.:230.,-p.z);
        color=(size<0.?vec3(.16,.76,.69):vec3(1.,.52,.15))*k*(.82+.18*sin(2.*clock+position.x));
        gl_PointSize=clamp(abs(size)*640./-p.z,13.,320.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `varying vec3 color;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(color,exp(-r*5.)*.8+.53*exp(-r*24.));
      }`,
  })
  scene.add(new T.Points(geometry, mat))
}

export function motes(scene, uniforms) {
  const rand = random(714)
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 1152 }, () => rand() * 44 - 22),
      3
    )
  )
  const dust = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float clock, inside;
      varying vec3 c;
      void main(){
        vec3 p=position+vec3(clock*.62,.41*clock+.72*sin(position.x+clock),cos(clock*.55+position.y));
        p=mod(p-cameraPosition+22.,44.)-22.;
        gl_PointSize=clamp(21./length(p),1.,6.);
        c=mix(vec3(1.,.69,.33),vec3(.36,.85,1.),inside)*(1.-smoothstep(9.,21.,length(p)));
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
      }`,
      fragmentShader: `varying vec3 c;void main(){gl_FragColor=vec4(c,1.-smoothstep(.04,.5,length(gl_PointCoord-.5)));}`,
    })
  )
  dust.frustumCulled = false
  scene.add(dust)
}
