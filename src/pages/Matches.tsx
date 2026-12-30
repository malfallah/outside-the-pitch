import { useState } from 'react'
import { Choice } from '@/components/Form'
import { MatchRow } from '@/components/MatchRow'
import { PageHead } from '@/components/PageHead'
import { type Competition, competitionName, type Match } from '@/lib/data'
import { monthLabel } from '@/lib/format'
import { useMatches } from '@/lib/liveSeason'
import { kickoff, played, record } from '@/lib/matches'

const byMonth = (matches: Match[]) => Object.entries(Object.groupBy(matches, (m) => monthLabel(m.date)))

export default function Matches() {
  const matches = useMatches()
  const [view, setView] = useState<'fixtures' | 'results'>('fixtures')
  const [competition, setCompetition] = useState<Competition | 'all'>('all')

  const chosen = matches.filter((m) => competition === 'all' || m.competition === competition)
  const results = chosen.filter((m) => m.score || kickoff(m) < new Date()).reverse()
  const fixtures = chosen.filter((m) => !results.includes(m))
  const total = record(played(chosen))
  const months = byMonth(view === 'fixtures' ? fixtures : results)

  return (
    <>
      <PageHead title="Matches">
        <p>Won {total.w}, drew {total.d}, lost {total.l}. {total.gf} scored, {total.ga} conceded.</p>
      </PageHead>
      <div className="wrap section">
        <div className="filters">
          <Choice
            legend="Show" value={view} onChange={setView}
            options={[{ value: 'fixtures', label: 'Upcoming' }, { value: 'results', label: 'Results' }]}
          />
          <Choice
            legend="Competition" value={competition} onChange={setCompetition}
            options={[
              { value: 'all', label: 'All' },
              ...(Object.entries(competitionName) as [Competition, string][]).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        {months.length === 0 && <p className="empty">Nothing scheduled here right now. Try another competition.</p>}
        {months.map(([month, list]) => (
          <section key={month} className="month">
            <h2>{month}</h2>
            <div className="match-list">{list!.map((m) => <MatchRow key={m.id} match={m} />)}</div>
          </section>
        ))}
        {view === 'fixtures' && (
          <p className="note">Dates without a time are the league’s provisional round dates and can move by a day or two.</p>
        )}
      </div>
    </>
  )
}
