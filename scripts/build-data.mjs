/**
 * Builds data/season.json, data/history.json and data/challenges.json.
 *
 * League data comes from the public-domain openfootball project. The feed lags
 * behind the real season, so scripts/season-overrides.json fills in results and
 * confirmed kick-off times that have not reached it yet.
 *
 *   npm run data
 */
import { readFile, writeFile } from 'node:fs/promises'

const FEED = 'https://raw.githubusercontent.com/openfootball/football.json/master'
const CURRENT = '2026-27'
const ARCHIVE = Array.from({ length: 14 }, (_, i) => `${2012 + i}-${String(13 + i)}`)
const ME = 'RMA'

const readJson = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url)))
const save = (path, value) =>
  writeFile(new URL(`../${path}`, import.meta.url), JSON.stringify(value) + '\n')

const clubs = await readJson('data/clubs.json')
const overrides = await readJson('scripts/season-overrides.json')

const codeByName = new Map(
  Object.entries(clubs).flatMap(([code, club]) =>
    [club.name, ...club.aliases].map((name) => [name, code]),
  ),
)
const code = (name) => {
  const found = codeByName.get(name)
  if (!found) throw new Error(`Unknown club "${name}", add it to data/clubs.json`)
  return found
}

async function loadSeason(season) {
  const res = await fetch(`${FEED}/${season}/es.1.json`)
  if (!res.ok) throw new Error(`${season}: HTTP ${res.status}`)
  const { matches } = await res.json()
  return matches.map((m) => {
    // The feed uses both { ft: [1, 0] } and a bare [1, 0]
    const score = Array.isArray(m.score) ? m.score : m.score?.ft
    return {
      round: Number(m.round.replace('Matchday ', '')),
      date: m.date,
      time: m.time ?? null,
      home: code(m.team1),
      away: code(m.team2),
      score: score ?? null,
    }
  })
}

const emptyRow = (team) => ({ team, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 })

function addResult(row, scored, conceded) {
  row.p++
  row.gf += scored
  row.ga += conceded
  if (scored > conceded) row.w++
  else if (scored === conceded) row.d++
  else row.l++
  row.pts = row.w * 3 + row.d
}

function tabulate(matches) {
  const rows = new Map()
  for (const { home, away, score } of matches) {
    for (const t of [home, away]) if (!rows.has(t)) rows.set(t, emptyRow(t))
    if (!score) continue
    addResult(rows.get(home), score[0], score[1])
    addResult(rows.get(away), score[1], score[0])
  }
  return rows
}

/** La Liga separates level teams by a head-to-head mini league before goal difference. */
function rank(matches) {
  const gd = (r) => r.gf - r.ga
  const rows = [...tabulate(matches).values()]
  const mini = new Map()
  for (const row of rows) {
    const level = new Set(rows.filter((r) => r.pts === row.pts).map((r) => r.team))
    const table = tabulate(matches.filter((m) => level.has(m.home) && level.has(m.away)))
    mini.set(row.team, table.get(row.team) ?? emptyRow(row.team))
  }
  return rows.sort(
    (a, b) =>
      b.pts - a.pts ||
      mini.get(b.team).pts - mini.get(a.team).pts ||
      gd(mini.get(b.team)) - gd(mini.get(a.team)) ||
      gd(b) - gd(a) ||
      b.gf - a.gf,
  )
}

/** Running points total after each matchday, for the title race chart. */
function pointsRace(matches, teams) {
  return Object.fromEntries(
    teams.map((team) => {
      let total = 0
      const byRound = matches
        .filter((m) => m.home === team || m.away === team)
        .sort((a, b) => a.round - b.round)
      return [
        team,
        byRound.map(({ home, score: [h, a] }) => {
          const diff = home === team ? h - a : a - h
          return (total += diff > 0 ? 3 : diff === 0 ? 1 : 0)
        }),
      ]
    }),
  )
}

// ---------------------------------------------------------------- archive

const history = []
for (const season of ARCHIVE) {
  const matches = await loadSeason(season)
  const table = rank(matches)
  history.push({
    season,
    table: table.map((r) => [r.team, r.w, r.d, r.l, r.gf, r.ga, r.pts]),
    race: pointsRace(matches, [ME, 'BAR', 'ATM']),
    results: matches
      .filter((m) => m.home === ME || m.away === ME)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => {
        const isHome = m.home === ME
        const [h, a] = m.score
        return [m.date, isHome ? m.away : m.home, isHome ? 'H' : 'A', isHome ? h : a, isHome ? a : h]
      }),
  })
  console.log(season, table.slice(0, 3).map((r) => `${r.team} ${r.pts}`).join(', '))
}
await save('data/history.json', history)

// ---------------------------------------------------------------- current season

const feed = (await loadSeason(CURRENT)).filter((m) => m.home === ME || m.away === ME)
const league = feed.map((m) => {
  const patch = overrides.league[`${m.home}-${m.away}`] ?? {}
  return {
    id: `liga-${m.round}`,
    competition: 'liga',
    round: `Matchday ${m.round}`,
    date: patch.date ?? m.date,
    time: patch.time ?? m.time,
    home: m.home,
    away: m.away,
    score: m.score ?? patch.score ?? null,
  }
})
const matches = [...league, ...overrides.cups].sort((a, b) =>
  `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`),
)
await save('data/season.json', {
  season: CURRENT,
  asOf: overrides.asOf,
  standings: overrides.standings,
  matches,
})

// ---------------------------------------------------------------- weekly quiz

/** Small deterministic generator, so a rebuild never reshuffles past weeks. */
function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildChallenge(week) {
  const random = mulberry32(week * 7919)
  const pick = (list) => list[Math.floor(random() * list.length)]
  const shuffle = (list) =>
    list.map((v) => [random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v)
  const label = (season) => season.replace('-', '/')
  const withOptions = (question, answer, wrong) => {
    const options = shuffle([answer, ...shuffle([...new Set(wrong)].filter((w) => w !== answer)).slice(0, 3)])
    return { question, options, answer: options.indexOf(answer) }
  }

  const templates = [
    () => {
      const s = pick(history)
      const [, opp, venue, gf, ga] = pick(s.results)
      const where = venue === 'H' ? 'at the Bernabéu' : 'away'
      const near = [[1, 0], [2, 1], [1, 1], [3, 1], [0, 1], [2, 0], [4, 1], [2, 2]].map((x) => x.join('–'))
      return withOptions(
        `How did Real Madrid’s league match against ${clubs[opp].name} ${where} finish in ${label(s.season)}? (Madrid’s goals first)`,
        `${gf}–${ga}`, near)
    },
    () => {
      const s = pick(history)
      return withOptions(`Who won La Liga in ${label(s.season)}?`, clubs[s.table[0][0]].name,
        ['RMA', 'BAR', 'ATM', 'SEV', 'VAL'].map((c) => clubs[c].name))
    },
    () => {
      const s = pick(history)
      const pts = s.table.find((r) => r[0] === ME)[6]
      return withOptions(`How many league points did Real Madrid collect in ${label(s.season)}?`,
        String(pts), [pts - 7, pts - 4, pts + 3, pts + 6].map(String))
    },
    () => {
      const s = pick(history)
      const gf = s.table.find((r) => r[0] === ME)[4]
      return withOptions(`How many league goals did Real Madrid score in ${label(s.season)}?`,
        String(gf), [gf - 13, gf - 6, gf + 8, gf + 15].map(String))
    },
    () => {
      const s = pick(history)
      const [, w, d, l] = s.table.find((r) => r[0] === ME)
      return withOptions(`What was Real Madrid’s full league record in ${label(s.season)}? (won–drawn–lost)`,
        `${w}–${d}–${l}`, [[w - 3, d + 2, l + 1], [w + 2, d - 1, l - 1], [w - 1, d - 1, l + 2], [w - 2, d + 3, l - 1]]
          .filter((x) => x.every((n) => n >= 0)).map((x) => x.join('–')))
    },
  ]
  const questions = []
  for (const make of shuffle(templates)) questions.push(make())
  return { week, questions }
}

await save('data/challenges.json', Array.from({ length: 53 }, (_, i) => buildChallenge(i + 1)))
console.log(`season.json: ${matches.length} matches, ${matches.filter((m) => m.score).length} played`)
