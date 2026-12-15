import * as T from 'three'
import { clamp, smooth, heights, makeMap, ground, tide, posts } from './world.js'
import { paint } from './geometry.js'
import { atmosphere, addSky } from './sky.js'
import { terrain, geology } from './land.js'
import { shadows, scatter, lamps, motes } from './life.js'
import { stations } from './stations.js'
import { migration, updrafts } from './flight.js'
import { explorer, interact, recover, tick } from './expedition.js'
import { $, announce, describe, introduce, updateHud } from './interface.js'
import { ambience, audible, cue, pauseSound, resumeSound, toggleSound } from './sound.js'

const canvas = $('canvas'),
  menu = $('#menu'),
  start = $('#start'),
  help = $('#help'),
  stats = $('#stats')
const label = start.querySelector('span')
const context = canvas.getContext('webgl2', { antialias: true, alpha: false })
if (!context) {
  $('#caption').textContent = 'WebGL 2 is unavailable. Check browser graphics acceleration.'
  start.hidden = true
  throw Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({ canvas, context })
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(65, 1, 0.09, 2100)
const uniforms = atmosphere()
const material = paint(uniforms)
const solids = []
makeMap()
addSky(scene, uniforms, heights)
terrain(scene, paint(uniforms, 'TERRAIN'))
geology(scene, paint(uniforms, 'ROCK'), solids)
const glows = [],
  shade = shadows(uniforms)
const cables = stations(scene, material, glows, solids, shade)
const detail = scatter(scene, material, glows, solids, shade)
lamps(scene, uniforms, glows)
motes(scene, uniforms)
updrafts(scene, uniforms)
const fly = migration(scene, uniforms)
const measuring = false
export let player
let active = false,
  previous = 0,
  eye = 0,
  answered = false,
  confirmRestart = false
function resize() {
  const width = measuring ? 1280 : innerWidth,
    height = measuring ? 720 : innerHeight
  const scale = Math.min(1, 1280 / width, 720 / height)
  renderer.setSize(Math.round(width * scale), Math.round(height * scale), false)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  if (player && !active) renderer.render(scene, camera)
}
resize()
window.addEventListener('resize', resize)

const storageKey = 'aspera.hollow-sea.cables.v1'
function readLines() {
  try {
    return Number(localStorage.getItem(storageKey)) & 3
  } catch {
    return 0
  }
}
function showLines(mask) {
  cables.forEach((mesh, i) => (mesh.visible = !!(mask & (1 << i))))
}
showLines(readLines())
let lockTime = -Infinity
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const keys = new Set()

function emit(event) {
  if (event === 'tune' || event === 'cancel' || (event === 'lock' && player.stage !== 3)) {
    $('#fade').animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 430 })
  }
  describe(player, event)
  cue(event)
  if (event === 'build') {
    player.built |= readLines()
    showLines(player.built)
    try {
      localStorage.setItem(storageKey, String(player.built))
    } catch {
      announce(player, 'Browser storage unavailable. The cable will last for this session.')
    }
  }
}

function startGame(fresh = false) {
  const newRun = !player || fresh
  if (newRun) {
    player = explorer(readLines() | (player?.built ?? 0))
    showLines(player.built)
    answered = false
    eye = player.y
    introduce(player)
  }
  previous = performance.now()
  active = true
  menu.hidden = true
  $('#hud').hidden = false
  resumeSound(newRun)
  if (canvas.requestPointerLock) {
    try {
      canvas.requestPointerLock()?.catch(unlocked)
    } catch {
      unlocked()
    }
  } else unlocked()
}
function unlocked() {
  if (active && player.time > 19)
    announce(player, 'Drag to look around, or use the arrow keys. Press P to pause.')
}
function pause() {
  if (!active || measuring) return
  keys.clear()
  active = false
  pauseSound()
  if (document.pointerLockElement) document.exitPointerLock()
  menu.hidden = false
  $('#hud').hidden = true
  $('#actions').hidden = false
  $('#chapter').innerHTML = '<i></i> Expedition paused'
  $('#caption').textContent = player.stage === 3 ? 'Transmission complete' : 'The Hollow Sea'
  label.textContent = 'Resume'
  confirmRestart = false
  $('#restart').textContent = 'New expedition'
}
function sound() {
  toggleSound()
  $('#sound').setAttribute('aria-pressed', String(audible))
  if (active) announce(player, audible ? 'Sound on' : 'Sound off', 2)
}
$('#sound').onclick = sound
$('#controls').onclick = () => help.showModal()
start.onclick = () => startGame()
$('#return').onclick = () => {
  recover(player)
  eye = player.y
  startGame()
}
$('#restart').onclick = () => {
  if (confirmRestart) startGame(true)
  else {
    confirmRestart = true
    $('#restart').textContent = 'Restart and keep cables?'
  }
}
start.disabled = false
label.textContent = 'Begin expedition'
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) lockTime = performance.now()
  else pause()
})
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
document.addEventListener('mousemove', (e) => {
  if (!active || measuring || (!document.pointerLockElement && !e.buttons)) return
  // Discard a cursor recenter event when Chrome acquires mouse capture.
  if (performance.now() - lockTime < 300 && Math.hypot(e.movementX, e.movementY) > 120) return
  const rate = player.tuning ? 0.0016 : 0.0022
  player.yaw += e.movementX * rate
  player.pitch = clamp(player.pitch - e.movementY * rate, -1.45, 1.45)
})
document.addEventListener('keydown', (e) => {
  if (measuring || help.open || e.altKey || e.metaKey || e.ctrlKey) return
  if (e.code === 'KeyM' && !e.repeat) sound()
  if (e.code === 'KeyF' && !e.repeat) stats.hidden = !stats.hidden
  if (!active) {
    if (e.code === 'Enter' && !e.repeat && document.activeElement.tagName !== 'BUTTON') startGame()
    return
  }
  e.preventDefault()
  keys.add(e.code)
  if (e.repeat) return
  if (e.code === 'KeyE') interact(player, emit)
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
})
document.addEventListener('keyup', (e) => keys.delete(e.code))

function move(dt) {
  const p = player
  const turn = dt * (p.tuning ? 0.78 : 1.84)
  p.yaw += turn * (Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')))
  p.pitch = clamp(p.pitch + turn * (Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))), -1.45, 1.45)
  const steps = Math.ceil(dt * 90)
  for (let i = 0; i < steps; i++) tick(p, keys, dt / steps, solids, emit)
  if (p.answeredAt !== null && !answered && p.time - p.answeredAt > 5) {
    answered = true
    emit('answer')
  }
  const bob =
    !reduceMotion.matches && p.onFoot && !p.ride
      ? 0.033 * Math.sin(p.travel * 3.75) * clamp(Math.hypot(p.vx, p.vz) / 2)
      : 0
  eye = Math.abs(eye - p.y) > 1.5 ? p.y : eye + (p.y - eye) * (1 - Math.exp(-dt * 22))
  // The receiver's lens clears the dish, even when approached from behind.
  if (
    p.answeredAt !== null &&
    !p.leftScope &&
    (p.time - p.answeredAt > 22 || p.vx * p.vx + p.vz * p.vz > 0.04 || !p.onFoot)
  ) {
    p.leftScope = true
    $('#fade').animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 430 })
  }
  if (p.tuning || (p.answeredAt !== null && !p.leftScope)) {
    const [x, z] = posts[Math.min(p.stage, 2)]
    camera.position.set(x, ground(x, z) + 6.8, -z - 1.1)
  } else camera.position.set(p.x, eye + 1.72 + bob, -p.z)
  camera.rotation.set(p.pitch, -p.yaw, 0, 'YXZ')
  uniforms.inside.value = 1 - smooth(-50, -25, p.z)
  uniforms.answer.value = p.answeredAt === null ? 0 : smooth(0, 6, p.time - p.answeredAt)
  fly(p)
  ambience(p)
  updateHud(p, keys, emit)
}

let frames = 0,
  measured = 0
function frame(time) {
  requestAnimationFrame(frame)
  if (!active && player) return
  if (active) move(clamp((time - previous) / 1000, 0, 0.1))
  else if (!player) {
    camera.position.set(-5, ground(-5, 12) + 3.9, -12)
    camera.rotation.set(0.067, -0.065, 0, 'YXZ')
  }
  previous = time
  uniforms.clock.value = player ? player.time : time / 1000
  uniforms.flood.value = tide(uniforms.clock.value)
  detail(camera)
  renderer.render(scene, camera)
  frames++
  if (!measuring && time - measured >= 1000) {
    stats.textContent =
      Math.round((frames * 1000) / (time - measured)) + ' FPS · ' + canvas.width + ' × ' + canvas.height
    measured = time
    frames = 0
  }
}
requestAnimationFrame(frame)
