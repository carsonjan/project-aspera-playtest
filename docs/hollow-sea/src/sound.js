import { clamp, smooth, tide } from './world.js'
import { signal } from './expedition.js'

let context, master, air, shore, drone, carrier, hum, echo, noise
let nextChord = 0,
  nextCall = 2,
  bar = 0
const call = [293.66, 440, 659.25]
export let audible = true
function level(node, value, time = 0.15) {
  node.gain.setTargetAtTime(value, context.currentTime, time)
}
export function toggleSound() {
  audible = !audible
  if (context) level(master, audible ? 0.56 : 0)
}

function gain(to, volume = 0) {
  const node = context.createGain()
  node.gain.value = volume
  node.connect(to)
  return node
}

function tone(hz, to, start = context.currentTime) {
  const osc = context.createOscillator()
  osc.frequency.value = hz
  osc.connect(to)
  osc.start(start)
  return osc
}

function wind(freq, q, to) {
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = q
  filter.connect(to)
  const source = context.createBufferSource()
  source.buffer = noise
  source.loop = true
  source.connect(filter)
  source.start(0, Math.random() * 4)
  return source
}

export function resumeSound(newRun) {
  if (newRun) {
    bar = nextChord = 0
    nextCall = 2
  }
  if (!context) {
    context = new AudioContext()
    master = gain(context.destination, audible ? 0.56 : 0)
    noise = context.createBuffer(1, context.sampleRate * 6, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    echo = context.createDelay()
    echo.delayTime.value = 0.47
    echo.connect(gain(master, 0.31))
    echo.connect(gain(echo, 0.32))
    air = gain(master)
    shore = gain(master)
    wind(345, 0.65, air)
    wind(1100, 0.73, shore)
    drone = gain(master)
    tone(73.42, drone)
    tone(110, drone)
    tone(110.24, drone)
    carrier = gain(master)
    hum = tone(293.66, carrier)
  }
  context.resume()
}

export function pauseSound() {
  context?.suspend()
}

function note(hz, delay, length, volume, attack = 0.04) {
  const t = context.currentTime + delay
  const env = gain(master)
  env.connect(echo)
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(volume, t + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, t + length)
  tone(hz, env, t).stop(t + length)
}

export function cue(event) {
  if (!context) return
  if (['step', 'land', 'splash', 'jump'].includes(event)) {
    const wet = event === 'splash'
    const env = gain(master)
    const t = context.currentTime
    env.gain.linearRampToValueAtTime(event === 'land' ? 0.56 : 0.32, t + 0.016)
    env.gain.exponentialRampToValueAtTime(0.0001, t + (wet ? 0.48 : 0.22))
    wind((wet ? 1500 : 290) + Math.random() * 220, 0.72, env).stop(t + 0.53)
    note(72 + Math.random() * 14, 0, 0.145, 0.074, 0.013)
  } else if (event === 'answer') {
    ;[146.83, 220, 329.63, 440, 493.88, 659.25, 880].forEach((f, i) => note(f, i * 0.55, 9, 0.107, 1.4))
  } else if (event === 'lock' || event === 'build' || event === 'vista') {
    const motif = event === 'build' ? [146.83, 293.66, 440] : call
    motif.forEach((hz, i) => note(hz, i * 0.32, 4, 0.11, 0.09))
  } else {
    note(440, 0, 0.32, 0.088)
    note(event === 'cancel' ? 293.66 : 659.25, 0.11, 0.48, 0.07)
  }
}

const chords = [
  [146.83, 220, 329.63, 493.88],
  [123.47, 185, 293.66, 440],
  [98, 146.83, 246.94, 369.99],
  [110, 164.81, 220, 329.63],
]
export function ambience(p) {
  if (!context) return
  const sky = smooth(-56, 0, p.z)
  const swell = 0.75 + 0.25 * Math.sin(p.time * 0.68)
  level(air, (0.09 + 0.15 * sky) * swell + (p.ride || p.sailing ? 0.39 : 0))
  level(shore, 0.28 * swell * (1 - clamp((p.y - tide(p.time)) / 10)))
  level(drone, 0.038 + 0.017 * Math.sin(p.time * 0.13))
  if (p.tuning) {
    const strength = 1 - clamp(signal(p).error / 1.9)
    hum.frequency.setTargetAtTime(220 + 220 * strength, context.currentTime, 0.05)
    level(carrier, 0.015 + 0.1 * strength * strength, 0.04)
  } else level(carrier, 0, 0.06)
  if (p.stage < 3 && !p.tuning && p.time > nextCall) {
    call.forEach((hz, i) => note(hz, i * 0.63, 3, 0.063, 0.25))
    nextCall = p.time + 45
  }
  if (p.time > nextChord) {
    const chord = chords[bar++ % chords.length]
    chord.forEach((hz, i) => {
      note(hz, i * 0.57, 13, 0.052, 3.6)
      note(hz * 1.002, i * 0.57, 11, 0.031, 2.8)
    })
    note(chord[3] * (sky > 0.6 ? 2 : 1), 4, 6, 0.036, 0.34)
    nextChord = p.time + 12 + Math.random() * 7
  }
}
