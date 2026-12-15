import * as T from 'three'
import { atmosphere } from './sky.js'
import { worlds, passage, shape, floor, climate, footprint } from './strait.js'
import { random, smooth, clamp, noise } from './world.js'
import { Batch, blend, tint, rgb, tau } from './geometry.js'

const air = `
uniform sampler2D grain;
uniform float clock, mist, cold;
uniform vec4 lee;
float n(vec2 p){return texture2D(grain,p/256.).r;}
float fbm(vec2 p){return n(p)*.52+n(p*2.13)*.26+n(p*4.31)*.14+n(p*8.8)*.08;}
const vec3 sun=normalize(vec3(-.72,.21,-1.));
vec3 haze(vec3 ray){
  float g=pow(max(0.,dot(ray,sun)),5.);
  return mix(vec3(.81,.625,.665),vec3(.54,.66,.81),cold)+vec3(.34,.19,.056)*g;
}
vec3 fog(vec3 col,float d,vec3 ray){
  return mix(col,haze(ray),mist*(1.-exp(-d*mix(.0032,.0048,cold))));
}
float shelter(vec2 p){
  vec2 v=p-lee.xy;
  return smoothstep(0.,6.,v.x)*(1.-smoothstep(lee.z-7.,lee.z,v.x))*(1.-smoothstep(lee.w-4.,lee.w,abs(v.y)));
}`

export function space(scene) {
  const uniforms = {
    ...atmosphere(),
    cold: { value: 0 },
    mist: { value: 1 },
    lee: { value: new T.Vector4(-2000, 0, 1, 1) },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(48000, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        air +
        `
      varying vec3 dir;
      void main(){
        vec3 d=normalize(dir);
        vec3 galaxy=vec3(.008,.015,.043);
        vec2 uv=d.xy+vec2(.21,.78)*d.z;
        float cloud=fbm(uv*5.+fbm(uv*12.)*.45);
        float band=abs(d.y+.43*d.x-.21*d.z+.38*(cloud-.5));
        galaxy+=vec3(.165,.245,.39)*exp(-band*5.)*cloud;
        galaxy+=vec3(.43,.18,.11)*exp(-band*13.)*max(0.,fbm(uv*17.)-.21);
        vec2 p=d.xz/max(.14,d.y+.24);
        float h=max(0.,d.y);
        vec3 sky=mix(haze(d),mix(vec3(.235,.448,.66),vec3(.08,.16,.345),cold),smoothstep(-.02,.45,h));
        sky=mix(sky,vec3(.019,.056,.153),smoothstep(.3,.94,h));
        float clouds=smoothstep(.43,.74,fbm(p*vec2(2.4,8.)+clock*.006)+.16*fbm(p*vec2(6.,32.)));
        sky=mix(sky,vec3(1.,.835,.724),clouds*.46*(1.-cold)*smoothstep(.0,.13,h));
        float r=length(d-sun);
        vec3 col=mix(galaxy,sky,mist);
        col+=vec3(1.,.51,.185)*(.82*exp(-r*6.)+.45*exp(-r*23.))*(.24+.76*mist);
        col+=vec3(1.,.89,.6)*(1.-smoothstep(.039,.043,r)+.5*exp(-r*32.));
        gl_FragColor=vec4(col,1.);
      }`,
    })
  )
  sky.renderOrder = -5
  scene.add(sky)
  const rand = random(391)
  const stars = new T.BufferGeometry()
  const xyz = []
  for (let i = 0; i < 23500; i++) {
    const a = tau * rand(),
      v = rand() * 2 - 1,
      r = Math.sqrt(1 - v * v)
    xyz.push(r * Math.sin(a), v, r * Math.cos(a))
  }
  stars.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  const field = new T.Points(
    stars,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float mist;varying float glow;
      void main(){float s=fract(position.x*8477.);glow=(.18+.82*s*s)*(1.-mist*.92);
      gl_PointSize=1.+2.8*pow(s,11.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position*44500.,1.);}`,
      fragmentShader: `varying float glow;void main(){gl_FragColor=vec4(.89,.93,1.,glow*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));}`,
    })
  )
  field.frustumCulled = false
  scene.add(field)
  const fields = worlds.map(({ radius, tilt }, moon) => {
    const group = new T.Group()
    scene.add(group)
    group.position.z = -moon * passage
    group.rotation.x = -tilt
    // The hemisphere around the landing field is cut into the terrain below.
    const globe = new T.Mesh(
      new T.SphereGeometry(radius, 160, 104),
      new T.ShaderMaterial({
        uniforms,
        defines: { ICE: moon },
        vertexShader: `
        varying vec3 world,local,normalDir;
        void main(){local=normal;normalDir=mat3(modelMatrix)*normal;vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
        fragmentShader:
          air +
          `
        varying vec3 world,local,normalDir;
        void main(){
          vec3 norm=normalize(normalDir),v=normalize(cameraPosition-world);
          float rim=pow(1.-max(0.,dot(v,norm)),3.);
          float lit=dot(norm,normalize(vec3(-1.,.48,.09)));
          vec2 p=local.xz*vec2(6.,9.)+local.y*vec2(3.,1.8);
          float h=fbm(p+fbm(p*3.)*.6)+.18*fbm(p*9.);
          float t=fbm(p*4.+fbm(p*5.)*.7);
          #if ICE == 1
            vec3 base=mix(vec3(.19,.23,.36),vec3(.87,.88,.96),smoothstep(.25,.8,h));
            base*=.67+.55*t;
            float fault=abs(local.x+.035*sin(27.*local.z)+.15*(t-.48));
            base=mix(base,vec3(.23,.96,1.),exp(-fault*52.)*smoothstep(.3,1.,local.y));
          #else
            vec3 base=mix(vec3(.024,.15,.28),vec3(.064,.45,.58),h);
            base=mix(base,vec3(.45,.39,.28)*(.65+t),smoothstep(.59,.63,h));
            float clouds=smoothstep(.47,.71,fbm(p*2.+vec2(h,t)*.94)+.17*fbm(p*19.));
            base=mix(base,vec3(.96,.935,.9),clouds);
          #endif
          vec3 col=mix(vec3(.021,.035,.086)+.07*base,base*(.49+.7*max(0.,lit))+.14*vec3(.64,.77,1.),smoothstep(-.24,.21,lit));
          col+=rim*(.24+smoothstep(-.5,.38,lit))*vec3(.48,.77,1.);
          col=mix(col,haze(-v),.27*mist);
          gl_FragColor=vec4(col,1.);
        }`,
      })
    )
    globe.position.y = -radius - 9
    group.add(globe)
    const rim = new T.Mesh(
      new T.SphereGeometry(radius * 1.055, 96, 60),
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        vertexShader: `varying vec3 v,N;void main(){vec4 p=modelMatrix*vec4(position,1.);
      v=cameraPosition-p.xyz;N=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}`,
        fragmentShader: `varying vec3 v,N;uniform float mist;void main(){
        float t=dot(normalize(v),-normalize(N));
        gl_FragColor=vec4(.24,.54,.98,.65*pow(smoothstep(0.,.33,t),4.)*(1.-mist*.45));}`,
      })
    )
    rim.position.copy(globe.position)
    group.add(rim)
    const land = landscape(group, uniforms, moon)
    return { group, land, rim }
  })
  // Thin tilted swath of ice between the two horizons gives a moving parallax reference.
  const dust = new T.BufferGeometry(),
    particles = []
  for (let i = 0; i < 12500; i++) {
    const x = (rand() - 0.5) * 29000
    const z = passage * (0.29 + 0.43 * rand())
    const y = 0.16 * x + Math.sin(z * 0.00061) * 320 + (rand() - 0.5) * (300 + 4500 * rand() ** 3)
    particles.push(x, y, -z)
  }
  dust.setAttribute('position', new T.Float32BufferAttribute(particles, 3))
  const stream = new T.Points(
    dust,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying float a;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);
      a=(1.-smoothstep(900.,9700.,length(p.xyz)))*.79;
      gl_PointSize=clamp(2300./length(p.xyz),1.,5.);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying float a;void main(){gl_FragColor=vec4(.51,.84,1.,a*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));}`,
    })
  )
  scene.add(stream)
  return {
    fields,
    uniforms,
    update(p, camera, h) {
      sky.position.copy(camera.position)
      field.position.copy(camera.position)
      sky.rotation.x = fields[p.moon].group.rotation.x * (1 - smooth(700, 4900, h))
      uniforms.cold.value = p.moon
      uniforms.mist.value = (1 - smooth(14, 1120, h)) * (p.moon ? 0.79 : 1)
      uniforms.clock.value = p.time
      for (const [i, f] of fields.entries()) {
        f.land.visible = i === p.moon && h < 6000
        f.rim.visible = i !== p.moon || h > 1150
      }
      if (p.screen) {
        const { width, length } = footprint(p.screen)
        uniforms.lee.value.set(p.screen.x, p.screen.z, length, width / 2)
      } else uniforms.lee.value.x = -2000
    },
  }
}

export function surfaceMaterial(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `varying vec3 eye,albedo;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);eye=p.xyz;albedo=color;
      gl_Position=projectionMatrix*p;}`,
    fragmentShader:
      air +
      `
      varying vec3 eye,albedo;
      void main(){
      vec3 v=normalize(eye)*mat3(viewMatrix);
      vec3 N=normalize(cross(dFdx(eye),dFdy(eye)))*mat3(viewMatrix);
      float shine=pow(max(0.,dot(reflect(v,N),sun)),22.);
      vec3 lit=albedo*(.87+.32*dot(N,sun))+.22*shine;
      gl_FragColor=vec4(fog(lit,length(eye),v),1.);}`,
  })
}

function landscape(group, uniforms, moon) {
  const land = new T.Group()
  group.add(land)
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexColors: true,
    defines: { ICE: moon },
    vertexShader: `varying vec3 world,local,pigment;
      void main(){local=position;vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;pigment=color;
        gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:
      air +
      `varying vec3 world,local,pigment;
      void main(){
        vec2 uv=vec2(local.x,-local.z);
        vec3 v=world-cameraPosition;
        float d=length(v);
        float a=n(uv*.18),b=n(uv*2.4),f=n(uv*17.);
        vec3 col=pigment*(.78+.18*a+.13*b+.10*f);
        #if ICE == 1
          float ridge=abs(n(uv*.11+.4*a)-.49);
          col+=vec3(.074,.14,.19)*(1.-smoothstep(.0,.022,ridge))*(1.-smoothstep(25.,100.,d));
          float heat=length(uv/vec2(44.,41.));
          float spring=fbm(uv*.31+vec2(a,b)*.14);
          float veins=1.-smoothstep(0.,.038,abs(spring-.54));
          col=mix(col,vec3(.09,.54,.59)*(.75+.37*b)+vec3(.44,.47,.39)*spring+vec3(.12,.23,.18)*veins,1.-smoothstep(.7,1.,heat+.16*a));
          col+=vec3(.55,.33,.12)*exp(-abs(1.-heat)*35.);
          col+=vec3(.16,.21,.22)*smoothstep(.62,.87,n(vec2(uv.x*.047-clock*.67,uv.y*1.4)))*(1.-shelter(uv));
        #else
          if(local.y<.06){
            col=mix(vec3(.053,.26,.39),vec3(.12,.62,.69),.27+a*.35+.17*b);
            col+=pow(max(0.,dot(normalize(v*vec3(1.,-1.,1.)),sun)),23.)*(.3+.7*n(uv*vec2(.2,2.)+clock*.65));
          }
        #endif
        gl_FragColor=vec4(fog(col,d,normalize(v)),1.);
      }`,
  })
  const dark = rgb(moon ? 0x302d48 : 0x39293d),
    stone = rgb(moon ? 0x8e8295 : 0xbd6851),
    day = rgb(moon ? 0xfaf3ed : 0xffba59),
    night = rgb(moon ? 0x5277a4 : 0x914960)
  const coords = []
  for (let i = 0; i <= 192; i++) {
    let v = i <= 110 ? i * 2 : i <= 152 ? 220 + (i - 110) * 4 : 388 + (i - 152) * 27
    coords.push(v)
    if (i) coords.unshift(-v)
  }
  function point(x, z) {
    const r = Math.hypot(x, z)
    const h = Math.abs(x) <= 400 && Math.abs(z) <= 400 ? floor(moon, x, z) : shape(moon, x, z)
    return (
      (moon ? h * (1 - 0.8 * smooth(390, 1090, r)) : Math.max(0.04, h)) -
      (smooth(400, 980, r) * r * r) / (2 * worlds[moon].radius)
    )
  }
  // Nested grid split into tiles for frustum culling on foot.
  for (let j = 0; j < coords.length - 1; j += 48)
    for (let i = 0; i < coords.length - 1; i += 48) {
      const b = new Batch()
      for (let v = 0; v <= 48; v++)
        for (let u = 0; u <= 48; u++) {
          const x = coords[i + u],
            z = coords[j + v],
            h = point(x, z)
          const k = Math.abs(x) > 400 || Math.abs(z) > 400 ? 8 : 2
          const dx = (point(x + k, z) - point(x - k, z)) / (2 * k),
            dz = (point(x, z + k) - point(x, z - k)) / (2 * k)
          const ny = 1 / Math.hypot(1, dx, dz)
          let shadow = 0
          if (Math.abs(x) < 360 && Math.abs(z) < 360) {
            for (let d = 6; d < 91; d *= 1.8)
              shadow = Math.max(shadow, smooth(0.18, 0.54, (floor(moon, x - d * 0.65, z + d) - h) / d))
          }
          const sunlit = clamp(0.45 + (0.23 + dx * 0.62 - dz) * ny * 0.86) * (1 - shadow * 0.62)
          const rough = noise(x / 14, z / 11)
          const rock = blend(dark, stone, clamp(sunlit * 0.91 + rough * 0.18))
          const snow = blend(night, day, clamp(sunlit + rough * 0.26))
          let c = blend(rock, snow, smooth(0.61, 0.95, ny + 0.06 * rough))
          if (!moon && h < 2) c = blend(rgb(0x87ecde), c, smooth(0, 2, h))
          const id = b.vertex([x, h, z], c)
          if (u && v) b.indices.push(id - 50, id - 49, id - 1, id - 49, id, id - 1)
        }
      b.add(land, material)
    }
  return land
}
