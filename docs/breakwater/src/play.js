import * as T from 'three'
import { clamp, smooth } from './world.js'
import { groundPoint, spur, cove, thermal, port, wind } from './strait.js'
import {
  expedition,
  interact,
  atSite,
  alt,
  step,
  record,
  recover,
  cycle,
  face,
  waypoint,
  install,
} from './crossing.js'
import { space, surfaceMaterial } from './horizon.js'
import { kestrel } from './kestrel.js'
import { outposts } from './outpost.js'
import { cue, engines, ambience, toggleSound, audible, pauseSound, resumeSound } from './sound.js'
import { $, hud } from './instruments.js'

const measuring = false, practice = null
const key = 'aspera.breakwater.v1',
  controls = 'aspera.hollow-sea.controls.v1'
const canvas = $('view'),
  start = $('start'),
  help = $('help'),
  menu = $('menu'),
  stats = $('stats')
const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
if (!context) {
  start.textContent = 'WebGL 2 unavailable'
  throw Error('Check browser graphics acceleration')
}
const renderer = new T.WebGLRenderer({ canvas, context })
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(63, 1, 0.23, 64000)
const sky = space(scene),
  material = surfaceMaterial(sky.uniforms)
const craft = kestrel(scene, material)
const structures = outposts(sky.fields, material, sky.uniforms)
let save,
  mask = 0
try {
  if (practice === null && !measuring) save = JSON.parse(localStorage.getItem(key))
  mask = Number(localStorage.getItem(controls)) & 3
} catch {}
const options = { toggle: !!(mask & 1), fast: !!(mask & 2) }
$('toggle').checked = options.toggle
$('fast').checked = options.fast
help.onchange = () => {
  options.toggle = $('toggle').checked
  options.fast = $('fast').checked
  try {
    localStorage.setItem(controls, String(Number(options.toggle) + Number(options.fast) * 2))
  } catch {}
}
export let player = expedition(save, options)
if (player.base) {
  $('forward').hidden = false
  $('mission').textContent =
    'Haven is open on Vesper. Start at the habitat or fly from Crown Port with your chosen kit.'
} else if (player.screen)
  $('mission').textContent =
    'Your windbreak is still on Vesper. Fly the habitat to the sheltered hot springs.'
let active = false,
  begun = false,
  chart = null,
  previous = 0,
  lastLock = 0,
  noticeUntil = 0,
  finished = false
const keys = new Set(),
  reduced = matchMedia('(prefers-reduced-motion: reduce)')
function say(message, seconds = 4) {
  $('notice').textContent = message
  noticeUntil = player.time + seconds
}
function emit(event) {
  if (measuring) return
  const p = player
  if (['step', 'jump', 'land'].includes(event)) return cue(event, p)
  if (event === 'unload') {
    p.unpacked = p.time
    finished = true
    chart = null
    keys.clear()
    $('complete').hidden = false
    if (p.kite)
      $('next').textContent = 'The kite recorder is aboard. Connect it here to read the gust forecast.'
    $('forward').hidden = false
  }
  const message = {
    launch: 'Q selects your destination. Hold G for guided thrust.',
    cross: p.moon
      ? 'Vesper approach. Tab lets you plot a landing.'
      : 'Lysara approach. Crown Port is on the coast.',
    landed: 'Touchdown. The lander is anchored.',
    exit: 'Follow the gold bearing or use Tab to see the wind.',
    rescue: 'Back on safe ground.',
    build: 'Windbreak deployed. Return to Kestrel and fly into the shelter.',
    board: 'Hold R to take off. Tab opens the wind map.',
    retrieve: p.base
      ? 'Recorder secured. Bring it back to Haven.'
      : 'Recorder secured. Deploy the habitat to read it.',
    return: 'Recorder connected. Four-second gust forecast online.',
    unload: '',
  }[event]
  say(message ?? event)
  cue(event === 'unload' ? 'answer' : event === 'landed' ? 'land' : event, p)
  if (practice === null && ['build', 'unload', 'retrieve', 'return'].includes(event)) {
    try {
      localStorage.setItem(key, JSON.stringify(record(p)))
    } catch {
      say('Storage unavailable. Progress lasts in this tab.', 12)
    }
  }
}
function begin() {
  if (measuring || help.open) return
  if (!begun) {
    player.boots = $('boots').checked
    if (!player.moon && !player.screen) player.target = player.boots ? cove : spur
  }
  previous = performance.now()
  menu.hidden = true
  $('hud').hidden = false
  active = true
  resumeSound(!begun)
  begun = true
  try {
    canvas.requestPointerLock()?.catch(() => say('Drag to look, or use the arrow keys.'))
  } catch {
    say('Drag to look, or use the arrow keys.')
  }
}
function pause() {
  if (!active || measuring) return
  active = false
  keys.clear()
  chart = null
  pauseSound()
  if (document.pointerLockElement) document.exitPointerLock()
  menu.hidden = false
  $('hud').hidden = true
  $('actions').hidden = false
  $('load').hidden = true
  $('back').hidden = player.mode !== 'walk'
  $('region').textContent = 'Expedition paused'
  $('mission').textContent = $('goal').textContent + '. ' + $('detail').textContent
  start.textContent = 'Resume'
}
function reset(base) {
  player = expedition(record(player), options)
  if (base) atSite(player, player.base)
  finished = false
  chart = null
  $('complete').hidden = true
  $('notice').textContent = ''
  begun = false
  begin()
}
start.onclick = begin
$('controls').onclick = () => help.showModal()
$('restore').onclick = () => {
  recover(player)
  begin()
}
$('back').onclick = () => {
  recover(player, true)
  begin()
}
$('restart').onclick = () => reset(false)
$('forward').onclick = () => reset(true)
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) lastLock = performance.now()
  else pause()
})
function plot() {
  if (!chart) return
  player.target = { ...chart, name: 'My bearing' }
  chart = null
  keys.clear()
  say(
    player.moon || player.mode !== 'walk'
      ? 'Bearing marked. Hold G in flight to follow it.'
      : 'Bearing marked. Board Kestrel to follow it.'
  )
}
function moveCursor(dx, dz) {
  chart.x = clamp(chart.x + dx, -293, 293)
  chart.z = clamp(chart.z + dz, -293, 293)
}
document.addEventListener('mousedown', (e) => {
  if (active && chart && e.button === 0) plot()
})
document.addEventListener('mousemove', (e) => {
  if (active && chart) {
    if (document.pointerLockElement) moveCursor(e.movementX * 1.25, -e.movementY * 1.25)
    else {
      const r = $('map').getBoundingClientRect()
      chart.x = clamp(((e.clientX - r.x) / r.width - 0.5) * 600, -293, 293)
      chart.z = clamp((0.5 - (e.clientY - r.y) / r.height) * 600, -293, 293)
    }
    return
  }
  if (!active || measuring || finished || (!document.pointerLockElement && !e.buttons)) return
  const delta = Math.hypot(e.movementX, e.movementY)
  if (delta > 480 || (performance.now() - lastLock < 300 && delta > 120)) return
  player.yaw += e.movementX * 0.0022
  player.pitch = clamp(player.pitch - e.movementY * 0.0022, -1.43, 1.43)
})
document.addEventListener('keydown', (e) => {
  if (measuring || help.open || e.altKey || e.metaKey || e.ctrlKey) return
  const k = e.code
  if (k === 'KeyF' && !e.repeat) stats.hidden = !stats.hidden
  if (k === 'KeyM' && !e.repeat) {
    toggleSound()
    say(audible ? 'Sound on' : 'Sound off', 2)
  }
  if (!active) {
    if (k === 'Enter' && !e.repeat && document.activeElement.tagName !== 'BUTTON') begin()
    return
  }
  e.preventDefault()
  if (k === 'Escape' || k === 'KeyP') return pause()
  if (finished) {
    if (k === 'Enter') {
      finished = false
      $('complete').hidden = true
    }
    return
  }
  keys.add(k)
  if (e.repeat) return
  const p = player
  if (k === 'Tab') {
    keys.clear()
    const site = p.target === port ? spur : p.target
    chart = chart ? null : { x: site.x, z: site.z }
    return
  }
  if (chart) {
    if (k === 'Enter') plot()
    return
  }
  if (k === 'KeyE') interact(p, emit)
  if (k === 'KeyQ') cycle(p)
  if (k === 'KeyB' && p.moon && p.mode === 'walk' && !p.base) {
    p.preview = !p.preview
    noticeUntil = 0
  }
})
document.addEventListener('keyup', (e) => keys.delete(e.code))

function resize() {
  const w = measuring ? 1280 : innerWidth,
    h = measuring ? 720 : innerHeight
  const scale = Math.min(1, 1280 / w, 720 / h)
  renderer.setSize(Math.round(w * scale), Math.round(h * scale), false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  if (!active && begun) renderer.render(scene, camera)
}
resize()
window.addEventListener('resize', resize)
const localCamera = new T.PerspectiveCamera()
let eye = 0
function draw(p, dt) {
  const foot = p.mode === 'walk',
    title = !begun && !measuring
  const h = foot ? 0 : alt(p)
  const group = sky.fields[p.moon].group
  const ship = craft.ship,
    site = foot ? p.craft : p.pos
  if (ship.parent !== group) group.add(ship)
  ship.position.set(site.x, site.y, -site.z)
  const pitch = p.mode === 'fly' ? p.nose * smooth(3, 85, h) : 0
  ship.rotation.set(pitch, -p.heading, -p.bank, 'YXZ')
  if (title) p.boots = $('boots').checked
  craft.update(p, h)
  structures(p, h)
  if (title) {
    localCamera.position.set(-13, 32, 21)
    localCamera.lookAt(-9, 31, -4)
    if (p.moon) {
      localCamera.position.set(-42, 32, 92)
      localCamera.lookAt(-16, 26, 40)
    }
  } else if (foot) {
    const bob =
      !reduced.matches && p.grounded ? 0.034 * Math.sin(p.travel * 3.75) * clamp(p.vel.length() / 2) : 0
    eye = Math.abs(eye - p.pos.y) > 1.35 ? p.pos.y : eye + (p.pos.y - eye) * (1 - Math.exp(-dt * 22))
    localCamera.position.set(p.pos.x, eye + 1.74 + bob, -p.pos.z)
    localCamera.rotation.set(p.pitch, -p.yaw, 0, 'YXZ')
  } else {
    const low = 1 - smooth(30, 175, h)
    const viewPitch = clamp(p.pitch, -1.28, 1.25 - low * 1.13)
    localCamera.rotation.set(viewPitch - 0.13 - 0.165 * low, -p.yaw, 0, 'YXZ')
    localCamera.position
      .set(0, 10.9 + low * 4.9, 30)
      .applyEuler(new T.Euler(viewPitch, -p.yaw, 0, 'YXZ'))
      .add(ship.position)
  }
  group.updateMatrixWorld()
  camera.position.copy(localCamera.position).applyMatrix4(group.matrixWorld)
  camera.quaternion.copy(group.quaternion).multiply(localCamera.quaternion)
  camera.updateMatrixWorld()
  sky.update(p, camera, h)
  renderer.render(scene, camera)
  if (active) {
    if (p.time >= noticeUntil) $('notice').textContent = ''
    hud(p, keys, camera, group, chart)
  }
}
let count = 0,
  last = 0
function frame(t) {
  requestAnimationFrame(frame)
  if (!active && begun) return
  const p = player
  const dt = clamp((t - previous) / 1000, 0, 0.1)
  previous = t
  if (chart) {
    moveCursor(
      dt * 135 * (keys.has('ArrowRight') - keys.has('ArrowLeft')),
      dt * 135 * (keys.has('ArrowUp') - keys.has('ArrowDown'))
    )
  } else if (active && !measuring && !finished) {
    const turn = dt * (p.mode === 'fly' ? 1.12 : 1.84)
    p.yaw += turn * (keys.has('ArrowRight') - keys.has('ArrowLeft'))
    p.pitch = clamp(p.pitch + turn * (keys.has('ArrowUp') - keys.has('ArrowDown')), -1.43, 1.43)
    const steps = Math.ceil(dt * 90)
    for (let i = 0; i < steps; i++) step(p, keys, dt / steps, emit)
    if (p.mode === 'walk')
      ambience({
        ...p,
        ...p.pos,
        stage: 3,
        onFoot: p.grounded,
        sailing: p.glide,
        exposure: p.moon ? wind(p) : null,
      })
    else engines(p)
  } else p.time += dt
  draw(p, dt)
  count++
  if (!measuring && t - last >= 1000) {
    stats.textContent =
      Math.round((count * 1000) / (t - last)) + ' FPS · ' + canvas.width + ' × ' + canvas.height
    count = 0
    last = t
  }
}
start.disabled = false
start.textContent = practice === null ? 'Step onto deck' : 'Start practice'
requestAnimationFrame(frame)