// Rebuilds the auto-generated parts of README.md, and the graphics in art/, from live GitHub data.
// Hand-written sections are left alone; only text between
// <!-- auto:NAME:start --> and <!-- auto:NAME:end --> markers is replaced.
//
// Usage: GITHUB_TOKEN=... node scripts/update-profile.mjs [--check]
//   --check  print the README to stdout instead of writing any file
// Opt a repo out of "Latest work" with the topic `profile-hide`.
// Generated text follows Simplified Technical English (ASD-STE100) sentence rules.

import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { allArt, model, selfCheck as artCheck } from './art.mjs'

const USER = process.env.PROFILE_USER || 'vaibhav4046'
const TOKEN = process.env.GITHUB_TOKEN
const README = new URL('../README.md', import.meta.url)
const ART = new URL('../art/', import.meta.url)
const LATEST_COUNT = 5
const PRS_PER_REPO = 5
const REPOS_SHOWN = 5

async function gh(path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      ...(TOKEN ? { authorization: `Bearer ${TOKEN}` } : {}),
    },
  })
  if (!res.ok) throw new Error(`GitHub ${res.status} on ${path}: ${await res.text()}`)
  return res.json()
}

async function searchAll(q) {
  const items = []
  for (let page = 1; page <= 10; page++) {
    const r = await gh(`/search/issues?q=${encodeURIComponent(q)}&per_page=100&page=${page}`)
    items.push(...r.items)
    if (items.length >= r.total_count || r.items.length === 0) break
  }
  return items
}

async function contributions() {
  const query = `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{
    totalContributions weeks{contributionDays{date contributionCount}}}}}}`
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables: { u: USER } }),
  })
  const body = await res.json()
  if (!res.ok || body.errors) throw new Error(`GitHub GraphQL ${res.status}: ${JSON.stringify(body.errors || body)}`)
  const calendar = body.data.user.contributionsCollection.contributionCalendar
  return {
    total: calendar.totalContributions,
    weeks: calendar.weeks.map(({ contributionDays: days }) => ({
      date: days[0].date,
      total: days.reduce((sum, d) => sum + d.contributionCount, 0),
      days: days.map((d) => d.contributionCount),
    })),
  }
}

const repoOf = (item) => item.repository_url.replace('https://api.github.com/repos/', '')
const stars = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n))

export function replaceBlock(text, name, body) {
  const start = `<!-- auto:${name}:start -->`
  const end = `<!-- auto:${name}:end -->`
  const i = text.indexOf(start)
  const j = text.indexOf(end)
  if (i === -1 || j === -1 || j < i) throw new Error(`README is missing the auto:${name} markers`)
  return `${text.slice(0, i + start.length)}\n${body.trim()}\n${text.slice(j)}`
}

async function upstream() {
  const external = (q) => searchAll(q).then((xs) => xs.filter((x) => !repoOf(x).startsWith(`${USER}/`)))
  const [merged, open] = await Promise.all([
    external(`is:pr author:${USER} is:merged -user:${USER}`),
    external(`is:pr author:${USER} is:open -user:${USER}`),
  ])

  const byRepo = new Map()
  for (const pr of merged) {
    const name = repoOf(pr)
    if (!byRepo.has(name)) byRepo.set(name, [])
    byRepo.get(name).push(pr)
  }
  const repos = await Promise.all(
    [...byRepo.keys()].map(async (name) => {
      const r = await gh(`/repos/${name}`)
      return { name, stars: r.stargazers_count, prs: byRepo.get(name) }
    }),
  )
  repos.sort((a, b) => b.stars - a.stars || b.prs.length - a.prs.length)

  // Count PRs whose diff touches a test file: the cheapest honest quality signal.
  let withTests = 0
  await Promise.all(
    merged.map(async (pr) => {
      const files = await gh(`/repos/${repoOf(pr)}/pulls/${pr.number}/files?per_page=100`)
      if (files.some((f) => /(^|\/)(tests?|__tests__|spec|uitest|fixtures?)(\/|$)|[._-](tests?|spec)\.|\.snap$/i.test(f.filename))) withTests++
    }),
  )

  const rows = repos.map((r) => {
    const more = r.prs.length - PRS_PER_REPO
    const all = `https://github.com/${r.name}/pulls?q=is%3Apr+is%3Amerged+author%3A${USER}`
    const links = r.prs
      .sort((a, b) => b.closed_at.localeCompare(a.closed_at))
      .slice(0, PRS_PER_REPO)
      .map((pr) => `[#${pr.number}](${pr.html_url})`)
      .join(' ') + (more > 0 ? ` and [${more} more](${all})` : '')
    return `| [**${r.name}**](https://github.com/${r.name}) | ${stars(r.stars)} | ${r.prs.length} | ${links} |`
  })

  const table = (body) => ['| Project | Stars | Merged | Pull requests |', '| --- | ---: | ---: | --- |', ...body].join('\n')
  const rest = rows.slice(REPOS_SHOWN)
  const more = rest.length
    ? `\n\n<details>\n<summary>Show ${rest.length} more projects</summary>\n\n${table(rest)}\n\n</details>`
    : ''
  return {
    count: merged.length,
    repoCount: repos.length,
    withTests,
    list: table(rows.slice(0, REPOS_SHOWN)) + more,
    open: open.length,
    topStars: repos[0]?.stars ?? 0,
    topName: repos[0]?.name ?? '',
  }
}

async function latest() {
  const repos = await gh(`/users/${USER}/repos?type=owner&sort=created&direction=desc&per_page=100`)
  const picked = repos
    .filter((r) => !r.fork && !r.archived && !r.private && r.name !== USER && r.description && r.name.length > 2)
    .filter((r) => !(r.topics || []).includes('profile-hide'))
    .slice(0, LATEST_COUNT)
  const rows = picked.map((r) => {
    const url = r.homepage ? (r.homepage.startsWith('http') ? r.homepage : `https://${r.homepage}`) : r.html_url
    return `| [**${r.name}**](${url}) | ${r.language || 'Not set'} | ${r.created_at.slice(0, 10)} | [Code](${r.html_url}) |`
  })
  return ['| Project | Language | Start date | Source |', '| --- | --- | --- | --- |', ...rows].join('\n')
}

export async function build(readme) {
  const [oss, recent, calendar] = await Promise.all([upstream(), latest(), contributions()])
  let out = readme
  out = replaceBlock(
    out,
    'summary',
    `**Other maintainers merged ${oss.count} of my pull requests into ${oss.repoCount} projects.** ${oss.withTests} of the ${oss.count} add or change tests. ${oss.open} more pull requests are open for review.`,
  )
  out = replaceBlock(out, 'oss', oss.list)
  out = replaceBlock(out, 'latest', recent)
  out = replaceBlock(out, 'model', `\`\`\`stl\n${model(calendar.weeks)}\n\`\`\``)
  return { readme: out, art: allArt({ ...calendar, merged: oss.count, repos: oss.repoCount, open: oss.open }) }
}

function selfCheck() {
  const t = 'a\n<!-- auto:x:start -->\nold\n<!-- auto:x:end -->\nb'
  const r = replaceBlock(t, 'x', 'new')
  if (r !== 'a\n<!-- auto:x:start -->\nnew\n<!-- auto:x:end -->\nb') throw new Error('replaceBlock self-check failed')
  let threw = false
  try { replaceBlock('no markers', 'x', 'y') } catch { threw = true }
  if (!threw) throw new Error('replaceBlock must refuse a README without markers')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  selfCheck()
  artCheck()
  const before = readFileSync(README, 'utf8')
  const { readme, art } = await build(before)
  if (process.argv.includes('--check')) process.stdout.write(readme)
  else {
    writeFileSync(README, readme)
    for (const [name, svg] of Object.entries(art)) writeFileSync(new URL(name, ART), svg)
    console.log(readme === before ? 'README.md already current' : 'README.md updated')
  }
}
