import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Choice, Stepper } from '@/components/Form'
import { useBag } from '@/lib/bag'
import { clubs, competitionName, type Match, pricing, type Tier, tierName } from '@/lib/data'
import { fullDate, money } from '@/lib/format'
import { useTitle } from '@/lib/hooks'
import { useMatches } from '@/lib/liveSeason'
import { isHome, kickoff } from '@/lib/matches'
import { ticketPrice } from '@/lib/rules'
import { useToast } from '@/lib/toast'
import { seatDistance, seatPosition, type Stand } from '@/stadium/geometry'
import type { Stadium } from '@/stadium/stadium'
import { reducedMotion, StadiumCanvas } from '@/stadium/StadiumCanvas'
import NotFound from './NotFound'

const standName: Record<Stand, string> = { side: 'Touchline', corner: 'Corner', goal: 'Behind the goal' }
const overview = { x: 0, y: 138, z: 112 }

export default function TicketPage() {
  const { id } = useParams()
  const match = useMatches().find((m) => m.id === id)
  if (!match || !isHome(match) || match.score || kickoff(match) < new Date()) return <NotFound />
  return <SeatPicker match={match} />
}

function SeatPicker({ match }: { match: Match }) {
  const opponent = clubs[match.away].name
  useTitle(`Tickets for ${opponent}`)
  const [tier, setTier] = useState<Tier>('middle')
  const [stand, setStand] = useState<Stand>('side')
  const [view, setView] = useState<'map' | 'seat'>('map')
  const [qty, setQty] = useState(2)
  const [no3d, setNo3d] = useState(false)
  const bag = useBag()
  const toast = useToast()
  const navigate = useNavigate()
  const camera = useRef({ ...overview, tx: 0, ty: 0, tz: 6 })
  const lit = useRef<Tier | null>(null)

  const price = ticketPrice(match.competition, tier)
  const inBag = bag.items.reduce((n, i) => (i.kind === 'ticket' && i.matchId === match.id ? n + i.qty : n), 0)
  const room = pricing.maxTicketsPerMatch - inBag

  const onFrame = (s: Stadium, seconds: number) => {
    const wanted = view === 'map' ? tier : null
    if (lit.current !== wanted) {
      s.highlight(wanted)
      lit.current = wanted
    }
    const [x, y, z] = seatPosition(tier, stand)
    const seated = view === 'seat'
    // On the map, orbit gently towards the chosen stand
    const goal = seated
      ? { x, y, z, tx: Math.sin(seconds * 0.25) * 9, ty: 0, tz: 0 }
      : { x: x * 0.62, y: overview.y, z: Math.max(40, z * 1.15), tx: 0, ty: 0, tz: 4 }
    const c = camera.current
    const ease = reducedMotion() ? 1 : 0.055
    for (const k of Object.keys(c) as (keyof typeof c)[]) c[k] += (goal[k] - c[k]) * ease
    s.look(c, { x: c.tx, y: c.ty, z: c.tz })
  }

  const add = () => {
    bag.add({ kind: 'ticket', matchId: match.id, tier, qty: Math.min(qty, room) })
    toast(`${qty} ${qty === 1 ? 'ticket' : 'tickets'} added to your bag.`)
    navigate('/checkout')
  }

  return (
    <div className="seat-page">
      <div className="seat-view">
        <StadiumCanvas
          onFrame={onFrame}
          onReady={() => (lit.current = null)}
          onFail={() => setNo3d(true)}
          label={view === 'seat' ? `View of the pitch from the ${tierName[tier].toLowerCase()} section, ${standName[stand].toLowerCase()}` : 'Stadium from above with your section lit up'}
        />
        {no3d ? (
          <p className="seat-fallback">Your browser cannot show the 3D view. You can still choose a section and buy.</p>
        ) : (
          <button type="button" className="btn btn-gold seat-toggle" onClick={() => setView(view === 'map' ? 'seat' : 'map')}>
            {view === 'map' ? 'Sit down here' : 'Back to the map'}
          </button>
        )}
      </div>
      <div className="seat-panel">
        <h1>{opponent}</h1>
        <p>{competitionName[match.competition]}, {fullDate(match.date)}, {match.time ?? 'time to be confirmed'}</p>
        <Choice
          legend="Section" value={tier} onChange={setTier}
          options={(['front', 'middle', 'back'] as Tier[]).map((t) => ({
            value: t,
            label: <>{tierName[t]} <b>{money(ticketPrice(match.competition, t))}</b></>,
          }))}
        />
        <Choice
          legend="Stand" value={stand} onChange={setStand}
          options={(Object.keys(standName) as Stand[]).map((s) => ({ value: s, label: standName[s] }))}
        />
        <p className="note">About {seatDistance(tier, stand)} metres from the centre spot. The model is a sketch of a modern ground, not a survey of the Bernabéu.</p>
        <div className="seat-buy">
          {room > 0 ? (
            <>
              <Stepper label="Tickets" value={Math.min(qty, room)} min={1} max={room} onChange={setQty} />
              <button type="button" className="btn" onClick={add}>Add for {money(price * Math.min(qty, room))}</button>
            </>
          ) : (
            <p>You have the maximum of {pricing.maxTicketsPerMatch} tickets for this match in your bag.</p>
          )}
        </div>
      </div>
    </div>
  )
}
