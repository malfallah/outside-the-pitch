/**
 * Updates data/season.json and the goals in data/squad.json from football-data.org.
 * The Copa del Rey is not in the free plan, so its matches come from data/copa.json.
 *
 *   FOOTBALL_DATA_TOKEN=… npm run update
 */
import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import {
  byKickoff, championsLeagueMatches, clubFinder, leagueMatches, madridTime, topOfTable, withGoals,
} from './season.mjs'

const token = process.env.FOOTBALL_DATA_TOKEN
if (!token) {
  console.log('FOOTBALL_DATA_TOKEN is not set, keeping the stored season')
  process.exit(0)
}

const file = (name) => new URL(`../data/${name}.json`, import.meta.url)
const read = async (name) => JSON.parse(await readFile(file(name), 'utf8'))
const inline = (value) => JSON.stringify(value, null, 1).replace(/\n\s*/g, ' ')

async function get(path) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`https://api.football-data.org/v4/competitions/${path}`, {
        headers: { 'X-Auth-Token': token },
        signal: AbortSignal.timeout(20_000),
      })
      if (res.ok) return await res.json()
      throw new Error(`${path}: HTTP ${res.status}`)
    } catch (error) {
      if (attempt === 3) throw error
      // The free plan allows 10 requests a minute
      await wait(attempt * 20_000)
    }
  }
}

const [clubs, squad, copa] = await Promise.all(['clubs', 'squad', 'copa'].map(read))
const [league, champions, table, scorers] = await Promise.all([
  get('PD/matches'), get('CL/matches'), get('PD/standings'), get('PD/scorers?limit=300'),
])

const codeOf = clubFinder(clubs)
const { startDate, endDate } = league.matches[0].season
const liga = leagueMatches(league.matches, codeOf)
if (liga.length !== 38) throw new Error(`Expected 38 league matches, got ${liga.length}`)

const thisSeason = (m) => m.date >= startDate
const matches = [
  ...liga,
  ...championsLeagueMatches(champions.matches, codeOf).filter(thisSeason),
  ...copa.filter(thisSeason),
].sort(byKickoff)

const season = {
  season: `${startDate.slice(0, 4)}-${endDate.slice(2, 4)}`,
  asOf: madridTime(Date.now())[0],
  standings: topOfTable(table.standings.find((s) => s.type === 'TOTAL').table, codeOf),
  matches,
}

await writeFile(file('season'), JSON.stringify(season) + '\n')
await writeFile(file('squad'), `[\n${withGoals(squad, scorers.scorers).map((p) => `  ${inline(p)}`).join(',\n')}\n]\n`)
await writeFile(file('clubs'), `{\n${Object.entries(clubs).map(([code, c]) => `  "${code}": ${inline(c)}`).join(',\n')}\n}\n`)

const played = matches.filter((m) => m.score)
const last = played.at(-1)
console.log(`${season.season}: ${matches.length} matches, ${played.length} played`)
if (last) console.log(`Last result: ${last.home} ${last.score.join('-')} ${last.away} on ${last.date}`)
