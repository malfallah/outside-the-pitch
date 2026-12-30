import { type FormEvent, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import history from '@data/history.json'
import { api, isDemo } from '@/api'
import { Badge } from '@/components/Badge'
import { Countdown } from '@/components/Countdown'
import { Field, Stepper } from '@/components/Form'
import { clubs, competitionName, type Match, pricing } from '@/lib/data'
import { fullDate, longDate } from '@/lib/format'
import { useAction, useLoad, useTitle } from '@/lib/hooks'
import { useMatches } from '@/lib/liveSeason'
import { isHome, kickoff, opponent } from '@/lib/matches'
import { useSession } from '@/lib/session'
import { useToast } from '@/lib/toast'
import NotFound from './NotFound'

export default function MatchPage() {
  const { id } = useParams()
  const match = useMatches().find((m) => m.id === id)
  if (!match) return <NotFound />
  return <MatchView match={match} />
}

function MatchView({ match }: { match: Match }) {
  const title = `${clubs[match.home].name} v ${clubs[match.away].name}`
  useTitle(title)
  const { hash } = useLocation()
  const start = kickoff(match)
  const open = !match.score && start > new Date()

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <>
      <div className="match-hero">
        <div className="wrap">
          <h1 className="sr-only">{title}</h1>
          <p className="beat-kicker">{competitionName[match.competition]}, {match.round}</p>
          <div className="versus" aria-hidden="true">
            <div><Badge club={match.home} size={76} /><span>{clubs[match.home].name}</span></div>
            <strong>{match.score ? `${match.score[0]}–${match.score[1]}` : 'v'}</strong>
            <div><Badge club={match.away} size={76} /><span>{clubs[match.away].name}</span></div>
          </div>
          {match.score && <p className="sr-only">Final score {match.score[0]}–{match.score[1]}</p>}
          <p>
            {fullDate(match.date)}
            {!match.score && (match.time ? `, ${match.time} in Madrid` : ', kick-off time not confirmed')}
          </p>
          {open && <Countdown to={start} />}
          {open && isHome(match) && <Link to={`/tickets/${match.id}`} className="btn btn-gold">Pick your seat</Link>}
          {!open && !match.score && <p>Kicked off. The score appears here once our results feed has it.</p>}
        </div>
      </div>
      <div className="wrap section split">
        <div>
          <Prediction match={match} open={open} />
          <HeadToHead club={opponent(match)} />
        </div>
        <Rides match={match} open={open} />
      </div>
    </>
  )
}

function Prediction({ match, open }: { match: Match; open: boolean }) {
  const { user, refresh } = useSession()
  const [guess, setGuess] = useState<[number, number]>([2, 1])
  const { data, reload } = useLoad(() => (user ? api.predictions() : Promise.resolve([])), `predictions:${user?.id}`)
  const { busy, run } = useAction()
  const toast = useToast()
  const mine = data?.find((p) => p.matchId === match.id)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      await api.predict(match.id, guess)
      toast('Prediction locked in. Good luck.')
      reload()
      await refresh()
    })
  }
  const names = [clubs[match.home].name, clubs[match.away].name]

  return (
    <section className="panel" id="predict">
      <h2>Your prediction</h2>
      {mine ? (
        <>
          <p className="big-score">{mine.guess[0]}–{mine.guess[1]}</p>
          <p>
            {mine.awarded === null && `Locked in. An exact score is worth ${pricing.points.exactPrediction} points.`}
            {mine.awarded === 0 && 'Not this time.'}
            {!!mine.awarded && `Exactly right. You won ${mine.awarded} points.`}
          </p>
        </>
      ) : !open ? (
        <p>Predictions closed at kick-off.</p>
      ) : (
        <form onSubmit={submit}>
          <p>One guess per match. The exact score wins {pricing.points.exactPrediction} points.</p>
          <div className="guess">
            {names.map((name, i) => (
              <div key={name}>
                <span>{name}</span>
                <Stepper
                  label={`${name} goals`} value={guess[i]} max={20}
                  onChange={(v) => setGuess(i ? [guess[0], v] : [v, guess[1]])}
                />
              </div>
            ))}
          </div>
          {user ? (
            <button className="btn" disabled={busy}>Lock in {guess[0]}–{guess[1]}</button>
          ) : (
            <Link className="btn" to="/login" state={{ from: `/matches/${match.id}` }}>Log in to predict</Link>
          )}
        </form>
      )}
    </section>
  )
}

function HeadToHead({ club }: { club: string }) {
  const meetings = history
    .flatMap((s) => s.results as [string, string, string, number, number][])
    .filter(([, opp]) => opp === club)
    .reverse()
  if (!meetings.length) return null
  const wins = meetings.filter(([, , , gf, ga]) => gf > ga).length
  const draws = meetings.filter(([, , , gf, ga]) => gf === ga).length
  const losses = meetings.length - wins - draws
  return (
    <section className="panel">
      <h2>Against {clubs[club].name}</h2>
      <p>{meetings.length} league meetings from 2012 to 2026.</p>
      <div className="h2h" role="img" aria-label={`${wins} won, ${draws} drawn, ${losses} lost`}>
        {([['W', wins, 'won'], ['D', draws, 'drawn'], ['L', losses, 'lost']] as const).map(
          ([key, n, label]) => n > 0 && <span key={key} className={`h2h-${key}`} style={{ flexGrow: n }}><b>{n}</b> {label}</span>,
        )}
      </div>
      <ul className="meetings">
        {meetings.slice(0, 5).map(([date, , venue, gf, ga]) => (
          <li key={date}>
            <span>{longDate(date)}</span>
            <span>{venue === 'H' ? 'Home' : 'Away'}</span>
            <b>{gf}–{ga}</b>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Rides({ match, open }: { match: Match; open: boolean }) {
  const { user } = useSession()
  const { data: rides, error, reload } = useLoad(() => api.rides(match.id), `rides:${match.id}:${user?.id}`)
  const [town, setTown] = useState('all')
  const [joining, setJoining] = useState<number | null>(null)
  const { busy, run } = useAction()
  const toast = useToast()
  const towns = [...new Set(rides?.map((r) => r.from))].sort()
  const shown = rides?.filter((r) => town === 'all' || r.from === town)
  const drivesAlready = rides?.some((r) => r.driverId === user?.id)

  const offer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    void run(async () => {
      await api.offerRide(match.id, String(form.get('from')), Number(form.get('seats')))
      toast('Your ride is listed.')
      reload()
    })
  }
  const join = (e: FormEvent<HTMLFormElement>, id: number) => {
    e.preventDefault()
    const phone = String(new FormData(e.currentTarget).get('phone'))
    void run(async () => {
      await api.joinRide(id, phone)
      toast('Seat reserved. The driver can see your number.')
      setJoining(null)
      reload()
    })
  }

  return (
    <section className="panel" id="rides">
      <div className="panel-head">
        <h2>Rides to the match</h2>
        {towns.length > 1 && (
          <label className="inline-select">
            From
            <select value={town} onChange={(e) => setTown(e.target.value)}>
              <option value="all">anywhere</option>
              {towns.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        )}
      </div>
      {error && <p className="empty">{error}</p>}
      {shown?.length === 0 && <p className="empty">{open ? 'Nobody is driving yet. You could be the first.' : 'No rides were offered for this match.'}</p>}
      <ul className="rides">
        {shown?.map((r) => {
          const left = r.seats - r.taken
          const own = r.driverId === user?.id
          return (
            <li key={r.id}>
              <div className="ride">
                <div>
                  <b>{r.from}</b>
                  <span>{own ? 'You are driving' : `${r.driver} is driving`}</span>
                </div>
                <span className="seats" aria-label={`${left} of ${r.seats} seats free`}>
                  {Array.from({ length: r.seats }, (_, i) => <i key={i} data-taken={i < r.taken} />)}
                </span>
                {own ? null : r.joined ? (
                  <span className="tag">You are in</span>
                ) : left === 0 ? (
                  <span className="tag tag-muted">Full</span>
                ) : !open ? null : user ? (
                  <button type="button" className="btn btn-small" onClick={() => setJoining(joining === r.id ? null : r.id)}>
                    {joining === r.id ? 'Cancel' : 'Take a seat'}
                  </button>
                ) : (
                  <Link className="btn btn-small" to="/login" state={{ from: `/matches/${match.id}` }}>Log in to join</Link>
                )}
              </div>
              {joining === r.id && (
                <form className="ride-form" onSubmit={(e) => join(e, r.id)}>
                  <Field label="Your phone number" name="phone" type="tel" autoComplete="tel" required hint="Only the driver sees this." />
                  <button className="btn" disabled={busy}>Reserve my seat</button>
                </form>
              )}
              {own && r.passengers.length > 0 && (
                <ul className="passengers">
                  {r.passengers.map((p, i) => (
                    <li key={i}>{p.name}{p.phone && <a href={`tel:${p.phone.replace(/\s/g, '')}`}>{p.phone}</a>}</li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
      {isDemo && !!rides?.length && <p className="note">The demo starts with a few sample rides so you can try this out.</p>}
      {open && user && !drivesAlready && (
        <details className="disclosure">
          <summary>Offer a ride</summary>
          <form className="ride-form" onSubmit={offer}>
            <Field label="Leaving from" name="from" required maxLength={60} />
            <Field label="Free seats" name="seats" type="number" min={1} max={8} defaultValue={3} required />
            <button className="btn" disabled={busy}>List my ride</button>
          </form>
        </details>
      )}
    </section>
  )
}
