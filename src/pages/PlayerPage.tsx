import { Link, useParams } from 'react-router'
import { Shirt } from '@/components/Shirt'
import { positionName, slugify, squad } from '@/lib/data'
import { age, longDate } from '@/lib/format'
import { useTitle } from '@/lib/hooks'
import NotFound from './NotFound'

export default function PlayerPage() {
  const { slug } = useParams()
  const sorted = [...squad].sort((a, b) => a.number - b.number)
  const index = sorted.findIndex((p) => slugify(p.name) === slug)
  const player = sorted[index]
  useTitle(player?.name ?? 'Player not found')
  if (!player) return <NotFound />

  const previous = sorted.at(index - 1)!
  const next = sorted[(index + 1) % sorted.length]
  const facts: [string, string][] = [
    ['Position', positionName[player.position].slice(0, -1)],
    ['Country', player.nation],
    ['Born', `${longDate(player.born)} (${age(player.born)})`],
    ['Joined', player.joined ? `${player.joined}, from ${player.from}` : 'Came through the academy'],
  ]
  if (player.goals) facts.push(['La Liga goals 2026/27', String(player.goals)])
  if (player.assists) facts.push(['La Liga assists 2026/27', String(player.assists)])

  return (
    <article className="player">
      <div className="wrap player-grid">
        <div className="player-shirt"><Shirt name={player.shirt} number={player.number} keeper={player.position === 'GK'} /></div>
        <div>
          <Link to="/squad" className="back">The dressing room</Link>
          <h1>{player.name}</h1>
          <dl className="facts">
            {facts.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
          </dl>
          <Link to={`/shop?name=${encodeURIComponent(player.shirt)}&number=${player.number}`} className="btn btn-gold">
            Get the {player.shirt} shirt
          </Link>
        </div>
      </div>
      <nav className="wrap pager" aria-label="Players">
        <Link to={`/squad/${slugify(previous.name)}`}>{previous.number} {previous.name}</Link>
        <Link to={`/squad/${slugify(next.name)}`}>{next.number} {next.name}</Link>
      </nav>
    </article>
  )
}
