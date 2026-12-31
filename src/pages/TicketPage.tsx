import { type FormEvent, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type CartItem, isDemo } from '@/api'
import { Stepper } from '@/components/Form'
import { SeatStage } from '@/components/SeatStage'
import { useBag } from '@/lib/bag'
import { clubs, competitionName, type Match, pricing, type Tier, tierName } from '@/lib/data'
import { count, fullDate, money } from '@/lib/format'
import { useLoad, useTitle } from '@/lib/hooks'
import { useMatches } from '@/lib/liveSeason'
import { isHome, kickoff } from '@/lib/matches'
import { ticketPrice } from '@/lib/rules'
import {
  bestSeats, blockIndex, blockKinds, blocksIn, parseSeat, rowsIn, seatId, seatLabel, seatsInBlock, seatsInRow, tierNames, tierOf,
} from '@/lib/seating'
import { useToast } from '@/lib/toast'
import { seatDistance } from '@/stadium/geometry'
import NotFound from './NotFound'

const standName = { side: 'touchline', corner: 'corner', goal: 'behind the goal' }
const max = pricing.maxTicketsPerMatch
const nobody: ReadonlySet<string> = new Set()

export default function TicketPage() {
  const { id } = useParams()
  const match = useMatches().find((m) => m.id === id)
  if (!match || !isHome(match) || match.score || kickoff(match) < new Date()) return <NotFound />
  return <SeatPicker key={match.id} match={match} />
}

function SeatPicker({ match }: { match: Match }) {
  const opponent = clubs[match.away].name
  useTitle(`Tickets for ${opponent}`)
  const { data, error } = useLoad(() => api.takenSeats(match.id), `seats:${match.id}`)
  const taken = useMemo(() => (data ? new Set(data) : nobody), [data])
  const [tier, setTier] = useState<Tier | null>(null)
  const [block, setBlock] = useState<number | null>(null)
  const [seat, setSeat] = useState<string | null>(null)
  const [last, setLast] = useState<string | null>(null)
  const [no3d, setNo3d] = useState(false)
  const bag = useBag()
  const toast = useToast()

  const mine = bag.items.flatMap((i) => (i.kind === 'ticket' && i.matchId === match.id ? [i.seat] : []))
  const priceOf = (t: Tier) => ticketPrice(match.competition, t)
  const total = mine.reduce((sum, id) => sum + priceOf(parseSeat(id)!.tier), 0)
  const free = useMemo(() => {
    const left = new Map<number, number>()
    for (const t of tierNames) {
      for (const b of blocksIn(t)) left.set(b, seatsInBlock(b).filter((id) => !taken.has(id)).length)
    }
    return left
  }, [taken])

  const ticket = (id: string): CartItem => ({ kind: 'ticket', matchId: match.id, seat: id, qty: 1 })
  const remove = (id: string) => {
    bag.setQty(ticket(id), 0)
    if (last === id) setLast(null)
  }
  const toggle = (id: string) => {
    if (mine.includes(id)) return remove(id)
    if (taken.has(id)) return
    if (mine.length >= max) return toast(`You can buy up to ${max} tickets per match.`, 'error')
    bag.add(ticket(id))
    setLast(id)
  }
  const openBlock = (b: number | null) => {
    setSeat(null)
    setBlock(b)
  }
  const lookFrom = (id: string) => {
    setBlock(parseSeat(id)!.block)
    setSeat(id)
  }
  const findSeats = (t: Tier, wanted: number) => {
    const found = bestSeats(t, wanted, new Set([...taken, ...mine]))
    if (!found.length) return toast(`No ${wanted} seats together there. Try fewer, or another section.`, 'error')
    found.forEach((id) => bag.add(ticket(id)))
    setLast(found[0])
    openBlock(parseSeat(found[0])!.block)
  }

  const describeBlock = (b: number) => `Block ${b}, ${money(priceOf(tierOf(b)))}, ${free.get(b)} free`
  const describeSeat = (id: string) => {
    const s = parseSeat(id)!
    const where = `Row ${s.row}, seat ${s.number}`
    if (mine.includes(id)) return `${where}, yours`
    return taken.has(id) ? `${where}, taken` : `${where}, ${money(priceOf(s.tier))}`
  }
  const step = (by: number) => {
    const ring = blocksIn(tierOf(block!))
    openBlock(ring[(blockIndex(block!) + by + ring.length) % ring.length])
  }

  return (
    <div className="seat-page">
      <div className="seat-view">
        {no3d ? (
          <p className="seat-fallback">Your browser cannot show the 3D view. You can still choose your seats from the list.</p>
        ) : (
          <>
            <SeatStage
              taken={taken} mine={mine} tier={tier} block={block} seat={seat} picked={last}
              onBlock={openBlock} onSeat={toggle} onFail={() => setNo3d(true)}
              describeBlock={describeBlock} describeSeat={describeSeat}
              label={
                seat ? `The pitch seen from ${seatLabel(parseSeat(seat)!).toLowerCase()}`
                : block ? `Block ${block} up close, with fans in the taken seats` : 'The whole stadium from above, with free seats lit up'
              }
            />
            <div className="seat-controls">
              {seat ? (
                <button type="button" className="btn btn-gold" onClick={() => setSeat(null)}>Back to the seats</button>
              ) : block ? (
                <>
                  <button type="button" className="btn btn-small btn-night" onClick={() => openBlock(null)}>All blocks</button>
                  <button type="button" className="btn btn-small btn-night" aria-label="Previous block" onClick={() => step(-1)}>‹</button>
                  <button type="button" className="btn btn-small btn-night" aria-label="Next block" onClick={() => step(1)}>›</button>
                  {last && parseSeat(last)!.block === block && (
                    <button type="button" className="btn btn-small btn-gold" onClick={() => setSeat(last)}>Sit down here</button>
                  )}
                </>
              ) : (
                <p>Choose a block. Drag to turn the stadium.</p>
              )}
            </div>
            {!seat && (
              <ul className="seat-key">
                <li data-kind="free">Free</li>
                <li data-kind="taken">Taken</li>
                <li data-kind="mine">Yours</li>
              </ul>
            )}
          </>
        )}
      </div>

      <div className="seat-panel">
        <div>
          <h1>{opponent}</h1>
          <p>{competitionName[match.competition]}, {fullDate(match.date)}, {match.time ?? 'time to be confirmed'}</p>
        </div>
        {error && <p className="empty">{error}</p>}

        {block ? (
          <section className="seat-block" aria-live="polite">
            <h2>Block {block}</h2>
            <p>
              {tierName[tierOf(block)]} section, {standName[blockKinds[blockIndex(block)]]}. {money(priceOf(tierOf(block)))} a seat, {free.get(block)} free.
            </p>
          </section>
        ) : (
          <SectionList tier={tier} onTier={setTier} priceOf={priceOf} free={free} />
        )}

        {mine.length > 0 && (
          <section>
            <h2>Your seats</h2>
            <ul className="my-seats">
              {mine.map((id) => {
                const s = parseSeat(id)!
                return (
                  <li key={id}>
                    <div><b>Block {s.block}, row {s.row}, seat {s.number}</b><span>{money(priceOf(s.tier))}, {seatDistance(id)} m from the centre spot</span></div>
                    {!no3d && <button type="button" className="link" aria-label={`See the view from ${seatLabel(s).toLowerCase()}`} onClick={() => lookFrom(id)}>View</button>}
                    <button type="button" className="link" aria-label={`Remove ${seatLabel(s).toLowerCase()}`} onClick={() => remove(id)}>Remove</button>
                  </li>
                )
              })}
            </ul>
            <Link to="/checkout" className="btn btn-gold btn-wide">Check out {mine.length} for {money(total)}</Link>
          </section>
        )}

        {mine.length < max && (
          <SeatFinder key={max - mine.length} room={max - mine.length} tier={block ? tierOf(block) : tier} onFind={findSeats} />
        )}
        <SeatList block={block} taken={taken} mine={mine} onAdd={toggle} onBlock={openBlock} open={no3d} />
        <p className="note">
          The stadium is a sketch of a modern ground, not a survey of the Bernabéu.
          {isDemo && ' The other fans in this demo are made up.'}
        </p>
      </div>
    </div>
  )
}

function SectionList({ tier, onTier, priceOf, free }: {
  tier: Tier | null
  onTier: (tier: Tier | null) => void
  priceOf: (tier: Tier) => number
  free: Map<number, number>
}) {
  return (
    <section>
      <h2>Sections</h2>
      <ul className="tier-list">
        {tierNames.map((t) => {
          const blocks = blocksIn(t)
          const left = blocks.reduce((n, b) => n + free.get(b)!, 0)
          const all = blocks.reduce((n, b) => n + seatsInBlock(b).length, 0)
          return (
            <li key={t}>
              <button type="button" aria-pressed={tier === t} onClick={() => onTier(tier === t ? null : t)}>
                <b>{tierName[t]}</b>
                <span>Blocks {blocks[0]} to {blocks.at(-1)}</span>
                <strong>{money(priceOf(t))}</strong>
                <span>{count(left)} free</span>
                <i style={{ inlineSize: `${(left / all) * 100}%` }} />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function SeatFinder({ room, tier, onFind }: { room: number; tier: Tier | null; onFind: (tier: Tier, count: number) => void }) {
  const [wanted, setWanted] = useState(Math.min(2, room))
  const section = tier ?? 'middle'
  return (
    <section className="seat-finder">
      <h2>Seats together</h2>
      <p>We find the best free ones in the {tierName[section].toLowerCase()} section.</p>
      <div className="seat-buy">
        <Stepper label="Seats together" value={wanted} min={1} max={room} onChange={setWanted} />
        <button type="button" className="btn" onClick={() => onFind(section, wanted)}>Find {wanted === 1 ? 'a seat' : `${wanted} seats`}</button>
      </div>
    </section>
  )
}

/** The same choice without the 3D view, for keyboards, screen readers and old browsers. */
function SeatList({ block, taken, mine, onAdd, onBlock, open }: {
  block: number | null
  taken: ReadonlySet<string>
  mine: string[]
  onAdd: (id: string) => void
  onBlock: (block: number) => void
  open: boolean
}) {
  const [chosenRow, setRow] = useState(1)
  const rows = block ? Array.from({ length: rowsIn(tierOf(block)) }, (_, i) => i + 1) : []
  const row = Math.min(chosenRow, rows.length)
  const seats = block
    ? Array.from({ length: seatsInRow(block, row) }, (_, i) => i + 1).filter((n) => {
        const id = seatId(block, row, n)
        return !taken.has(id) && !mine.includes(id)
      })
    : []
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const number = Number(new FormData(e.currentTarget).get('seat'))
    if (block && number) onAdd(seatId(block, row, number))
  }
  return (
    <details className="disclosure" open={open}>
      <summary>Pick from a list</summary>
      <form className="seat-list" onSubmit={add}>
        <label className="inline-select">
          Block
          <select value={block ?? ''} onChange={(e) => onBlock(Number(e.target.value))}>
            <option value="" disabled>choose</option>
            {tierNames.map((t) => (
              <optgroup key={t} label={tierName[t]}>{blocksIn(t).map((b) => <option key={b}>{b}</option>)}</optgroup>
            ))}
          </select>
        </label>
        {block && (
          <>
            <label className="inline-select">
              Row
              <select value={row} onChange={(e) => setRow(Number(e.target.value))}>{rows.map((r) => <option key={r}>{r}</option>)}</select>
            </label>
            <label className="inline-select">
              Seat
              <select name="seat" key={`${block}-${row}`}>
                {seats.length === 0 && <option value="">none free</option>}
                {seats.map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <button className="btn btn-small" disabled={!seats.length}>Add seat</button>
          </>
        )}
      </form>
    </details>
  )
}
