/** Turns football-data.org responses into the shapes stored in /data. */

export const TEAM_ID = 86
const ME = 'RMA'

const STAGES = {
  PLAYOFFS: ['playoff', 'Knockout play-off'],
  LAST_16: ['r16', 'Round of 16'],
  QUARTER_FINALS: ['qf', 'Quarter-final'],
  SEMI_FINALS: ['sf', 'Semi-final'],
  FINAL: ['final', 'Final'],
}

const madrid = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Madrid',
  dateStyle: 'short',
  timeStyle: 'short',
})
export const madridTime = (instant) => madrid.format(new Date(instant)).split(' ')

/** Finds a club by any of its names, and adds the ones we have not met before. */
export function clubFinder(clubs) {
  const byName = new Map(
    Object.entries(clubs).flatMap(([code, c]) => [c.name, ...c.aliases].map((name) => [name, code])),
  )
  return (team) => {
    const known = byName.get(team.name)
    if (known) return known
    const base = team.tla || team.name.slice(0, 3).toUpperCase()
    let code = base
    for (let i = 2; clubs[code]; i++) code = base + i
    clubs[code] = { name: team.shortName || team.name, color: '#3A3A44', aliases: [team.name] }
    byName.set(team.name, code)
    return code
  }
}

/** Goals after extra time. The API counts a shoot-out in fullTime, a football score does not. */
export function finalScore({ status, score }) {
  if (status !== 'FINISHED' && status !== 'AWARDED') return null
  const parts = score.duration === 'PENALTY_SHOOTOUT' ? [score.regularTime, score.extraTime] : [score.fullTime]
  const sum = (side) => parts.reduce((total, part) => total + (part?.[side] ?? 0), 0)
  return score.fullTime.home === null ? null : [sum('home'), sum('away')]
}

function schedule(m) {
  // Until a kick-off is confirmed the API gives the day only, as midnight UTC
  if (m.status === 'SCHEDULED') return { date: m.utcDate.slice(0, 10), time: null }
  const [date, time] = madridTime(m.utcDate)
  return { date, time: m.status === 'POSTPONED' ? null : time }
}

const ours = (m) =>
  m.homeTeam.name && m.awayTeam.name && [m.homeTeam.id, m.awayTeam.id].includes(TEAM_ID)

export function leagueMatches(list, codeOf) {
  return list.filter(ours).map((m) => ({
    id: `liga-${m.matchday}`,
    competition: 'liga',
    round: `Matchday ${m.matchday}`,
    ...schedule(m),
    home: codeOf(m.homeTeam),
    away: codeOf(m.awayTeam),
    score: finalScore(m),
  }))
}

export function championsLeagueMatches(list, codeOf) {
  const legs = {}
  return list
    .filter((m) => ours(m) && (m.stage === 'LEAGUE_STAGE' || STAGES[m.stage]))
    .sort((a, b) => a.utcDate.localeCompare(b.utcDate))
    .map((m) => {
      let id = `ucl-${m.matchday}`
      let round = `League phase ${m.matchday}`
      if (STAGES[m.stage]) {
        const [slug, name] = STAGES[m.stage]
        const leg = (legs[m.stage] = (legs[m.stage] ?? 0) + 1)
        id = m.stage === 'FINAL' ? 'ucl-final' : `ucl-${slug}-${leg}`
        round = m.stage === 'FINAL' ? name : `${name}, leg ${leg}`
      }
      return {
        id,
        competition: 'ucl',
        round,
        ...schedule(m),
        home: codeOf(m.homeTeam),
        away: codeOf(m.awayTeam),
        score: finalScore(m),
      }
    })
}

/** The top six, or the top five and us when we are lower down. */
export function topOfTable(table, codeOf) {
  const rows = table.map((r) => ({ team: codeOf(r.team), p: r.playedGames, pts: r.points }))
  const top = rows.slice(0, 6)
  return top.some((r) => r.team === ME) ? top : [...rows.slice(0, 5), rows.find((r) => r.team === ME)]
}

const plain = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** League goals and assists for players on the scorers list. Everyone else keeps what they had. */
export function withGoals(squad, scorers) {
  const found = new Map(
    scorers.filter((s) => s.team.id === TEAM_ID).map((s) => [plain(s.player.name), s]),
  )
  return squad.map((player) => {
    const s = found.get(plain(player.name))
    if (!s) return player
    return { ...player, goals: s.goals ?? player.goals, assists: s.assists ?? player.assists }
  })
}

export const byKickoff = (a, b) =>
  `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`)
