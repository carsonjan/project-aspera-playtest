import * as T from 'three'
import { mix } from './world.js'

// Paint in display colours to keep the palette consistent across sky and scenery.
export const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]
export const tint = (c, f) => [c[0] * f, c[1] * f, c[2] * f]
export const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const tau = Math.PI * 2

export function paint(uniforms, surface) {
  return new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    defines: surface ? { [surface]: 1 } : {},
    vertexShader: `
      attribute vec3 color;
      attribute float sway;
      varying vec3 pigment, world;
      varying float distanceToEye;
      uniform float clock;
      void main() {
        vec3 p=position;
        if(sway!=0.){
          float phase=p.x*.91+p.z*.55-clock*2.;
          p.x+=sway*(.3+.36*sin(phase)+.24*sin(phase*1.8+clock));
          p.z+=sway*.4*cos(phase*.96);
          p.y+=.19*sway*cos(phase);
        }
        pigment=color;
        world=(modelMatrix*vec4(p,1.)).xyz;
        distanceToEye=distance(world,cameraPosition);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 pigment, world;
      varying float distanceToEye;
      uniform sampler2D grain, shade;
      uniform float inside, flood, answer;
      void main() {
        float d=distanceToEye;
        vec3 c=pigment;
        #ifdef TERRAIN
          vec2 uv=(world.xz+vec2(.3,1.)*world.y);
          float a=texture2D(grain,uv*.0031).r-.5;
          float b=texture2D(grain,uv*.017).r-.5;
          float f=texture2D(grain,uv*.113).r-.5;
          float bands=texture2D(grain,vec2(.4,(world.y+a*.34+world.x*.082)*.005)).r;
          c*=1.+a*.17 + (b*.15+f*.14)*(1.-smoothstep(10.,85.,d))+.11*(bands-.5);
          c=mix(c,vec3(.066,.062,.15),texture2D(shade,(world.xz*vec2(4.,-4.)+vec2(900.,680.))/vec2(1800.,4096.)).r);
          c*=.8+.2*smoothstep(flood,flood+.82,world.y);
        #endif
        #ifdef ROCK
          vec2 uv=world.xz*.003;
          float erosion=texture2D(grain,uv).r;
          float layer=world.y+.152*world.x+.024*world.z+erosion*1.9;
          float s=texture2D(grain,vec2(.1,layer*.004)).r;
          float grainy=texture2D(grain,world.xy*.02+world.zy*.011).r;
          c*=.78+.26*s+.12*erosion+.075*grainy;
          c+=vec3(.13,.062,.036)*smoothstep(.79,.94,s);
          c=mix(c,vec3(.093,.17,.25),.48*(1.-smoothstep(-39.,-25.,-world.z)));
        #endif
        vec3 dir=normalize(world-cameraPosition);
        float forward=pow(max(0.,dot(dir,normalize(vec3(.22,.116,-1.)))),7.);
        float low=1.-smoothstep(-15.,155.,world.y);
        vec3 haze=mix(vec3(.42,.41,.60),vec3(.97,.68,.63),forward*.83);
        haze=mix(haze,vec3(.89,.76,.78)+forward*vec3(.1,.05,-.1),smoothstep(230.,950.,d)*.88);
        float fog=1.-exp(-d*(.0022+.0026*low+.00075*forward));
        float cave=1.-smoothstep(-55.,-23.,-world.z);
        c=mix(c,haze,fog);
        c=mix(c,vec3(.08,.28,.34),inside*cave*(1.-exp(-d*.025)));
        c+=vec3(.08,.24,.19)*answer*fog;
        gl_FragColor=vec4(c,1.);
      }`,
  })
}

export class Batch {
  pos = []
  colors = []
  wind = []
  indices = []
  vertex([x, y, z], c, w = 0) {
    this.pos.push(x, y, -z)
    this.colors.push(...c)
    return this.wind.push(w) - 1
  }
  tri(a, b, c, color, colB = color, colC = color, wa = 0, wb = 0, wc = 0) {
    this.indices.push(this.vertex(a, color, wa), this.vertex(b, colB, wb), this.vertex(c, colC, wc))
  }
  quad(a, b, c, d, color, top = color, wind = 0) {
    const k = this.vertex(a, color)
    this.vertex(b, color)
    this.vertex(c, top, wind)
    this.vertex(d, top, wind)
    this.indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  beam(a, b, r, color, sides = 7, end = r) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const u = new T.Vector3(0, 1, 0)
    if (Math.abs(v.y) > 0.98) u.set(1, 0, 0)
    u.cross(v).normalize()
    const w = new T.Vector3().crossVectors(v, u)
    let prev, cap
    for (let i = 0; i <= sides; i++) {
      const radial = u
        .clone()
        .multiplyScalar(Math.cos((i * tau) / sides))
        .addScaledVector(w, Math.sin((i * tau) / sides))
      const p = a.map((x, j) => x + radial.getComponent(j) * r)
      const q = b.map((x, j) => x + radial.getComponent(j) * end)
      if (i) {
        const light = 0.66 + 0.36 * Math.max(0, radial.z * 0.6 + radial.y * 0.8 + 0.25 * radial.x)
        this.quad(prev, p, q, cap, tint(color, light))
        this.tri(a, prev, p, tint(color, 0.67))
        this.tri(b, q, cap, color)
      }
      prev = p
      cap = q
    }
  }
  box(x, y, z, w, h, d, color) {
    const a = [x - w / 2, y - h / 2, z - d / 2],
      b = [x + w / 2, y - h / 2, z - d / 2]
    const c = [b[0], a[1], z + d / 2],
      e = [a[0], a[1], c[2]]
    const top = (p) => [p[0], p[1] + h, p[2]]
    for (const [p, q, f] of [
      [a, b, 0.78],
      [b, c, 0.94],
      [c, e, 1],
      [e, a, 0.61],
    ])
      this.quad(p, q, top(q), top(p), tint(color, f))
    this.quad(top(a), top(b), top(c), top(e), tint(color, 1.12))
    this.quad(a, b, c, e, tint(color, 0.5))
  }
  add(scene, material) {
    if (!this.indices.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('sway', new T.Float32BufferAttribute(this.wind, 1))
    g.setIndex(this.indices)
    const mesh = new T.Mesh(g, material)
    scene.add(mesh)
    return mesh
  }
}
