// Stipple moon: near-side features placed by their real latitude/longitude (orthographic view).
import { writeFileSync } from 'node:fs'
const rad = Math.PI / 180
const at = (lat, lon) => [Math.cos(lat * rad) * Math.sin(lon * rad), -Math.sin(lat * rad)]
// dark seas: lat, lon, radius (degrees), darkness
const MARIA = [[33,-16,19,1],[28,18,12,1],[9,31,13,1],[17,59,9,1],[-8,51,13,.95],[-15,34,7,.9],[-21,-17,12,.85],[-24,-39,7,.9],
  [18,-55,22,.95],[2,-48,16,.9],[38,-45,14,.85],[57,-18,7,.8],[58,8,7,.8],[55,28,6,.6],[13,4,7,.75],[7,-23,10,.8],[-10,-23,9,.75],[-4,15,6,.5]]
// bright ray craters: lat, lon, glow radius (degrees), ray length
const CRATERS = [[-43,-11,8,.8],[10,-20,6,.42],[8,-38,4,.28],[24,-47,3,.14],[52,-9,2,0],[16,47,3,.2],[-33,61,4,.25]]
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
const smooth = (x, y, cell) => { const i = Math.floor(x / cell), j = Math.floor(y / cell), u = x / cell - i, v = y / cell - j
  const m = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t)
  return m(m(hash(i, j), hash(i + 1, j), u), m(hash(i, j + 1), hash(i + 1, j + 1), u), v) }

function albedo(x, y) { // 0 = deep sea, 1 = bright highland
  const wx = x + (smooth(x + 9, y, .11) - .5) * .12, wy = y + (smooth(x, y + 9, .11) - .5) * .12 // ragged coasts
  let dark = 0
  for (const [lat, lon, r, k] of MARIA) {
    const [cx, cy] = at(lat, lon)
    const d = Math.hypot(wx - cx, (wy - cy) * 1.05) / Math.sin(r * rad)
    dark = Math.max(dark, k * Math.max(0, Math.min(1, (1.18 - d) / .36)))
  }
  let light = .76 - .5 * dark + (smooth(x, y, .09) - .5) * .22 + (smooth(x + 3, y + 7, .035) - .5) * .2
  for (const [lat, lon, r, len] of CRATERS) {
    const [cx, cy] = at(lat, lon), dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy)
    light += .5 * Math.max(0, 1 - d / Math.sin(r * rad))
    if (len && d < len) { const a = Math.atan2(dy, dx); light += .2 * Math.max(0, Math.sin(a * 13 + lat + smooth(x, y, .1) * 4) * Math.sin(a * 7 + lon)) * (1 - d / len) * smooth(x * 2, y, .06) * 1.6 }
  }
  return Math.max(0, Math.min(1, light))
}

const STOPS = [[0,[38,82,160]],[.3,[58,114,200]],[.55,[86,154,232]],[.78,[132,194,255]],[1,[236,248,255]]]
const colour = (v) => { const i = STOPS.findIndex(([p]) => p >= v); if (i <= 0) return `rgb(${STOPS[0][1]})`
  const [p0, a] = STOPS[i - 1], [p1, b] = STOPS[i], t = (v - p0) / (p1 - p0); return `rgb(${a.map((c, k) => Math.round(c + (b[k] - c) * t))})` }

const R = 250, C = 300, STEP = 10.4
const dots = []
for (let row = -30; row <= 30; row++) for (let col = -30; col <= 30; col++) {
  const px = col * STEP + (row % 2 ? STEP / 2 : 0), py = row * STEP * .866
  const d = Math.hypot(px, py) / R
  if (d > .975) continue
  const v = albedo(px / R, py / R) * (1 - .2 * d ** 4)
  dots.push(`<circle cx="${(C + px).toFixed(1)}" cy="${(C + py).toFixed(1)}" r="${(2.7 + v * 2.3).toFixed(2)}" fill="${colour(v)}"/>`)
}
const moon = `<circle cx="${C}" cy="${C}" r="${R + 9}" fill="none" stroke="#3f86e0" stroke-width="7"/>
<circle cx="${C}" cy="${C}" r="${R + 30}" fill="none" stroke="#6db2ff" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 19.6"/>
<g>${dots.join('')}</g>`
const svg = (body, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img" aria-label="${label}">\n${body}\n</svg>\n`
writeFileSync(process.argv[2] + '/bluemoon.svg', svg(`<rect width="600" height="600" rx="120" fill="#0b0f14"/><g transform="translate(300 300) scale(.9) translate(-300 -300)">${moon}</g>`, 'Blue Moon logo'))
writeFileSync(process.argv[2] + '/bluemoon-mark.svg', svg(moon, 'Blue Moon mark'))
console.log(dots.length, 'dots')
