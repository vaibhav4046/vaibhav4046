// Draws the profile graphics (SVG) and the 3D model (STL) from GitHub data.
// Pure functions of their input, so unchanged data produces unchanged files.
import { readFileSync } from 'node:fs'
import { H, GLASS, houseShape } from './house-shape.mjs'

// Glyph outlines (Rubik and JetBrains Mono, both SIL OFL). An SVG shown through
// <img> cannot load web fonts, so all text is drawn as shapes.
const FONT = JSON.parse(readFileSync(new URL('./glyphs.json', import.meta.url), 'utf8'))

// Black ink on white paper.
const PAPER = '#f3f3f0'
const WHITE = '#0b0b0b' // main text is ink
const SOFT = '#4c4c4c'
const DEEP = '#8a8a8a'
const LINE = '#d6d6d2'

const r1 = (n) => Math.round(n * 10) / 10
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const num = (n) => n.toLocaleString('en-US')
const hash = (a, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** One SVG document that collects only the glyphs it uses. */
function doc(w, h, label, build) {
  const used = new Map()
  const width = (str, size, font = 'r', track = 0) =>
    [...str].reduce((x, c) => x + (FONT[font][c]?.[0] ?? 500) + track, -track) * (size / 1000)
  const text = (str, x, y, size, { font = 'r', fill = WHITE, anchor = 'start', track = 0, cls = '' } = {}) => {
    const total = width(str, size, font, track)
    const left = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x
    let pen = 0
    let uses = ''
    for (const c of str) {
      const glyph = FONT[font][c]
      if (glyph?.[1]) {
        const id = `${font}${c.codePointAt(0)}`
        used.set(id, glyph[1])
        uses += `<use href="#${id}" x="${Math.round(pen)}"/>`
      }
      pen += (glyph?.[0] ?? 500) + track
    }
    return `<g${cls ? ` class="${cls}"` : ''} fill="${fill}" transform="translate(${r1(left)} ${r1(y)}) scale(${(size / 1000).toFixed(4)})">${uses}</g>`
  }
  const { style = '', defs = '', body } = build({ text, width })
  const glyphs = [...used].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${xml(label)}">
<title>${xml(label)}</title>
<style>
.still{display:none}
${style}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.move{display:none}.still{display:inline}}
</style>
<defs><clipPath id="frame"><rect width="${w}" height="${h}" rx="6"/></clipPath>${defs}${glyphs}</defs>
<g clip-path="url(#frame)"><rect width="${w}" height="${h}" fill="${PAPER}"/>
${body}
</g><rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="5.5" fill="none" stroke="#111" stroke-width="1.5"/><path d="M1 16V1h15M${w - 16} 1h15v15M${w - 1} ${h - 16}v15h-15M16 ${h - 1}H1v-15" fill="none" stroke="#111" stroke-width="2"/></svg>
`
}


/* ---------- header: the portfolio's house, a neural network with the projects in its windows ---------- */
export function hero(narrow) {
  const [w, h] = narrow ? [900, 1340] : [1600, 800];
  const shape = houseShape();
  // ponytail: the window list is a copy of the portfolio's data/projects.json; fetch it here if the two drift.
  const projects = JSON.parse(readFileSync(new URL('../art/house/projects.json', import.meta.url), 'utf8')).slice(0, shape.slots.length)
  const data = (file) => `data:image/${file.endsWith('.svg') ? 'svg+xml' : 'png'};base64,${readFileSync(new URL(file, import.meta.url)).toString('base64')}`
  const scale = narrow ? 0.87 : 0.86
  const [ox, oy] = narrow ? [15, 20] : [728, h - H * scale - 6]
  return doc(w, h, 'Vaibhav Lalwani, AI engineer. A house drawn as a neural network, with the icons of the projects in its stained-glass windows.', ({ text }) => {
    const path = (pts) => 'M' + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')
    const panes = shape.panes.map((p, i) => `<path class="glass" d="${path(p.pts)}Z" fill="${p.colour}" fill-opacity="${p.alpha}"/>`).join('')
    const lines = shape.strokes.map((s, i) => `<path class="draw" pathLength="100" d="${path(s.pts)}" stroke-width="${r1(s.weight * 1.4)}" style="animation-delay:${r1(0.7 + hash(i, 8) * 0.5)}s"/>`).join('')
    const nodes = shape.strokes.flatMap((s) => s.pts).map(([x, y], i) => `<circle class="neuron" cx="${r1(x)}" cy="${r1(y)}" r="3" style="--x:${r1(hash(i, 1) * 1000 - x)}px;--y:${r1(hash(i, 2) * 720 - y)}px;animation-delay:${r1(hash(i, 3) * 0.4)}s"/>`).join('')
    const signals = shape.strokes.filter((_, i) => i % 2 === 0).map((s, i) =>
      `<path class="signal" d="${path(s.pts)}" pathLength="100" stroke="${GLASS[i % GLASS.length]}" style="animation-duration:${r1(3 + hash(i, 4) * 4)}s;animation-delay:-${r1(hash(i, 5) * 6)}s"/>`).join('')
    const icons = projects.map((p, i) => {
      const { x, y, r } = shape.slots[i]
      const colour = GLASS[p.name.length % GLASS.length]
      const face = `<clipPath id="c${i}"><circle cx="${x}" cy="${y}" r="${r - 3}"/></clipPath><circle cx="${x}" cy="${y}" r="${r - 2}" fill="#fff"/><image x="${x - r + 3}" y="${y - r + 3}" width="${2 * r - 6}" height="${2 * r - 6}" clip-path="url(#c${i})" href="${data('../art/house/' + p.icon)}"/>`
      return `<g class="rise" style="animation-delay:${r1(1.6 + (i / projects.length) * 0.9)}s"><g class="bob" style="animation-delay:-${r1(i * 0.37)}s">${face}<circle cx="${x}" cy="${y}" r="${r - 1}" fill="none" stroke="${colour}" stroke-width="3"/></g></g>`
    }).join('')
    const [x, top, anchor] = narrow ? [w / 2, 720, 'middle'] : [92, 112, 'start']
    const say = (str, y, size, opts = {}) => text(str, x, top + y, size, { anchor, ...opts })
    const bold = (str, y, size, opts) => `<g stroke="#0b0b0b" stroke-width="30">${say(str, y, size, opts)}</g>`
    const face = narrow ? [w / 2 - 70, top - 40] : [x, top - 40]
    const shift = 140
    const copy = [
      `<clipPath id="me"><circle cx="${face[0] + 70}" cy="${face[1] + 70}" r="68"/></clipPath><image x="${face[0]}" y="${face[1]}" width="140" height="140" clip-path="url(#me)" href="${data('../art/scene/avatar.png')}"/><circle cx="${face[0] + 70}" cy="${face[1] + 70}" r="70" fill="none" stroke="#7c3aed" stroke-width="4"/>`,
      bold('VAIBHAV LALWANI', shift + 30, 46, { track: 90 }),
      say('AI engineer for LLM applications, agents and retrieval', shift + 76, 24, { fill: '#1f4fd8' }),
      bold('I vibe code apps.', shift + 165, 56),
      bold('Then I debug them', shift + 232, 56),
      bold('for production.', shift + 299, 56),
      say('I can start a full-time job in the UK in February 2027.', shift + 372, 24),
      say('I need an employer who gives visa sponsorship.', shift + 408, 24),
    ].join('')
    return {
      style: `.signal{stroke-dasharray:14 120;animation:signal linear infinite}@keyframes signal{from{stroke-dashoffset:14}to{stroke-dashoffset:-120}}
.glass{animation:glass 7s ease-in-out infinite}@keyframes glass{50%{opacity:.6}}
.bob{animation:bob 5s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-4px)}}
.neuron{animation:neuron 1.3s cubic-bezier(.16,1,.3,1) backwards}@keyframes neuron{from{transform:translate(var(--x),var(--y))}}
.draw{stroke-dasharray:100 100;animation:draw 1.1s ease-out backwards}@keyframes draw{from{stroke-dashoffset:100;opacity:0}}
.glass{animation:lit .8s 1.5s backwards,glass 7s 2.3s ease-in-out infinite}@keyframes lit{from{opacity:0}}
.rise{animation:rise .5s cubic-bezier(.2,1.6,.4,1) backwards}@keyframes rise{from{opacity:0;transform:translateY(46px)}}
.move{animation:lit .6s 2.4s backwards}`,
      body: `<g><g transform="translate(${r1(ox)} ${r1(oy)}) scale(${scale})">${panes}
<g fill="none" stroke="#111" stroke-linecap="round" stroke-linejoin="round">${lines}</g><g fill="#111">${nodes}</g>
<g class="move" fill="none" stroke-width="5" stroke-linecap="round">${signals}</g>${icons}</g></g>${copy}`,
    }
  })
}

/* ---------- 3D contribution city (isometric) ---------- */
export function city(data, narrow) {
  const [w, h] = narrow ? [640, 830] : [1200, 760]
  const weeks = data.weeks.slice(narrow ? -26 : -53)
  const label = `${num(data.total)} GitHub contributions in 12 months, shown as a 3D city. ${data.merged} merged pull requests in ${data.repos} projects.`
  return doc(w, h, label, ({ text }) => {
    const sx = narrow ? 17.4 : 17.6
    const sy = sx * 0.56
    const n = weeks.length
    const ox = (w - (n + 7) * sx) / 2 + 7 * sx
    const oy = h - 60 - (n + 7) * sy
    const max = Math.max(1, ...weeks.flatMap((k) => k.days))
    const tall = (count) => (count ? 8 + Math.sqrt(count / max) * (narrow ? 120 : 140) : 2)
    const P = (c, r, z = 0) => `${r1(ox + (c - r) * sx)} ${r1(oy + (c + r) * sy - z)}`
    let peak = { count: 0, c: 0, r: 0 }
    const towers = weeks.map((week, c) => {
      const column = week.days.map((count, r) => {
        if (count > peak.count) peak = { count, c, r }
        const z = tall(count)
        const t = count / max
        const top = !count ? '#e7e7e3' : t > 0.6 ? '#fafaf7' : t > 0.3 ? '#c9c9c6' : t > 0.14 ? '#9b9b99' : t > 0.05 ? '#777775' : '#5a5a58'
        const [left, right] = !count ? ['#d8d8d4', '#dededa'] : ['#0b0b0b', '#2b2b2b']
        const g = 0.1
        return `<path d="M${P(c + g, r + 1 - g, z)}L${P(c + 1 - g, r + 1 - g, z)}L${P(c + 1 - g, r + 1 - g)}L${P(c + g, r + 1 - g)}Z" fill="${left}"/><path d="M${P(c + 1 - g, r + g, z)}L${P(c + 1 - g, r + 1 - g, z)}L${P(c + 1 - g, r + 1 - g)}L${P(c + 1 - g, r + g)}Z" fill="${right}"/><path d="M${P(c + g, r + g, z)}L${P(c + 1 - g, r + g, z)}L${P(c + 1 - g, r + 1 - g, z)}L${P(c + g, r + 1 - g, z)}Z" fill="${top}"/>`
      }).join('')
      return `<g class="rise" style="animation-delay:${(c * (1.6 / n)).toFixed(2)}s,${(c * (5 / n)).toFixed(2)}s">${column}</g>`
    }).join('')
    const tops = weeks.flatMap((week, c) => week.days.map((count, r) => ({ count, c, r })))
      .filter((d) => d.count > 0).sort((a, b) => b.count - a.count).slice(0, 14).sort((a, b) => a.c - b.c)
      .map((d) => P(d.c + 0.5, d.r + 0.5, tall(d.count)).split(' ').map(Number))
    const synapses = tops.slice(1).map(([x, y], i) => {
      const [u, v] = tops[i]
      return `M${u} ${v}Q${r1((u + x) / 2)} ${r1(Math.min(v, y) - 46)} ${x} ${y}`
    })
    const network = `<path d="${synapses.join('')}" fill="none" stroke="#000" stroke-opacity=".35"/><g class="move">${synapses.map((d, i) => `<path class="signal" style="animation-delay:-${r1(i * 0.37)}s" d="${d}" pathLength="100" fill="none" stroke="#000" stroke-width="3" stroke-linecap="round"/>`).join('')}</g>${tops.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#000" stroke="${PAPER}"/>`).join('')}`
    const months = weeks.map((week, c) => {
      const month = week.date.slice(5, 7)
      if (c && weeks[c - 1].date.slice(5, 7) === month) return ''
      const [x, y] = P(c, 8).split(' ').map(Number)
      const name = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(month) - 1]
      return c > n - 2 ? '' : `<path d="M${P(c, 7.2)}L${P(c, 7.8)}" stroke="${DEEP}"/>${text(name, x - 4, y + 16, narrow ? 15 : 14, { font: 'm', fill: SOFT, anchor: 'end' })}`
    }).join('')
    const [px, py] = P(peak.c + 0.5, peak.r + 0.5, tall(peak.count)).split(' ').map(Number)
    const callout = peak.count && !narrow ? `<path d="M${px} ${py - 4}V${py - 60}h24" fill="none" stroke="#000"/><circle cx="${px}" cy="${py - 4}" r="3" fill="#000"/>${text(`busiest day: ${num(peak.count)}`, px + 30, py - 55, narrow ? 18 : 16, { font: 'm', fill: WHITE })}` : ''
    const stats = [[num(data.total), 'contributions, 12 months'], [String(data.merged), 'merged pull requests'], [String(data.repos), 'projects I do not own'], [String(data.open), 'open for review']]
    const panel = stats.map(([value, name], i) => {
      const x = narrow ? 40 + (i % 2) * 300 : i < 2 ? w - 56 : 56
      const y = narrow ? 80 + Math.floor(i / 2) * 116 : i < 2 ? 90 + i * 112 : h - 176 + (i - 2) * 112
      const anchor = !narrow && i < 2 ? 'end' : 'start'
      return text(value, x, y, narrow ? 56 : 54, { anchor, fill: WHITE }) + text(name, x, y + 30, narrow ? 20 : 18, { font: 'm', anchor, fill: SOFT })
    }).join('')
    return {
      style: `.rise{animation:rise .9s cubic-bezier(.2,.8,.2,1) backwards,wave 8s ease-in-out infinite}@keyframes rise{from{transform:translateY(-60px)}}@keyframes wave{0%,14%,100%{filter:none}7%{filter:invert(.85)}}.signal{stroke-dasharray:16 200;animation:signal 3s linear infinite}@keyframes signal{from{stroke-dashoffset:16}to{stroke-dashoffset:-100}}`,
      body: `${towers}${network}${months}${callout}${panel}`,
    }
  })
}

/* ---------- interactive 3D model ---------- */
/** ASCII STL: each week is a tower, set out in a spiral like a small city. */
export function model(weeks) {
  const max = Math.max(1, ...weeks.map((k) => k.total))
  const box = (x0, y0, z0, x1, y1, z1) => {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
    const quads = [[[0, 3, 2, 1], '0 0 -1'], [[4, 5, 6, 7], '0 0 1'], [[0, 1, 5, 4], '0 -1 0'], [[1, 2, 6, 5], '1 0 0'], [[2, 3, 7, 6], '0 1 0'], [[3, 0, 4, 7], '-1 0 0']]
    return quads.flatMap(([[a, b, c, d], normal]) => [[a, b, c], [a, c, d]].map((tri) =>
      `facet normal ${normal}\nouter loop\n${tri.map((i) => `vertex ${v[i].join(' ')}`).join('\n')}\nendloop\nendfacet`))
  }
  let [x, y, dx, dy, leg, walked, turns] = [0, 0, 1, 0, 1, 0, 0]
  const facets = []
  // Newest week in the middle; older weeks move out.
  for (const week of [...weeks].reverse()) {
    const height = 2 + Math.round(Math.sqrt(week.total / max) * 46)
    facets.push(...box(x * 10 - 4, y * 10 - 4, 0, x * 10 + 4, y * 10 + 4, height))
    x += dx
    y += dy
    walked += 1
    if (walked === leg) {
      ;[dx, dy, walked, turns] = [-dy, dx, 0, turns + 1]
      if (turns % 2 === 0) leg += 1
    }
  }
  facets.push(...box(-46, -46, -4, 46, 46, 0))
  return `solid city\n${facets.join('\n')}\nendsolid city`
}

/* ---------- divider: a small live network, grey so it reads on light and dark pages ---------- */
export function divider() {
  const [w, h] = [1200, 64]
  const layers = [2, 3, 4, 3, 2, 3, 4, 3, 2].map((n, c) => Array.from({ length: n }, (_, i) => [r1(440 + c * 40), r1(32 + (i - (n - 1) / 2) * 15)]))
  const links = layers.slice(1).flatMap((layer, c) => layer.flatMap(([x, y], i) => layers[c].filter((_, j) => hash(c * 7 + i, j) < 0.6).map(([u, v]) => `M${u} ${v}L${x} ${y}`)))
  const signals = links.filter((_, i) => hash(i, 11) < 0.3).map((d, i) => `<path class="signal" style="animation-delay:-${r1(hash(i, 12) * 3)}s" d="${d}" pathLength="100"/>`).join('')
  const dots = layers.flat().map(([x, y], i) => `<circle class="node" style="animation-delay:-${r1(hash(i, 13) * 3)}s" cx="${x}" cy="${y}" r="3"/>`).join('')
  const art = `<style>.signal{stroke-dasharray:24 200;animation:signal 2.6s linear infinite}@keyframes signal{from{stroke-dashoffset:24}to{stroke-dashoffset:-100}}
.node{animation:node 3s ease-in-out infinite}@keyframes node{50%{opacity:.25}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.signal{display:none}}</style>
<path d="M40 32H420M780 32H1160" stroke="#808080" stroke-opacity=".5"/><path d="${links.join('')}" fill="none" stroke="#808080" stroke-opacity=".55"/>
<g fill="none" stroke="#808080" stroke-width="3" stroke-linecap="round">${signals}</g><g fill="#808080">${dots}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Divider">\n${art}\n</svg>\n`
}

/* ---------- logo tile for an automatically listed project ---------- */
export function logoTile(name, icon) {
  let mark
  if (icon) {
    mark = `<image x="20" y="20" width="120" height="120" href="${icon}"/>`
  } else {
    // no icon anywhere: draw the first letter inside a small network grown from the name
    const seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7)
    const nodes = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + hash(seed, i)
      const r = 48 + hash(seed, i + 20) * 20
      return [r1(80 + Math.cos(a) * r), r1(80 + Math.sin(a) * r)]
    })
    const links = nodes.map((p, i) => `M${p.join(' ')}L${nodes[(i + 1) % 7].join(' ')}${hash(seed, i + 40) < 0.45 ? `M${p.join(' ')}L${nodes[(i + 3) % 7].join(' ')}` : ''}`).join('')
    const hue = Math.round(hash(seed, 99) * 360) // each project gets its own colour
    const [width, d] = FONT.r[name[0].toUpperCase()] ?? FONT.r.A
    mark = `<path d="${links}" stroke="hsl(${hue} 70% 52%)" stroke-width="2.5" fill="none"/>${nodes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="hsl(${hue} 90% 68%)"/>`).join('')}<path d="${d}" fill="#fff" transform="translate(${r1(80 - width * 0.03)} 101) scale(.06)"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160"><rect width="160" height="160" rx="32" fill="#0b0f14"/>${mark}</svg>\n`
}

export const allArt = (data) => ({
  'divider.svg': divider(),
  'hero.svg': hero(false), 'hero-narrow.svg': hero(true),
  'city.svg': city(data, false), 'city-narrow.svg': city(data, true),
})

export function selfCheck() {
  const weeks = Array.from({ length: 53 }, (_, i) => ({ date: '2026-03-01', total: i * 3, days: [0, 1, 2, 3, i, 0, 0] }))
  const data = { weeks, total: 4134, merged: 2, repos: 1, open: 3 }
  const files = allArt(data)
  if (JSON.stringify(files) !== JSON.stringify(allArt(data))) throw new Error('art must be deterministic')
  const empty = allArt({ weeks: weeks.map((k) => ({ ...k, total: 0, days: [0, 0, 0, 0, 0, 0, 0] })), total: 0, merged: 0, repos: 0, open: 0 })
  const drawn = (Object.values(files).join('') + Object.values(empty).join('') + model(weeks)).replace(/base64,[A-Za-z0-9+/=]+/g, '') // image bytes are random text
  if (/NaN|undefined|Infinity/.test(drawn)) throw new Error('art produced a broken value')
  if ((model(weeks).match(/endfacet/g) || []).length !== 54 * 12) throw new Error('model must hold one box for each week and one base')
}
