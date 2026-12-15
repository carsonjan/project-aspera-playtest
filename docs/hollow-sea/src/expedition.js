import {
  ground,
  pathDistance,
  clamp,
  smooth,
  mix,
  tunnel,
  dist,
  tide,
  posts,
  lines,
  cableHeight,
  trails,
} from './world.js'

export const goals = [
  'Find the receiver above the cave',
  'Reach the receiver under the stone arch',
  'Reach the summit transmitter',
  'Transmission complete',
]
export const bearings = ['the stone arch', 'the small white moon', 'the ringed planet']
export const lifts = [
  [111, 476],
  [161, 532],
  [88, 606],
  [-119, 638],
  [-10, 725],
]
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const signal = (p) => {
  const [yaw, pitch] =
    p.stage === 0
      ? [Math.atan2(16 - p.x, 412 - p.z), 0.089]
      : p.stage === 1
        ? [-0.264, 0.237]
        : [0.448, 0.314]
  const dx = angle(yaw - p.yaw),
    dy = pitch - p.pitch
  return { dx, dy, error: Math.hypot(dx, dy) }
}

export function explorer(built = 0) {
  const [x, z] = trails[0][0],
    y = ground(x, z)
  return {
    x,
    z,
    y,
    vx: 0,
    vz: 0,
    vy: 0,
    yaw: 0.05,
    pitch: 0.02,
    onFoot: true,
    sailing: false,
    stage: 0,
    tuning: false,
    lock: 0,
    kit: true,
    built,
    ride: null,
    time: 0,
    travel: 0,
    safe: { x, z, y },
    footfall: 0,
    lift: false,
    released: true,
    answeredAt: null,
    leftScope: false,
  }
}

export function nearby(p) {
  if (p.ride) return
  if (p.tuning) return { kind: 'cancel', label: 'Stop listening' }
  if (!p.onFoot) return
  if (p.stage < 3 && dist(p, posts[p.stage]) < 6.5)
    return { kind: 'tune', label: p.stage === 2 ? 'Transmit the call' : 'Tune receiver' }
  for (const [i, pair] of lines.entries())
    for (const [side, end] of pair.entries()) {
      if (dist(p, end) > 5) continue
      const built = !!(p.built & (1 << i))
      const label = built ? 'Ride cable' : p.kit ? 'Install your only cable' : 'No cable left'
      return { kind: built ? 'ride' : p.kit ? 'build' : 'empty', i, side, label }
    }
}

export function interact(p, emit) {
  const a = nearby(p)
  if (!a) return
  if (a.kind === 'tune' || a.kind === 'cancel') {
    p.tuning = !p.tuning
    p.lock = 0
    p.vx = p.vz = 0
    emit(a.kind)
  } else if (a.kind === 'build') {
    p.kit = false
    p.built |= 1 << a.i
    emit('build')
  } else if (a.kind === 'ride') {
    const [from, to] = a.side ? [...lines[a.i]].reverse() : lines[a.i]
    p.ride = { from, to, t: 0, start: [p.x, p.z, p.y] }
    p.yaw = Math.atan2(to[0] - from[0], to[1] - from[1])
    p.pitch = Math.atan2(to[2] - from[2], dist(p, to))
    p.vx = p.vz = p.vy = 0
    p.sailing = p.lift = false
    emit('ride')
  }
}

function ride(p, dt, emit) {
  const r = p.ride,
    { start, from, to } = r
  r.t += dt
  const t = smooth(0, 1, r.t / 12)
  const grab = smooth(0, 1, r.t),
    lower = smooth(11, 12, r.t)
  p.x = mix(start[0], mix(from[0], to[0], t), grab)
  p.z = mix(start[1], mix(from[1], to[1], t), grab)
  const y = cableHeight(from, to, t) - 2.28
  p.y = mix(mix(start[2], y, grab), ground(...to), lower)
  if (r.t >= 12) {
    p.ride = null
    p.safe = { x: p.x, y: p.y, z: p.z }
    p.onFoot = true
    emit('arrive')
  }
}

export function recover(p) {
  Object.assign(p, p.safe, {
    vx: 0,
    vy: 0,
    vz: 0,
    onFoot: true,
    ride: null,
    tuning: false,
    sailing: false,
    lift: false,
  })
}

function allowed(p, x, z, solids) {
  if (z < -154) return false
  if (z < -26) {
    const cave = tunnel(z)
    if (Math.abs(x - cave.x) > cave.width - 1.34) return false
  }
  if (ground(x, z) - p.y > Math.hypot(x - p.x, z - p.z) * 0.96 + 0.008) return false
  for (const obj of solids) {
    const d2 = (x - obj.x) ** 2 + (z - obj.z) ** 2
    if (
      d2 < (obj.r + 0.23) ** 2 &&
      p.y < (obj.top ?? Infinity) &&
      d2 <= (p.x - obj.x) ** 2 + (p.z - obj.z) ** 2
    )
      return false
  }
  return true
}

export function tick(p, keys, dt, solids, emit) {
  p.time += dt
  if (p.ride) return ride(p, dt, emit)
  if (p.tuning) {
    p.lock = signal(p).error < 0.09 ? p.lock + dt : 0
    if (p.lock > 1.3) {
      p.stage++
      p.tuning = false
      if (p.stage === 3) p.answeredAt = p.time
      emit('lock')
    }
  }
  const f = Number(keys.has('KeyW')) - Number(keys.has('KeyS'))
  const r = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  const sail = keys.has('Space')
  const water = tide(p.time)
  p.lift = lifts.some((a) => dist(p, a) < 7.5 && p.y < ground(...a) + 23)
  if (!sail) p.released = true
  if (p.onFoot && sail && !p.tuning && (p.released || p.lift)) {
    p.vy = 5.1
    p.released = false
    p.onFoot = false
    emit('jump')
  }
  p.sailing = sail && !p.onFoot && (p.vy < 0 || p.lift)
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight')
  const wading = water > p.y + 0.06
  const speed = p.tuning ? 0 : p.sailing ? 7.4 : (running ? 4.65 : 2.85) * (wading ? 0.7 : 1)
  const k = speed / Math.max(1, Math.hypot(f, r))
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw)
  const ease = 1 - Math.exp(-dt * (p.onFoot ? 12 : 4.7))
  p.vx = mix(p.vx, (f * sin + r * cos) * k, ease)
  p.vz = mix(p.vz, (f * cos - r * sin) * k, ease)
  const x = p.x + p.vx * dt,
    z = p.z + p.vz * dt,
    oldX = p.x,
    oldZ = p.z
  if (allowed(p, x, z, solids)) {
    p.x = x
    p.z = z
  } else {
    if (allowed(p, x, p.z, solids)) p.x = x
    if (allowed(p, p.x, z, solids)) p.z = z
  }
  const below = ground(p.x, p.z)
  const delta = Math.hypot(p.x - oldX, p.z - oldZ)
  if (p.sailing && p.lift) p.vy = mix(p.vy, 6, 1 - Math.exp(-dt * 3))
  else p.vy = Math.max(p.sailing ? -1.55 : -24, p.vy - dt * 8.7)
  p.y += p.vy * dt
  if (p.y <= below || (p.onFoot && p.y - below < delta * 1.24 + 0.004)) {
    if (!p.onFoot && p.vy < -2) emit('land')
    p.onFoot = true
    p.vy = 0
    p.y = below
    p.sailing = false
    p.footfall += delta
    p.travel += delta
    if (p.footfall > (running ? 1.93 : 1.48)) {
      p.footfall = 0
      emit(wading ? 'splash' : 'step')
    }
    if (p.y > 1.7 && pathDistance(p.x, p.z) < 4) p.safe = { x: p.x, y: p.y, z: p.z }
  } else p.onFoot = false
  if (p.y < water - 0.75 || p.y < -1.25) {
    recover(p)
    emit('rescue')
  }
}

// A compass bearing, not a route planner. Crossings remain the player's choice.
export function bearing(p) {
  let point = posts[Math.min(p.stage, 2)]
  if (p.stage === 1 && p.z < 195 && (p.x > 12 || p.z < 125)) point = lines[0][0]
  if (p.stage === 2 && p.z < 493 && p.x < 32) point = lines[1][0]
  return {
    tower: point === lines[p.stage - 1]?.[0],
    distance: Math.round(dist(p, point)),
    turn: angle(Math.atan2(point[0] - p.x, point[1] - p.z) - p.yaw),
  }
}
