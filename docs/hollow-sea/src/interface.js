import { tide } from './world.js'
import { bearing, bearings, goals, nearby, signal } from './expedition.js'

export const $ = (selector) => document.querySelector(selector)
const location = $('#location'),
  notice = $('#notice'),
  prompt = $('#prompt'),
  hint = $('#hint')
const instrument = $('#instrument'),
  heading = $('#heading'),
  reading = $('#reading'),
  target = $('#target')
const dial = $('#dial'),
  needle = $('#needle')
let expires = 0,
  hideTitle = 0,
  area = '',
  lastHint = '',
  lastPrompt = ''

export function announce(p, text, duration = 7) {
  notice.textContent = text
  expires = p.time + duration
}
function title(p, text) {
  location.querySelector('strong').textContent = text
  hideTitle = p.time + 5
}
export function introduce(p) {
  area = ''
  announce(p, 'A three-note call is coming through the rock.\nFollow the orange cable to the lookout.', 11)
  $('#fade').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1600 })
}

export function describe(p, event) {
  if (event === 'lock') {
    if (p.stage === 1)
      announce(
        p,
        'The arch is repeating the call. Reach the receiver beneath it.\nFollow the markers down the eastern slope to the cable tower.',
        12
      )
    if (p.stage === 2)
      announce(
        p,
        'The echo came back before we sent it.\nClimb to the summit dish and send all three notes.',
        10
      )
    if (p.stage === 3) announce(p, 'Signal sent. Watch the northern sky.', 5)
  }
  if (event === 'answer') {
    announce(
      p,
      'The sea answers. Dozens of voices. One is still calling from beyond the rings.\nExpedition complete. Stay and explore, or press Esc to set out again.',
      17
    )
  }
  if (event === 'build') announce(p, 'Cable installed. Future expeditions on this browser can ride it.', 5)
  if (event === 'rescue') {
    $('#fade').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 850 })
    announce(p, 'Back on dry ground. Cross the shallows as the tide falls.', 6)
  }
}

function region(p) {
  if (p.z < -26) return 'Glassroot Cavern'
  if (p.z < 105) return 'The Hollow Sea'
  if (p.z < 312) return 'The Tidal Steps'
  if (p.z < 466) return 'Echo Arch'
  if (p.z < 685) return 'The Wind Spine'
  return 'Crown Station'
}
function compass(p) {
  const deg = Math.round((p.yaw * 180) / Math.PI)
  const h = ((deg % 360) + 360) % 360
  const { turn, distance, tower } = bearing(p)
  const side = turn > 0 ? 'right' : 'left'
  const toward = Math.abs(turn) < 0.14 ? 'ahead' : Math.round((Math.abs(turn) * 180) / Math.PI) + '° ' + side
  heading.textContent =
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(h / 45) % 8] +
    '  ' +
    String(h).padStart(3, '0') +
    '°   /   ' +
    Math.round(p.y) +
    ' m ASL'
  target.textContent = goals[p.stage]
  reading.textContent =
    (p.stage === 3
      ? ''
      : (tower ? 'Cable tower' : 'Receiver') + ' · ' + distance + ' m ' + toward + '   /   ') +
    (tide(p.time) < 0.03 ? 'Low tide' : tide(p.time + 0.2) > tide(p.time) ? 'Tide rising' : 'Tide falling') +
    (p.kit ? '   /   1 cable' : '   /   No cable')
}

function tune(p) {
  const { dx, dy, error } = signal(p)
  const scale = 60 / Math.max(error, 0.22)
  needle.style.transform = 'translate(' + dx * scale + 'px,' + -dy * scale + 'px)'
  const locked = error < 0.09
  needle.style.background = locked ? '#bbffeb' : '#ffbf73'
  dial.style.borderColor = locked ? '#bbffeb' : '#fff6dbb0'
  dial.style.background =
    'radial-gradient(circle, #c4ffea73 ' +
    (p.lock / 1.3) * 69 +
    '%, transparent ' +
    ((p.lock / 1.3) * 70 + 1) +
    '%)'
  return locked ? 'Hold steady…' : 'Look toward ' + bearings[p.stage] + ' · Centre the amber light'
}

function advice(p, a, scanning) {
  if (p.tuning) return '<kbd>E</kbd> Cancel'
  if (p.ride) return 'Cable in transit'
  if (p.sailing) return p.lift ? 'Rising air · Steer with WASD' : 'Sailing · Release Space to descend'
  if (p.lift) return '<kbd>Space</kbd> Hold to ride the updraft'
  if (a?.kind === 'build' || a?.kind === 'empty') {
    if (a.i === 0)
      return a.side
        ? 'Walk west to the tidal flats'
        : 'Save the cable for the ridge by walking west at low tide'
    return 'The eastern ridge has golden updrafts · Hold Space to sail'
  }
  if (p.stage === 0 && (p.z > 39 || p.x > 26))
    return 'Tune the lookout receiver first · Hold Q for its bearing'
  if (p.stage === 1 && p.z > 458) return 'Tune the receiver under the arch first · Hold Q for its bearing'
  if (p.stage === 1 && p.z < 43 && p.x < 21) return 'Head east down the slope · Follow the amber lamps'
  if (p.stage === 2 && p.z > 565 && p.z < 595 && p.x < 5 && p.x > -50)
    return 'Follow the lamps west to Crown Station'
  if (p.y < 4 && p.z > 150 && p.z < 300) {
    if (tide(p.time) > 0.98) return 'High water · Wait on a dry island'
    return tide(p.time + 0.1) > tide(p.time)
      ? 'Rising tide · Head for dry ground'
      : 'Falling tide · Cross between the striped poles'
  }
  if (p.stage === 2 && p.z > 460 && p.z < 612 && p.x > 60)
    return '<kbd>Space</kbd> Hold to sail through gold updrafts'
  if (scanning) return 'Direct bearing · Look for a safe route'
  const look = document.pointerLockElement ? 'Mouse' : 'Drag or arrows'
  if (p.stage === 3) return ''
  if (p.time < 19)
    return (
      '<kbd>WASD</kbd> Move　 <kbd>' +
      look +
      '</kbd> Look　 <kbd>Shift</kbd> Run　 <kbd>Q</kbd> Survey　 <kbd>Esc</kbd> Pause'
    )
  if (p.time < 30 || p.time % 75 < 5) return '<kbd>Q</kbd> Hold for bearing and objective'
  return ''
}

export function updateHud(p, keys, emit) {
  const name = region(p)
  if (name !== area) {
    if (area === 'Glassroot Cavern' && name === 'The Hollow Sea') emit('vista')
    area = name
    title(p, name)
  }
  const a = nearby(p),
    scanning = keys.has('KeyQ') && !p.tuning
  instrument.hidden = !scanning
  if (scanning) compass(p)
  dial.hidden = !p.tuning
  let action = ''
  if (p.tuning) action = tune(p)
  else if (a && a.kind !== 'empty') action = '<kbd>E</kbd> ' + a.label
  if (action !== lastPrompt) prompt.innerHTML = lastPrompt = action
  const text = advice(p, a, scanning)
  if (text !== lastHint) hint.innerHTML = lastHint = text
  location.hidden = scanning || p.tuning
  location.style.opacity = hideTitle > p.time ? 1 : 0
  notice.style.opacity = expires > p.time && !p.tuning && (!action || a?.kind === 'ride') ? 1 : 0
}
