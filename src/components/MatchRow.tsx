import { Link } from 'react-router'
import { clubs, competitionName, type Match } from '@/lib/data'
import { dayName, shortDate } from '@/lib/format'
import { isHome, kickoff, opponent, ourScore, outcome } from '@/lib/matches'
import { Badge } from './Badge'

const outcomeName = { W: 'Won', D: 'Drew', L: 'Lost' }

export function MatchRow({ match }: { match: Match }) {
  const score = ourScore(match)
  const result = outcome(match)
  const home = isHome(match)
  // The feed can be behind, so a started match without a score is "pending"
  const pending = !score && kickoff(match) < new Date()
  return (
    <Link to={`/matches/${match.id}`} className="match-row">
      <span className="match-date">
        <b>{shortDate(match.date)}</b>
        <span>{dayName(match.date)}{!score && !pending && `, ${match.time ?? 'time TBC'}`}</span>
      </span>
      <Badge club={opponent(match)} size={34} />
      <span className="match-team">
        <b>{clubs[opponent(match)].name}</b>
        <span>{home ? 'Home' : 'Away'}, {competitionName[match.competition]}</span>
      </span>
      {score && result ? (
        <span className="match-result">
          <span className={`outcome outcome-${result}`} aria-label={outcomeName[result]}>{result}</span>
          <b>{score[0]}–{score[1]}</b>
        </span>
      ) : (
        <span className="match-action">{pending ? 'Awaiting result' : home ? 'Tickets and rides' : 'Predict'}</span>
      )}
    </Link>
  )
}
