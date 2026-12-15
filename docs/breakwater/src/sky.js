import * as T from 'three'
import { random } from './world.js'

function noiseTexture() {
  const rand = random(65)
  const data = Uint8Array.from({ length: 256 * 256 }, () => rand() * 256)
  const tex = new T.DataTexture(data, 256, 256, T.RedFormat)
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

export function atmosphere() {
  return {
    clock: { value: 0 },
    grain: { value: noiseTexture() },
    inside: { value: 0 },
    flood: { value: 0 },
    answer: { value: 0 },
  }
}

const common = `
uniform float clock, inside, flood, answer;
uniform sampler2D grain;
varying vec3 ray;
float n(vec2 p) { return texture2D(grain,p/256.).r; }
float fbm(vec2 p) {
  return n(p)*.54 + n(p*2.11)*.27 + n(p*4.27)*.13 + n(p*8.3)*.06;
}
float sq(float x) { return x*x; }
const vec3 sun = normalize(vec3(.22,.116,1.));
const vec3 glow = vec3(1.,.52,.26);
vec3 horizon(vec3 d){
  float f = pow(max(0.,dot(d,sun)),5.);
  return mix(vec3(.85,.68,.72),vec3(1.,.82,.62),f);
}
`
export const heavens =
  common +
  `
vec3 planet(vec3 d, vec3 bg) {
  vec3 center = normalize(vec3(.48,.36,1.));
  if(dot(center,d)<.63) return bg;
  vec3 right = normalize(cross(vec3(0,1,0),center));
  vec3 up = cross(center,right);
  vec2 uv = vec2(dot(d,right),dot(d,up)) / .202;
  uv = mat2(.933,-.36,.36,.933)*uv;
  float r=length(uv);
  float z=sqrt(max(0.,1.-r*r));
  float rim=exp(-abs(r-1.)*27.);
  vec3 col=bg+vec3(.65,.84,.94)*(.29*rim+.08*exp(-abs(1.-r)*5.));
  if (r < 1.005) {
    float l = dot(vec3(uv,z),normalize(vec3(-1.,-.54,-.36)));
    float lat=uv.y+.19*z+.022*fbm(uv*8.)+.011*fbm(uv*36.);
    float bands = .6*n(vec2(2.,lat*14.))+.25*n(vec2(4.,lat*54.))+.15*n(vec2(4.,lat*250.));
    vec3 body = mix(vec3(.085,.235,.35),vec3(.39,.67,.71),bands);
    body = mix(body,vec3(1.,.8,.58),smoothstep(.51,.9,bands)*.86);
    vec3 dark = mix(vec3(.063,.12,.23),body,.24);
    body=mix(dark,body*1.35,smoothstep(-.25,.76,l));
    body+=vec3(.99,.81,.57)*pow(max(l,0.),5.)*.63;
    body+=vec3(.9,.89,.8)*(.68*rim+.27*pow(1.-z,3.))*(.45+max(l,0.));
    float shadow=length(vec2(uv.x,(uv.y-.18*z)*5.5));
    body*=1.-.24*smoothstep(1.25,1.37,shadow)*(1.-smoothstep(1.83,2.07,shadow))*step(0.,uv.y);
    col = mix(mix(body,bg,.13+.5*(1.-smoothstep(.02,.4,d.y))),col,smoothstep(.993,1.005,r));
  }
  float rad=length(vec2(uv.x,uv.y*5.5));
  float belt=smoothstep(1.18,1.48,rad)*(1.-smoothstep(1.78,2.09,rad));
  belt *= .56+.27*n(vec2(rad*120.,1.))+.17*n(vec2(rad*29.,2.));
  belt *= 1.-.86*smoothstep(1.68,1.7,rad)*(1.-smoothstep(1.705,1.72,rad));
  belt += .38*exp(-abs(rad-2.14)*95.)+.18*exp(-abs(rad-2.25)*70.);
  if (uv.y<0. || r>1.) {
    float shade=smoothstep(.7,1.35,length(vec2(uv.x-.65,uv.y*4.5)));
    col=mix(col,mix(vec3(.42,.52,.61),vec3(1.,.88,.69),shade),belt*.87);
  }
  return col;
}
`
const sky = heavens + `
void main(){
  vec3 d=normalize(ray);
  float h=max(.0,d.y);
  float s=distance(sun,d);
  vec3 bg = mix(horizon(d),vec3(.35,.48,.64),smoothstep(-.065,.43,h));
  bg=mix(bg,vec3(.034,.102,.21),smoothstep(.2,.85,h));
  bg+=glow*(.35*exp(-s*3.5)+.12*exp(-abs(h-.12)*11.));
  vec2 p=d.xz/(.19+h);
  float nebula=fbm(p*3.+vec2(3.,0.));
  bg+=vec3(.09,.17,.19)*(nebula-.48)*1.45;
  bg=planet(d,bg);
  // Thin sheets of suspended ice, stretched along the prevailing wind.
  vec2 q = p*vec2(3.4,13.)+vec2(clock*.009,0.);
  float wisp = fbm(q+vec2(0.,nebula*2.));
  float cloud = smoothstep(.56,.77,wisp)*(1.-smoothstep(.13,.61,h));
  bg=mix(bg,vec3(.96,.73,.68)+glow*(wisp-.39),cloud*.84);
  bg+=vec3(1.,.62,.37)*(.23*exp(-s*6.)+.56*exp(-s*27.));
  bg=mix(bg,vec3(1.,1.,.90),1.-smoothstep(.031,.033,s));
  float moon=distance(normalize(vec3(-.27,.25,1.)),d);
  bg+=vec3(.95,.79,.57)*(.17*exp(-moon*32.)+.65*(1.-smoothstep(.012,.0135,moon)));
  if(answer>0.){
    float arc= d.y-.38-.12*sin(d.x*5.+clock*.12)-.12*d.z;
    float veil=exp(-abs(arc)*8.)*(.5+fbm(d.xz*vec2(120.,6.)+clock*.07));
    bg += mix(vec3(.12,.66,.55),vec3(.42,.13,.42),smoothstep(-.16,.12,arc))*veil*answer;
  }
  bg=mix(bg,vec3(.62,.53,.65),smoothstep(0.,.17,-d.y));
  float g=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
  gl_FragColor=vec4(bg+(g-.5)*.016,1.);
}
`

const water =
  common +
  `
varying vec3 pos;
uniform sampler2D seabed;
void main(){
  vec3 d=normalize(ray);
  vec2 p=pos.xz;
  float dist=length(ray);
  float t=clock*.43;
  float waves=fbm(p*vec2(.28,1.7)+vec2(.26*t,t));
  float swell=fbm(p*.073+vec2(t*.4,0.));
  float spec=abs(d.x*sun.z-d.z*sun.x);
  float fresnel=pow(1.-max(0.,-d.y),4.);
  float sand=texture2D(seabed,(p+vec2(321.,225.))/vec2(642.,1218.)).r*32.-16.;
  float depth=flood-sand;
  vec3 sea=mix(vec3(.115,.29,.4),vec3(.28,.65,.65),smoothstep(-11.,0.,sand));
  sea+=vec3(.13,.18,.18)*(swell-.5);
  vec3 col=mix(sea,horizon(d)*vec3(.87,.86,.95),fresnel*.84+(waves-.5)*.35);
  float path=exp(-spec*13.)*max(d.z,0.)*smoothstep(.17,.85,fresnel);
  col+=glow*path*(.38+1.95*smoothstep(.48,.75,waves));
  col+=.27*vec3(.86,1.,1.)*smoothstep(.69,.79,waves);
  float foam=1.-smoothstep(.06,.35,abs(depth+.35*sin(t*3.+p.x*.5)+waves-.85));
  col=mix(col,vec3(.91,.92,.81),foam*.7);
  col=mix(col,vec3(.75,.65,.71),smoothstep(140.,850.,dist));
  gl_FragColor=vec4(col,1.);
}
`

export function addSky(scene, uniforms, heights) {
  const sphere = new T.Mesh(
    new T.SphereGeometry(1600, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      fragmentShader: sky,
      vertexShader: `varying vec3 ray;
      void main(){ ray=position*vec3(1,1,-1);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,
    })
  )
  sphere.frustumCulled = false
  sphere.renderOrder = 5
  scene.add(sphere)
  const seabed = new T.DataTexture(
    Uint8Array.from(heights, (h) => Math.min(255, Math.max(0, ((h + 16) * 255) / 32))),
    321,
    609,
    T.RedFormat
  )
  seabed.minFilter = seabed.magFilter = T.LinearFilter
  seabed.needsUpdate = true
  const ocean = new T.Mesh(
    new T.PlaneGeometry(2600, 2600),
    new T.ShaderMaterial({
      uniforms: { ...uniforms, seabed: { value: seabed } },
      fragmentShader: water,
      vertexShader: `varying vec3 ray,pos; uniform float flood;
      void main(){ pos=vec3(position.x,flood,position.y+370.);
        vec3 world=pos*vec3(1.,1.,-1.);
        ray=pos-cameraPosition*vec3(1.,1.,-1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    })
  )
  ocean.renderOrder = 3
  ocean.frustumCulled = false
  scene.add(ocean)
  const rand = random(129),
    stars = []
  for (let i = 0; i < 3800; i++) {
    const a = rand() * Math.PI * 2,
      y = rand(),
      r = Math.sqrt(1 - y * y)
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    if (y < 0.12 || Math.hypot(x - 0.412, y - 0.309, z - 0.857) < 0.205) continue
    stars.push(x, y, -z)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(stars, 3))
  const dust = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying float alpha;
      void main(){
        float f=fract(position.x*718.);
        alpha=(.18+.65*f)*smoothstep(.14,.72,position.y);
        gl_PointSize=1.+2.*pow(f,12.);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position*1480.,1.);
      }`,
      fragmentShader: `varying float alpha;
    void main(){gl_FragColor=vec4(.95,.98,1.,alpha*(1.-smoothstep(.0,.52,length(gl_PointCoord-.5))));}`,
    })
  )
  dust.frustumCulled = false
  scene.add(dust)
}
