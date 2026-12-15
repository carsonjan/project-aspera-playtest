import { Vector3 } from 'three'
import { clamp, mix, smooth } from './world.js'
import {
  across,
  climate,
  cove,
  distance,
  floor,
  groundPoint,
  landingSite,
  landable,
  passage,
  port,
  recorder,
  footprint,
  slope,
  spur,
  summit,
  thermal,
  warm,
  wind,
  worlds,
} from './strait.js'

export function expedition(save, options = {}) {
  const p = {
    moon: 0,
    pos: new Vector3(-9, 27, -15),
    vel: new Vector3(),
    yaw: 0.49,
    pitch: 0.06,
    time: 0,
    mode: 'walk',
    grounded: true,
    glide: false,
    released: true,
    bank: 0,
    power: 0,
    travel: 0,
    craft: new Vector3(0, 27, 0),
    heading: 0.1,
    nose: 0,
    boosting: false,
    boots: false,
    target: spur,
    options,
    screen: null,
    base: null,
    preview: false,
    wide: false,
    kite: save?.kite === true,
    recovered: false,
  }
  if (validSite(save?.screen) && Math.abs(save.screen.x) <= 120 && Math.abs(save.screen.z) <= 100) {
    const { x, z, wide } = save.screen
    install(p, { x, z, wide: wide === true })
    if (
      validSite(save.base) &&
      warm(save.base) &&
      !landable(1, save.base) &&
      wind({ ...p, moon: 1 }, save.base, 0, true) < 0.2
    ) {
      p.base = { name: 'Haven', x: save.base.x, z: save.base.z }
      p.target = p.base
      p.recovered = save.recovered === true
      if (p.recovered) p.kite = false
    }
  }
  p.safe = p.pos.clone()
  return p
}

function validSite(pt) {
  return Number.isFinite(pt?.x) && Number.isFinite(pt.z)
}
export const record = ({ screen, base, recovered, kite }) => ({ screen, base, recovered, kite })
export function install(p, screen) {
  p.screen = screen
  p.lee = landingSite(screen)
  p.preview = false
  p.target = p.lee || thermal
}

export function atSite(p, site, moon = 1) {
  p.moon = moon
  p.craft.copy(groundPoint(moon, site))
  p.heading = moon ? -0.42 : 0.1
  disembark(p)
}
function disembark(p) {
  p.mode = 'walk'
  p.pos.copy(p.craft)
  p.pos.x -= 10
  if (!p.moon && floor(0, p.pos.x, p.pos.z) < 1) p.pos.x += 20
  p.pos.y = floor(p.moon, p.pos.x, p.pos.z)
  p.safe.copy(p.pos)
  p.vel.setScalar(0)
  p.grounded = p.released = true
  p.glide = p.preview = false
  if (p.moon) {
    p.target = p.base || p.lee || thermal
    if (!p.kite && !p.recovered && (p.base || distance(p.pos, summit) < 65)) p.target = summit
  }
  face(p, waypoint(p))
  p.pitch = 0
}
export const facing = (p) =>
  new Vector3(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch))
export function face(p, delta) {
  p.yaw = Math.atan2(delta.x, delta.z)
  p.pitch = Math.atan2(delta.y, Math.hypot(delta.x, delta.z))
}

export function route(p) {
  if (!p.moon && p.mode === 'walk') return p.craft
  if (p.mode === 'walk' && p.target === summit && !p.kite && !p.recovered) return recorder
  return p.target
}
export function waypoint(p) {
  const site = route(p)
  if (site === p.craft) return site.clone().sub(p.pos)
  const moon = site === port ? 0 : 1
  const pt = groundPoint(moon, site, p.mode === 'walk' ? 2 : 35)
  return (moon === p.moon ? pt : across(pt, moon)).sub(p.pos)
}
export function cycle(p) {
  if (p.preview) {
    p.wide = !p.wide
    return
  }
  const list = [p.base || p.lee || thermal, cove, spur, summit]
  if (p.mode === 'walk') {
    if (!p.moon) return
    list.push(p.craft)
  } else list.push(port)
  p.target = list[(list.indexOf(p.target) + 1) % list.length]
}

export function plan(p) {
  const screen = { x: p.pos.x + Math.sin(p.yaw) * 5, z: p.pos.z + Math.cos(p.yaw) * 5, wide: p.wide }
  const site = landingSite(screen)
  const issue = !p.grounded
    ? 'Stand on solid ground'
    : Math.abs(screen.x) > 120 || Math.abs(screen.z) > 100
    ? 'Move closer to the springs'
    : slope(1, screen, 2) > 0.62
    ? 'Find a gentler slope'
    : distance(p.craft, screen) < 11
    ? 'Clear the lander'
    : !site
    ? 'No landing room over warm ice. Move west or change span.'
    : ''
  return { screen, site, issue }
}

export function alt(p) {
  const { x, y, z } = p.pos
  if (Math.hypot(x, z) > 430) return Math.hypot(x, y + worlds[p.moon].radius, z) - worlds[p.moon].radius
  return y - Math.max(0, floor(p.moon, x, z))
}

export function landingIssue(p) {
  const issue = landable(p.moon, p.pos)
  if (issue) return issue
  if (!p.moon && p.pos.x > 7 && p.pos.x < 34 && Math.abs(p.pos.z) < 29) return 'Clear the port equipment'
  if (p.moon) {
    if (
      p.screen &&
      Math.abs(p.pos.x - p.screen.x) < 10 &&
      Math.abs(p.pos.z - p.screen.z) < footprint(p.screen).width / 2 + 6
    )
      return 'Clear the screen'
    if (!p.kite && !p.recovered && distance(p.pos, recorder) < 10) return 'Clear the weather kite'
    if (p.base && distance(habitat(p), p.pos) < 10) return 'Clear the dome'
    if (wind(p) > (p.boots ? 0.34 : 0.64)) return 'Crosswind too strong'
  }
  return ''
}
export const habitat = (p) => ({ x: p.base.x + 14, z: p.base.z })
export const ready = (p) =>
  p.moon && p.screen && !p.base && warm(p.craft) && wind(p, p.craft, 0, true) < 0.2 && !landable(1, p.craft)

export function action(p) {
  if (p.preview) return 'build'
  if (p.mode === 'parked') return ready(p) ? 'unload' : 'exit'
  if (p.mode !== 'walk' || !p.grounded) return
  if (p.moon && !p.recovered) {
    if (!p.kite && distance(p.pos, recorder) < 6) return 'retrieve'
    if (p.kite && p.base && distance(p.pos, p.base) < 20) return 'return'
  }
  if (distance(p.pos, p.craft) < 12) return 'board'
}

export function interact(p, emit) {
  const command = action(p)
  if (command === 'build') {
    const { screen, issue } = plan(p)
    if (issue) return emit(issue)
    install(p, screen)
    p.target = p.craft
  } else if (command === 'board') {
    p.pos.copy(p.craft)
    p.vel.setScalar(0)
    p.mode = 'parked'
    if (p.target === p.craft) p.target = p.base || p.lee || thermal
    if (!p.moon && p.target === port) p.target = p.base || p.lee || (p.boots ? cove : spur)
    face(p, waypoint(p))
    p.pitch = clamp(p.pitch, -0.35, 0.35)
  } else if (command === 'exit') disembark(p)
  else if (command === 'unload') {
    p.base = { x: p.craft.x, z: p.craft.z, name: 'Haven' }
    disembark(p)
    p.pos.copy(groundPoint(1, { x: p.base.x + 4, z: p.base.z - 14 }))
    p.safe.copy(p.pos)
    face(p, groundPoint(1, habitat(p), 4).sub(p.pos))
  } else if (command === 'retrieve') {
    p.kite = true
    p.target = p.base || p.lee || thermal
  } else if (command === 'return') {
    p.kite = false
    p.recovered = true
  } else return
  emit(command)
}

export function recover(p, ship = false) {
  p.preview = p.glide = false
  p.vel.setScalar(0)
  p.power = p.bank = 0
  if (p.mode === 'walk') {
    if (ship) disembark(p)
    else {
      p.pos.copy(p.safe)
      p.grounded = true
    }
  } else {
    const site = p.moon ? p.base || p.lee || cove : port
    p.target = site
    p.mode = 'fly'
    p.pos.copy(groundPoint(p.moon, site, 86))
    p.pos.z -= 95
    face(p, waypoint(p))
  }
}

const axis = (keys, a, b) => Number(keys.has(a)) - Number(keys.has(b))
export function step(p, keys, dt, emit) {
  p.time += dt
  if (p.mode === 'parked') {
    if (!keys.has('KeyR')) return
    p.mode = 'fly'
    p.pos.y += 0.5
    p.vel.y = 8
    emit('launch')
  }
  const f = axis(keys, 'KeyW', 'KeyS'),
    side = axis(keys, 'KeyD', 'KeyA')
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  const shift = keys.has('ShiftLeft') || keys.has('ShiftRight')
  if (p.mode === 'fly') return fly(p, keys, dt, f, side, sin, cos, emit)
  const jump = keys.has('Space'),
    pressed = jump && p.released
  p.released = !jump
  if (pressed && p.grounded) {
    p.vel.y = p.moon ? 6 : 5.1
    p.grounded = false
    emit('jump')
  }
  if (p.options.toggle && pressed) p.glide = !p.glide
  if (!p.options.toggle) p.glide = jump
  const sailing = p.glide && p.vel.y < 0
  const brace = keys.has('KeyX') || p.preview
  const speed = sailing ? 9 : brace ? 2.4 : shift ? (p.options.fast ? 6 : 4.65) : 2.85
  const k = speed / Math.max(1, Math.hypot(f, side))
  const gust = wind(p) * (p.grounded ? (brace ? 0 : p.boots ? 1.25 : 6.6) : sailing ? 14 : 8)
  const v = p.vel,
    ease = 1 - Math.exp(-dt * (p.grounded ? 12 : 4.7))
  v.x = mix(v.x, (f * sin + side * cos) * k + gust, ease)
  v.z = mix(v.z, (f * cos - side * sin) * k, ease)
  v.y = Math.max(sailing ? -1.55 : -24, v.y - dt * (p.moon ? 6.7 : 8.7))
  const { x, y, z } = p.pos
  const move = (a, b) => {
    if (floor(p.moon, a, b) - y > Math.hypot(a - x, b - z) * 1.14 + 0.01) return false
    const pt = { x: a, z: b }
    if (distance(pt, p.craft) < 8.25 && distance(pt, p.craft) < distance(p.pos, p.craft)) return false
    if (
      p.moon &&
      p.base &&
      distance(pt, habitat(p)) < 5 &&
      distance(pt, habitat(p)) < distance(p.pos, habitat(p))
    )
      return false
    if (!p.moon && a > 11 && a < 28 && b > -25 && b < 14) return false
    p.pos.x = a
    p.pos.z = b
    return true
  }
  if (!move(x + v.x * dt, z + v.z * dt)) {
    move(x + v.x * dt, z)
    move(p.pos.x, z + v.z * dt)
  }
  const h = floor(p.moon, p.pos.x, p.pos.z)
  const delta = Math.hypot(p.pos.x - x, p.pos.z - z)
  p.pos.y += v.y * dt
  if (p.pos.y <= h || (p.grounded && p.pos.y - h < delta * 1.4 + 0.004)) {
    if (!p.grounded && v.y < -2) emit('land')
    p.grounded = true
    p.pos.y = h
    v.y = 0
    p.glide = false
    const stride = shift ? 1.93 : 1.48
    if ((p.travel % stride) + delta >= stride) emit('step')
    p.travel += delta
    if (h > 2 && Math.hypot(x, z) < 340 && (!p.moon || climate(x, z) < 0.31)) p.safe.copy(p.pos)
  } else p.grounded = false
  if (Math.hypot(x, z) > 385 || (!p.moon && p.pos.y < -0.3)) {
    recover(p)
    emit('rescue')
  }
}

function fly(p, keys, dt, f, side, sin, cos, emit) {
  const v = p.vel
  const brake = keys.has('Space'),
    lift = axis(keys, 'KeyR', 'KeyC')
  const guide = keys.has('KeyG') && !brake
  const height = alt(p)
  const range = p.pos.length()
  const near = 1 - smooth(80, 440, height)
  const target = waypoint(p)
  const d = target.length()
  p.boosting = !guide && !brake && f > 0 && height > 300 && (keys.has('ShiftLeft') || keys.has('ShiftRight'))
  const cruise = Math.min(1050, 22 + Math.max(0, height) * 0.51, 55 + range * 0.62)
  const speed = cruise * (p.boosting ? 1.8 : 1)
  const drift = wind(p, p.pos, height) * (p.boots ? 15 : 8)
  const aim = facing(p)
  const desired = new Vector3()
  if (guide) {
    desired.copy(target).setLength(Math.min(speed, d * 1.14))
    const local = (p.target === port ? 0 : 1) === p.moon
    if (local && d > 36) desired.y = Math.max(desired.y, (Math.min(75, d * 0.55) - height) * 1.7)
    desired.clampLength(0, speed)
    const yaw = Math.atan2(target.x, target.z)
    if (Math.hypot(target.x, target.z) > 12)
      p.yaw += Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * Math.min(1, dt * 3)
    const pitch =
      local && d < 45 ? -0.53 : clamp(Math.atan2(target.y, Math.hypot(target.x, target.z)), -0.68, 0.62)
    p.pitch = mix(p.pitch, pitch, dt * 3)
  } else if (!brake) {
    if (height < 65 && range < 550) {
      aim.set(sin, Math.max(0, aim.y), cos).normalize()
    }
    desired.copy(aim).multiplyScalar(f)
    desired.x += side * cos
    desired.z -= side * sin
    desired.y += lift
    desired.clampLength(0, 1).multiplyScalar(speed)
  }
  if (!brake && lift < 0 && height < 100) desired.y = -Math.min(28, 3 + height * 0.66)
  const active = guide || f || side || lift
  const response = brake
    ? 3.8
    : guide
    ? mix(1.6, 4, near)
    : active
    ? mix(0.55, 2.5, near)
    : mix(0.006, 2, near)
  desired.x += drift * (brake ? 0.18 : guide ? 0.38 : 1)
  v.lerp(desired, 1 - Math.exp(-response * dt))
  v.clampLength(0, Math.max(speed, cruise * (1.23 + 0.57 * smooth(350, 1800, height))))
  p.power = mix(p.power, brake ? -0.7 : active ? 1 : 0, dt * 5)
  const turn = Math.atan2(Math.sin(p.yaw - p.heading), Math.cos(p.yaw - p.heading))
  p.heading += clamp(turn * 5, -2.9, 2.9) * dt
  p.nose = mix(p.nose, p.pitch, dt * 5)
  p.bank = mix(
    p.bank,
    clamp(-turn * 1.4 - ((v.x * cos - v.z * sin) / speed) * 0.37, -0.55, 0.55) * smooth(1, 26, height),
    dt * 4
  )
  p.pos.addScaledVector(v, dt)
  const t = worlds[p.moon].tilt
  const north = p.pos.y * Math.sin(t) + p.pos.z * Math.cos(t)
  if ((p.moon ? -north : north) > passage / 2) {
    face(p, across(facing(p), p.moon, false))
    p.heading = p.yaw
    p.nose = p.pitch
    v.copy(across(v, p.moon, false))
    p.pos.copy(across(p.pos, p.moon))
    p.moon = 1 - p.moon
    emit('cross')
  }
  const clearance = alt(p)
  const localRange = distance(p.pos, port)
  const safety = 305 * smooth(365, 570, localRange)
  if (safety > 1.3 && clearance < safety) {
    const radius = worlds[p.moon].radius
    const normal = p.pos.clone()
    normal.y += radius
    normal.normalize()
    v.addScaledVector(normal, Math.max(0, -v.dot(normal)))
    p.pos.addScaledVector(normal, safety - clearance)
  } else if (clearance < 1.3) {
    const issue = landingIssue(p)
    if (!issue && lift < 0 && Math.hypot(v.x, v.z) < 6 && v.y > -9) {
      p.mode = 'parked'
      p.craft.copy(p.pos)
      p.craft.y = p.pos.y = floor(p.moon, p.pos.x, p.pos.z)
      p.nose = 0
      v.setScalar(0)
      p.power = p.bank = 0
      emit('landed')
    } else {
      p.pos.y += 1.3 - clearance
      if (v.y < 0) v.y = 0
      if (lift < 0 && p.time > (p.retry || 0)) {
        emit(issue || 'Brake before touchdown')
        p.retry = p.time + 3
      }
    }
  }
}
