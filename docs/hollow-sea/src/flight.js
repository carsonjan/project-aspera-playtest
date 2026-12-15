import * as T from 'three'
import { ground, random } from './world.js'
import { lifts } from './expedition.js'
import { Batch, rgb, blend, tau } from './geometry.js'

export function updrafts(scene, uniforms) {
  const rand = random(411),
    particles = []
  for (const [x, z] of lifts) {
    const y = ground(x, z)
    for (let i = 0; i < 150; i++) particles.push(x, y, -z, rand())
  }
  const geo = new T.BufferGeometry()
  const buffer = new T.InterleavedBuffer(new Float32Array(particles), 4)
  geo.setAttribute('position', new T.InterleavedBufferAttribute(buffer, 3, 0))
  geo.setAttribute('seed', new T.InterleavedBufferAttribute(buffer, 1, 3))
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute float seed;uniform float clock;varying float light;
      void main(){
        float t=fract(seed+.145*clock);
        float a=seed*213.+1.6*clock;
        float r=1.+fract(seed*13.)*4.;
        vec3 p=position+vec3(r*cos(a),t*t*24.,r*sin(a));
        vec4 eye=viewMatrix*vec4(p,1.);
        light=(1.-smoothstep(.43,1.,t))*(1.-smoothstep(80.,152.,-eye.z));
        gl_PointSize=clamp(180./-eye.z,3.,22.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `varying float light;
      void main(){
        vec2 p=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.72,.21,light*(1.-smoothstep(.02,.5,length(p*vec2(3.,1.)))));
      }`,
  })
  const stars = new T.Points(geo, mat)
  stars.frustumCulled = false
  scene.add(stars)
}

function wing() {
  const b = new Batch()
  const dark = rgb(0x253251),
    light = rgb(0x86fff1),
    edge = rgb(0xffdaa1)
  for (const side of [-1, 1]) {
    const point = (u, v) => {
      const w = Math.sqrt(1 - u) * (1.23 - 0.72 * Math.sin(3.14 * u))
      return [u * side, 0.14 * Math.sin(v * Math.PI) * (1 - u), 0.46 - u * 0.82 - w * v]
    }
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 7; j++) {
        const a = i / 26,
          d = (i + 1) / 26,
          v = j / 7,
          q = (j + 1) / 7
        const c = j === 0 ? edge : j === 6 ? light : blend(dark, light, i % 6 === 1 ? 0.47 : 0.1 + 0.37 * a)
        b.quad(point(a, v), point(d, v), point(d, q), point(a, q), c)
      }
    for (let i = 0; i < 3; i++) {
      let p = point(0.15 * i, 1)
      for (let j = 1; j <= 26; j++) {
        const q = [p[0] + 0.016 * side, p[1], p[2] - 0.075 + i * 0.016]
        b.quad(p, q, [q[0] + 0.012, q[1], q[2]], [p[0] + 0.012, p[1], p[2]], i ? light : edge)
        p = q
      }
    }
  }
  return b
}

// One continuous travelling wave runs out along each fin, then down the streamers.
export function migration(scene, uniforms) {
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `attribute vec3 color; uniform float clock; varying vec3 c;
      void main(){
        vec3 p=position;
        float phase=clock*1.26+modelMatrix[3].y*.08;
        p.y+=pow(abs(p.x),1.46)*.54*sin(phase-abs(p.x)*2.);
        p.y+=max(0.,p.z-.6)*.135*sin(phase*1.8-3.*p.z);
        p.x+=max(0.,p.z-.7)*.09*cos(phase-3.*p.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        c=mix(color,vec3(.64,.53,.73),smoothstep(50.,430.,gl_Position.w));
      }`,
    fragmentShader: `varying vec3 c; void main(){gl_FragColor=vec4(c,1.);}`,
  })
  const body = wing()
  const flock = Array.from({ length: 9 }, (_, i) => {
    const m = body.add(scene, mat)
    m.scale.setScalar(i === 0 ? 27 : 4 + (i % 4) * 2)
    return m
  })
  return (p) => {
    flock.forEach((m, i) => {
      const t = p.time - p.answeredAt - i * 1.2
      m.visible = p.answeredAt !== null && t > 0
      if (!m.visible) return
      const a = 0.077 * t - 0.32 + Math.sin(i * 4) * 0.19
      m.position.set(
        17 + Math.sin(a) * (114 + i * 9),
        178 + Math.sin(t * 0.64) * 4 + i * 3 - 108 * Math.exp(-t * 0.68),
        -817 - Math.cos(a) * (85 + i * 4)
      )
      m.rotation.set(0.48 * Math.exp(-t * 0.22), -Math.PI / 2 - a, 0.08 * Math.sin(t * 0.4), 'YXZ')
    })
  }
}
