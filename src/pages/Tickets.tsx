import { Link } from 'react-router'
import { Badge } from '@/components/Badge'
import { PageHead } from '@/components/PageHead'
import { clubs, competitionName } from '@/lib/data'
import { money, shortDate, dayName } from '@/lib/format'
import { useMatches } from '@/lib/liveSeason'
import { isHome, upcoming } from '@/lib/matches'
import { ticketPrice } from '@/lib/rules'

export default function Tickets() {
  const home = upcoming(useMatches()).filter(isHome)
  return (
    <>
      <PageHead title="Tickets">
        <p>Pick a match, choose your exact seat in 3D, and look out from it before you buy.</p>
      </PageHead>
      <div className="wrap section">
        {home.length === 0 && <p className="empty">No home matches on sale. New fixtures come out in summer.</p>}
        <ul className="stubs">
          {home.map((m) => (
            <li key={m.id}>
              <Link to={`/tickets/${m.id}`} className="stub">
                <div className="stub-date"><b>{shortDate(m.date)}</b><span>{dayName(m.date)}, {m.time ?? 'time TBC'}</span></div>
                <div className="stub-body">
                  <Badge club={m.away} size={44} />
                  <div>
                    <h2>{clubs[m.away].name}</h2>
                    <span>{competitionName[m.competition]}, {m.round.toLowerCase()}</span>
                  </div>
                </div>
                <div className="stub-price"><span>from</span><b>{money(ticketPrice(m.competition, 'back'))}</b></div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
