// New projects, found automatically: every public repo of mine that has a live site.
// Each one gets a logo tile: the site's own icon, or a drawn monogram when it has none.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { logoTile } from './art.mjs'

const DIR = new URL('../art/auto/', import.meta.url)
const COUNT = 6
const MAX_ICON = 300_000
const NOT_A_PRODUCT = /(^|\.)(youtube\.com|youtu\.be)$/

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function siteOf(homepage) {
  try {
    const url = new URL(/^https?:/i.test(homepage) ? homepage : `https://${homepage}`)
    const page = url.hostname === 'github.com' && !url.pathname.includes('/releases') // a code page is not a product; a download page is
    return url.protocol === 'https:' && !NOT_A_PRODUCT.test(url.hostname) && !page ? url : null
  } catch {
    return null
  }
}

/** First sentence of the repo description, without a "Name:" prefix, cut at a word. */
export function summary(name, description) {
  const text = description.replace(new RegExp(`^${name.replace(/[^\w-]/g, '')}\\b[^.:]{0,30}:\\s*`, 'i'), '')
  const first = text.split(/(?<=[.!?])\s/)[0]
  const short = first.length <= 130 ? first : `${first.slice(0, 130).replace(/\s+\S*$/, '')}…`
  return short.charAt(0).toUpperCase() + short.slice(1)
}

/** Repos already shown by hand elsewhere in the README. */
export const featured = (readme) => {
  const hand = readme.replace(/<!-- auto:(\w+):start -->[\s\S]*?<!-- auto:\1:end -->/g, '')
  return new Set([...hand.matchAll(/art\/logos\/([\w-]+)\.svg/g)].map((m) => m[1].toLowerCase()))
}

const get = (url) => fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'follow' })

/** The site's own icon as a data URI, or null. */
async function siteIcon(site) {
  try {
    const page = await get(site)
    const html = (await page.text()).slice(0, 200_000)
    const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(([tag]) => ({
      rel: tag.match(/\brel\s*=\s*["']([^"']*)["']/i)?.[1] ?? '',
      href: tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i)?.slice(1).find(Boolean) ?? '',
    })).filter((l) => /icon/i.test(l.rel) && l.href)
    const rank = (l) => (/\.svg|svg\+xml/i.test(l.href) ? 0 : /apple-touch/i.test(l.rel) ? 1 : 2) // vector first
    for (const { href } of [...links.sort((a, b) => rank(a) - rank(b)), { href: '/favicon.ico' }]) {
      const url = new URL(href.replace(/&amp;/g, '&'), page.url)
      if (!['https:', 'data:'].includes(url.protocol)) continue
      const res = await get(url)
      const type = (res.headers.get('content-type') ?? '').split(';')[0]
      if (!res.ok || !type.startsWith('image/')) continue
      const bytes = Buffer.from(await res.arrayBuffer())
      if (bytes.length && bytes.length <= MAX_ICON) return `data:${type};base64,${bytes.toString('base64')}`
    }
  } catch (error) {
    console.log(`no icon from ${site}: ${error.message}`)
  }
  return null
}

async function logo(name, site) {
  const file = new URL(`${name}.svg`, DIR)
  let old = ''
  try { old = readFileSync(file, 'utf8') } catch { /* first time */ }
  if (old.includes('<image')) return // a real icon is already saved
  const svg = logoTile(name, site.hostname === 'github.com' ? null : await siteIcon(site)) // never borrow GitHub's own icon
  if (svg !== old) writeFileSync(file, svg)
}

// a hand-made logo in art/logos/ always wins over the fetched or drawn one
const ownLogo = (name) => existsSync(new URL(`../art/logos/${name}.svg`, import.meta.url))

export async function newProjects(repos, readme, user, { save = true } = {}) {
  const shown = featured(readme)
  const picked = repos
    .filter((r) => !r.fork && !r.archived && !r.private && r.name !== user && r.description && !shown.has(r.name.toLowerCase()))
    .filter((r) => !(r.topics || []).includes('profile-hide') && r.homepage && siteOf(r.homepage))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, COUNT)
  if (save) {
    mkdirSync(DIR, { recursive: true })
    await Promise.all(picked.map((r) => logo(r.name, siteOf(r.homepage))))
    // two sites can ship the same icon; only the first keeps it, the rest get a drawn one
    const seen = new Set()
    for (const { name } of picked) {
      const file = new URL(`${name}.svg`, DIR)
      const icon = readFileSync(file, 'utf8').match(/<image[^>]*href="([^"]+)"/)?.[1]
      if (seen.has(icon)) writeFileSync(file, logoTile(name, null))
      if (icon) seen.add(icon)
    }
  }
  const rows = picked.map((r) => `<tr><td width="72" align="center"><a href="${esc(siteOf(r.homepage))}"><img src="art/${ownLogo(r.name) ? 'logos' : 'auto'}/${r.name}.svg" width="48" alt="${r.name}"></a></td><td><a href="${esc(siteOf(r.homepage))}"><b>${r.name}</b></a> · ${esc(r.language || 'Code')} · ${r.created_at.slice(0, 10)}<br>${esc(summary(r.name, r.description))} <a href="${r.html_url}">Code</a></td></tr>`)
  return `<table width="100%">\n${rows.join('\n')}\n</table>`
}

export function selfCheck() {
  const ok = (value, what) => { if (!value) throw new Error(`projects self-check: ${what}`) }
  ok(siteOf('a.vercel.app') && siteOf('https://github.com/a/b/releases/latest') && !siteOf('https://github.com/a/b') && !siteOf('https://youtu.be/x') && !siteOf('http://a.dev'), 'site filter')
  ok(summary('koda', 'KODA: an agent. It reads.') === 'An agent.', 'summary')
  ok(featured('<img src="art/logos/yuzu.svg">').has('yuzu'), 'featured')
  ok(logoTile('takt', null).includes('<path') && logoTile('takt', 'data:image/png;base64,AA==').includes('<image'), 'logo tile')
}
