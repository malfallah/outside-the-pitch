import { useMemo } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/Badge'
import { Countdown } from '@/components/Countdown'
import { MatchRow } from '@/components/MatchRow'
import { type Beat, ScrollHero } from '@/components/ScrollHero'
import { SeasonChart } from '@/components/SeasonChart'
import { clubs, competitionName, type Match, news, pricing, season } from '@/lib/data'
import { fullDate, longDate } from '@/lib/format'
import { isHome, kickoff, played, record, upcoming } from '@/lib/matches'
import { useMatches } from '@/lib/liveSeason'

function heroBeats(next: Match | undefined): Beat[] {
  return [
    {
      from: 0,
      to: 0.2,
      className: 'beat-title',
      content: (
        <>
          <h1>Outside<br />the Pitch</h1>
          <p>
            The Real Madrid fan club for everything around the ninety minutes: your seat, your ride,
            your prediction and the argument afterwards.
          </p>
          <span className="scroll-cue">Scroll to go in</span>
        </>
      ),
    },
    {
      from: 0.34,
      to: 0.62,
      className: 'beat-next',
      content: next ? (
        <>
          <p className="beat-kicker">{competitionName[next.competition]}, {fullDate(next.date)}</p>
          <h2>{clubs[next.home].name} v {clubs[next.away].name}</h2>
          <Countdown to={kickoff(next)} />
          <Link className="btn btn-gold" to={isHome(next) ? `/tickets/${next.id}` : `/matches/${next.id}`}>
            {isHome(next) ? 'Pick your seat' : 'Open the match page'}
          </Link>
        </>
      ) : (
        <h2>The season is over. See you in August.</h2>
      ),
    },
    {
      from: 0.86,
      to: 1,
      className: 'beat-call',
      content: (
        <>
          <h2>Now call the score</h2>
          <p>Get it exactly right and {pricing.points.exactPrediction} points land in your account.</p>
          <Link className="btn btn-gold" to={next ? `/matches/${next.id}` : '/matches'}>Make a prediction</Link>
        </>
      ),
    },
  ]
}

export function Home() {
  const matches = useMatches()
  const next = upcoming(matches)[0]
  const nextId = next?.id
  // Beats only change with the fixture, so the scroll listener is not rebuilt on every render
  const beats = useMemo(() => heroBeats(matches.find((m) => m.id === nextId)), [matches, nextId])
  const done = played(matches)
  const total = record(done)
  const last = done.slice(-4).reverse()
  const leader = season.standings[0].pts

  return (
    <>
      <title>Outside the Pitch, a Real Madrid fan club</title>
      <ScrollHero beats={beats} />

      <section className="wrap section">
        <div className="section-head">
          <h2>{total.gf} goals in {total.p} matches</h2>
          <p>
            Won {total.w}, drew {total.d}, lost {total.l} across La Liga, the Champions League and the
            Copa del Rey in {season.season.replace('-', '/')}.
          </p>
        </div>
        <SeasonChart matches={done} />
      </section>

      <section className="wrap section split">
        <div>
          <div className="section-head">
            <h2>Latest results</h2>
          </div>
          <div className="match-list">{last.map((m) => <MatchRow key={m.id} match={m} />)}</div>
          <Link to="/matches" className="more">All matches this season</Link>
        </div>
        <div>
          <div className="section-head">
            <h2>The title race</h2>
          </div>
          <ol className="race-table">
            {season.standings.map((row) => (
              <li key={row.team} data-us={row.team === 'RMA'}>
                <Badge club={row.team} size={26} />
                <span>{clubs[row.team].name}</span>
                <i style={{ width: `${(row.pts / leader) * 100}%` }} />
                <b>{row.pts}</b>
              </li>
            ))}
          </ol>
          <p className="note">
            La Liga points on {longDate(season.asOf)}. The top three have played 18 matches, the others 17.
          </p>
        </div>
      </section>

      <section className="matchday">
        <div className="wrap">
          <h2>Matchday starts long before kick-off</h2>
          <div className="matchday-grid">
            <Link to="/tickets" className="promo promo-tickets">
              <h3>Sit in your seat before you pay for it</h3>
              <p>Choose a section and a stand, and the 3D stadium shows you the view you will get.</p>
              <span>Choose a match</span>
            </Link>
            <Link to={next ? `/matches/${next.id}#rides` : '/matches'} className="promo">
              <h3>Share the drive</h3>
              <p>Offer your spare seats, or find a car leaving from your town.</p>
              <span>See who is driving</span>
            </Link>
            <Link to="/quiz" className="promo">
              <h3>Five questions a week</h3>
              <p>Written from fourteen seasons of real results. Every right answer pays points.</p>
              <span>Play this week’s quiz</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="wrap section">
        <div className="section-head">
          <h2>From the news desk</h2>
        </div>
        <ul className="news-strip">
          {news.slice(0, 3).map((n) => (
            <li key={n.title}>
              <a href={n.url} target="_blank" rel="noreferrer">
                <span>{n.tag}, {longDate(n.date)}</span>
                <h3>{n.title}</h3>
                <p>{n.body}</p>
              </a>
            </li>
          ))}
        </ul>
        <Link to="/news" className="more">All news</Link>
      </section>
    </>
  )
}
