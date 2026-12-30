import { CLUB, type Match, type Score } from './data'

export type Outcome = 'W' | 'D' | 'L'

/** UTC offset of Spanish peninsular time on a date: +2 between the last Sundays of March and October. */
function madridOffset(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const lastSunday = (month: number) => {
    const last = new Date(Date.UTC(y, month, 0))
    return last.getUTCDate() - last.getUTCDay()
  }
  const summer =
    (m > 3 && m < 10) || (m === 3 && d >= lastSunday(3)) || (m === 10 && d < lastSunday(10))
  return summer ? '+02:00' : '+01:00'
}

/** Kick-off as an instant. Matches without a confirmed time are treated as 21:00. */
export const kickoff = (m: Match) => new Date(`${m.date}T${m.time ?? '21:00'}:00${madridOffset(m.date)}`)

export const isHome = (m: Match) => m.home === CLUB
export const opponent = (m: Match) => (isHome(m) ? m.away : m.home)

/** Score with our goals first. */
export function ourScore(m: Match): Score | null {
  if (!m.score) return null
  return isHome(m) ? m.score : [m.score[1], m.score[0]]
}

export function outcome(m: Match): Outcome | null {
  const score = ourScore(m)
  if (!score) return null
  return score[0] > score[1] ? 'W' : score[0] === score[1] ? 'D' : 'L'
}

export const played = (matches: Match[]) => matches.filter((m) => m.score)

export const upcoming = (matches: Match[], now = new Date()) =>
  matches.filter((m) => !m.score && kickoff(m) > now)

export function record(matches: Match[]) {
  const total = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }
  for (const m of matches) {
    const score = ourScore(m)
    if (!score) continue
    total.p++
    total.gf += score[0]
    total.ga += score[1]
    if (score[0] > score[1]) total.w++
    else if (score[0] === score[1]) total.d++
    else total.l++
  }
  return total
}

export function timeUntil(target: Date, now: Date) {
  const s = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000))
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor(s / 3600) % 24,
    minutes: Math.floor(s / 60) % 60,
    seconds: s % 60,
  }
}

interface FeedMatch {
  round: string
  team1: string
  team2: string
  score?: { ft?: Score } | Score
}

/** Adds league results from the openfootball feed to matches that have none in the bundled data. */
export function mergeFeed(matches: Match[], feed: FeedMatch[], codeOf: (name: string) => string | undefined): Match[] {
  const results = new Map<string, Score>()
  for (const f of feed) {
    const score = Array.isArray(f.score) ? f.score : f.score?.ft
    if (score) results.set(`${codeOf(f.team1)}-${codeOf(f.team2)}`, score)
  }
  return matches.map((m) => {
    const score = m.competition === 'liga' && !m.score ? results.get(`${m.home}-${m.away}`) : undefined
    return score ? { ...m, score } : m
  })
}
