import { clamp } from './world.js'
import {
  climate,
  recorder,
  floor,
  footprint,
  port,
  cove,
  spur,
  summit,
  thermal,
  wind,
  worlds,
  distance,
} from './strait.js'
import { action, facing, landingIssue, plan, route, waypoint, alt } from './crossing.js'
import { Vector3 } from 'three'

export const $ = (id) => document.getElementById(id)
const ctx = $('map').getContext('2d')
ctx.scale(2, 2)
const ground = document.createElement('canvas')
ground.width = ground.height = 300
const g = ground.getContext('2d')
const img = g.createImageData(300, 300)
for (let i = 0; i < 90000; i++) {
  const x = ((i % 300) - 150) * 2,
    z = (150 - Math.floor(i / 300)) * 2,
    h = floor(1, x, z)
  const t = climate(x, z),
    light = clamp((floor(1, x + 2, z) - h) * 0.18, -0.3, 0.3)
  const v = (1 + light) * (h % 13 < 1 ? 0.73 : 1)
  img.data.set([(25 + t * 151) * v, (81 + t * 6) * v, (99 - t * 39) * v, 255], i * 4)
}
g.putImageData(img, 0, 0)
const px = (x) => 150 + x / 2,
  pz = (z) => 150 - z / 2
function map(p, proposal, cursor) {
  const zoom = !!proposal
  ctx.save()
  ctx.drawImage(ground, zoom ? 90 : 0, zoom ? 90 : 0, zoom ? 120 : 300, zoom ? 120 : 300, 0, 0, 300, 300)
  if (zoom) {
    ctx.translate(150, 150)
    ctx.scale(2.5, 2.5)
    ctx.translate(-150, -150)
  }
  ctx.fillStyle = '#58fff180'
  ctx.strokeStyle = '#93ffed'
  ctx.beginPath()
  ctx.ellipse(150, 150, 22, 20.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  const screen = proposal?.screen || p.screen
  if (screen) {
    const { length, width } = footprint(screen)
    const left = px(screen.x),
      top = pz(screen.z) - width / 4
    ctx.fillStyle = proposal?.issue ? '#ff876879' : '#c0fffba8'
    ctx.fillRect(left, top, length / 2, width / 2)
    ctx.fillStyle = '#ffcf71'
    ctx.fillRect(left - 1, top, 2, width / 2)
  }
  function pin(site, color, size) {
    ctx.fillStyle = color
    ctx.strokeStyle = '#06182f'
    ctx.beginPath()
    ctx.arc(px(site.x), pz(site.z), size, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  for (const s of [cove, spur, summit, thermal]) {
    if (zoom && s !== spur) continue
    pin(s, '#ffd57c', zoom ? 1.6 : 3)
    ctx.fillStyle = '#fff'
    ctx.font = (zoom ? '6' : '12') + 'px Outfit'
    ctx.shadowColor = '#071427'
    ctx.shadowBlur = 6
    ctx.fillText(s === thermal ? 'Warm ice' : s.name, px(s.x) + (s === summit ? -68 : 5), pz(s.z) - 3)
  }
  const site = proposal ? proposal.site : p.base || p.lee
  if (site) pin(site, '#80ffed', zoom ? 3 : 5)
  if (cursor) {
    ctx.lineWidth = 1.2
    ctx.strokeStyle = '#fff'
    ctx.beginPath()
    ctx.arc(px(cursor.x), pz(cursor.z), 7, 0, 2 * Math.PI)
    ctx.moveTo(px(cursor.x) - 12, pz(cursor.z))
    ctx.lineTo(px(cursor.x) + 12, pz(cursor.z))
    ctx.moveTo(px(cursor.x), pz(cursor.z) - 12)
    ctx.lineTo(px(cursor.x), pz(cursor.z) + 12)
    ctx.stroke()
    const forecast = wind({ ...p, moon: 1 }, cursor, 0, true)
    const limit = p.boots ? 0.34 : 0.64
    const issue = landingIssue({ ...p, moon: 1, pos: cursor })
    const condition =
      (issue && issue !== 'Crosswind too strong') ||
      (forecast <= limit
        ? 'Stable approach'
        : forecast * 0.68 <= limit
        ? 'Land between gusts'
        : 'Too windy to land')
    $('survey').textContent = condition + '   ·   ' + Math.round(distance(cursor, thermal)) + ' m to springs'
  }
  $('survey').hidden = !cursor
  if (p.moon) {
    if (p.mode === 'walk') pin(p.craft, '#ffb05e', zoom ? 2 : 4)
    ctx.translate(px(p.pos.x), pz(p.pos.z))
    ctx.rotate(p.yaw)
    if (zoom) ctx.scale(0.5, 0.5)
    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.moveTo(0, -9)
    ctx.lineTo(-5, 5)
    ctx.lineTo(0, 3)
    ctx.lineTo(5, 5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
  $('legend').textContent = proposal
    ? 'Gold line  /  Screen     ·     Pale area  /  Shelter\nMint dot  /  Habitat landing'
    : 'Rust  /  Gale     ·     Blue  /  Calm     ·     Mint  /  Warm ice'
}

const metric = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m')
export function hud(p, keys, camera, group, chart) {
  const foot = p.mode === 'walk',
    park = p.mode === 'parked',
    a = action(p),
    h = alt(p)
  const proposal = p.preview ? plan(p) : null
  const aim = waypoint(p)
  const site = route(p)
  const local = site === p.craft || (site === port ? 0 : 1) === p.moon
  const gap = local ? distance(p.pos, site) : aim.length()
  const issue = landingIssue(p)
  const gale = wind(p)
  const speed = p.vel.length()
  const command = keys.has('KeyG')
  const spring = distance(p.pos, port)
  const nav = site === p.craft ? 'Kestrel' : site.name
  const windLabel = gale > 0.64 ? 'Gale' : gale > 0.34 ? 'Crosswind' : 'Sheltered'
  $('area').textContent =
    (h > 1200 ? 'Transfer' : worlds[p.moon].name) +
    '   /   ' +
    (foot ? 'On foot' : park ? 'On deck' : 'Kestrel 07')
  $('gear').textContent =
    (p.boots ? 'Ice cleats' : 'Trim vanes') +
    '   /   ' +
    (p.kite ? 'Recorder' : p.base ? 'Bay empty' : 'Habitat')
  $('status').textContent =
    p.moon && h < 120
      ? windLabel +
        '  ·  ' +
        Math.round(100 * gale) +
        '% east' +
        (p.recovered ? '   /   4s forecast ' + Math.round(wind({ ...p, time: p.time + 4 }) * 100) + '%' : '')
      : 'Q   Cycle bearing     ·     Tab   Plot route'
  let goal, detail, prompt
  if (p.base) {
    goal = p.recovered ? 'Weather link online' : p.kite ? 'Bring the recorder to Haven' : 'Haven is open'
    detail = p.recovered
      ? 'The ridge forecast is on your wind display. Explore freely.'
      : p.kite
      ? 'Return to the habitat on foot to connect it.'
      : 'Optional   /   Recover the weather kite on the north ridge.'
  } else if (!p.moon) {
    goal = foot ? 'Board the Kestrel' : 'Cross to Vesper'
    detail = foot
      ? 'Carry a windbreak and a folded habitat to the moon.'
      : p.screen
      ? 'Your windbreak is still standing. Aim for the shelter.'
      : 'South Cove is calm. Split Spur is closer but exposed.'
  } else if (a === 'unload') {
    goal = 'Establish Haven'
    detail = 'Stable ground. The windbreak is holding.'
  } else if (p.preview) {
    goal = p.wide ? 'Wide screen' : 'Long shelter'
    detail = 'Face the anchor point. Cover warm ice east of the screen.'
  } else if (p.screen) {
    goal = foot ? 'Return to the lander' : 'Land in your shelter'
    detail = foot
      ? 'The screen is up. Fly the habitat into the lit circle.'
      : 'Set down on protected warm ice to deploy the habitat.'
  } else if (foot) {
    goal = 'Shelter the hot springs'
    detail = 'Set a windbreak west of the warm ice. Hold X to brace.'
  } else {
    goal = 'Find a landing on Vesper'
    detail = 'Reach the springs on foot. Orange terrain on the map is exposed.'
  }
  if (foot && p.moon && !p.preview && site === recorder && gap < 70) {
    goal = 'Recover the weather kite'
    detail = 'Hold X and walk into the gale to reach the orange recorder.'
  }
  if (a === 'return') detail = 'Connect the recorder to forecast gusts here.'
  if (p.kite && !p.base && !p.preview) detail += ' Haven can read the recorder.'
  if (site === port && !foot && a !== 'unload') {
    goal = 'Return to Crown Port'
    detail = 'Approach the coastal landing deck on Lysara.'
  }
  if (a === 'build')
    prompt = (proposal.issue || 'E   Deploy windbreak') + '\nQ   Change span     ·     B   Cancel'
  else if (a === 'unload') prompt = 'E   Unfold habitat'
  else if (a === 'retrieve') prompt = 'E   Collect kite recorder'
  else if (a === 'return') prompt = 'E   Connect weather recorder'
  else if (a === 'board') prompt = 'E   Board Kestrel'
  else if (park) prompt = 'R   Hold to lift off     ·     E   Step out'
  else if (foot)
    prompt = !p.moon
      ? 'WASD   Walk     ·     Mouse or arrows   Look'
      : p.base
      ? 'Shift   Run     ·     Space   Glide     ·     Q   Bearing'
      : (spring < 122 ? 'B   Preview windbreak' : 'Shift   Run') +
        '     ·     X   Brace     ·     Q   Bearing'
  else if (local && h < 105 && gap < 65)
    prompt = (issue || 'Landing clear') + '\nC   Descend     ·     G + C   Centre and land'
  else if (h > 110 && distance(p.pos, port) > 365 && h < 375 && !command)
    prompt = 'Outside landing terrain    ·    G   Rejoin course'
  else if (command) prompt = 'Guidance engaged     ·     Release G to steer'
  else if (h > 300) prompt = 'Shift + W   Boost     ·     Space   Brake     ·     G   Guide'
  else prompt = 'W   Thrust     ·     Space   Brake     ·     Hold G   Guide to bearing'
  if (chart) {
    goal = 'Plot a landing'
    detail =
      'Move the crosshair with the mouse or arrow keys. Check the wind and slope, then mark any spot on Vesper. Time is paused.'
    prompt = 'Click or Enter   Mark bearing     ·     Tab   Close'
  }
  $('goal').textContent = goal
  $('detail').textContent = detail
  $('prompt').textContent = prompt
  $('instruments').textContent = foot
    ? p.preview
      ? 'Wind blows east\n' + (proposal?.site ? 'Landing in reach' : 'No landing yet')
      : p.moon
      ? (p.glide ? 'Gliding' : keys.has('KeyX') ? 'Braced' : 'On ice') +
        '\n' +
        (p.base
          ? 'Haven online'
          : p.screen
          ? 'B   Reposition screen'
          : p.boots
          ? 'Cleats fitted'
          : 'Hold X to brace')
      : 'Shift   Run\nSpace   Jump'
    : metric(speed) +
      '/s    ·    ' +
      metric(h) +
      ' up\n' +
      (park
        ? 'Gear locked'
        : h < 85
        ? 'R   Rise    /    C   Lower'
        : command
        ? 'Course assist'
        : keys.has('Space')
        ? 'Braking'
        : p.boosting
        ? 'Boost'
        : keys.has('KeyW')
        ? 'Thrust'
        : 'Coasting')
  $('guide').hidden = !chart && !proposal
  $('hud').classList.toggle('planning', !!chart)
  if (!$('guide').hidden) map(p, chart ? null : proposal, chart)
  function project(delta, node, clip) {
    const pt = new Vector3(delta.x, delta.y, -delta.z)
    const point = pt
      .add(new Vector3(p.pos.x, p.pos.y, -p.pos.z))
      .applyMatrix4(group.matrixWorld)
      .applyMatrix4(camera.matrixWorldInverse)
    if (point.z > 0) {
      point.x = (point.x > 0 ? 1 : -1) * 100
      point.z = -1
    }
    point.applyMatrix4(camera.projectionMatrix)
    node.hidden = !clip && (Math.abs(point.x) > 0.93 || Math.abs(point.y) > 0.82)
    node.style.left = clamp((point.x + 1) * 50, 11, 89) + '%'
    node.style.top = clamp((1 - point.y) * 50, 22, 72) + '%'
    return Math.abs(point.x) > 0.84
  }
  if (foot) {
    $('sight').style.left = $('sight').style.top = '50%'
    $('sight').hidden = false
  } else project(facing(p).multiplyScalar(3000), $('sight'), false)
  const mark = $('marker')
  if (local && !foot) aim.y -= 34
  if (foot && site === p.craft) aim.y += 3
  const off = project(aim, mark, true)
  mark.hidden = !!chart || !!proposal || (!!a && gap < 13) || (local && !foot && gap < 10)
  mark.lastElementChild.textContent =
    (off ? (parseFloat(mark.style.left) < 50 ? '‹  ' : '›  ') : '') + nav + '  ·  ' + metric(gap)
  if (!chart && !foot && speed > 8) project(p.vel.clone().setLength(440), $('velocity'), false)
  else $('velocity').hidden = true
}
