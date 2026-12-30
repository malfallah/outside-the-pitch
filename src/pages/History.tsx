import { useState } from 'react'
import history from '@data/history.json'
import { Badge } from '@/components/Badge'
import { PageHead } from '@/components/PageHead'
import { RaceChart } from '@/components/RaceChart'
import { CLUB, clubs, honours } from '@/lib/data'

type Row = [team: string, w: number, d: number, l: number, gf: number, ga: number, pts: number]

const label = (season: string) => season.replace('-', '/')

export default function History() {
  const [index, setIndex] = useState(history.findIndex((s) => s.season === '2023-24'))
  const { season, table, race } = history[index]
  const rows = table as Row[]
  const rank = rows.findIndex((r) => r[0] === CLUB)
  const us = rows[rank]
  const gap = rank === 0 ? us[6] - rows[1][6] : rows[0][6] - us[6]

  return (
    <>
      <PageHead title="History">
        <p>Fifteen European Cups, and every league season since 2012 replayed point by point.</p>
      </PageHead>

      <section className="wrap section">
        <div className="section-head">
          <h2>Kings of Europe, fifteen times</h2>
        </div>
        <ol className="finals" tabIndex={0} aria-label="European Cup finals won, scrollable">
          {honours.europeanCups.map((f, i) => (
            <li key={f.year}>
              <span className="final-count">{i + 1}</span>
              <b>{f.year}</b>
              <strong>{f.score}</strong>
              <span>v {f.opponent}</span>
              <small>{f.city}{f.note && `, ${f.note}`}</small>
            </li>
          ))}
        </ol>
        <dl className="honours">
          {honours.totals.map((t) => <div key={t.name}><dd>{t.count}</dd><dt>{t.name}</dt></div>)}
        </dl>
      </section>

      <section className="archive">
        <div className="wrap section">
          <div className="section-head">
            <h2>Replay a title race</h2>
            <label className="inline-select">
              Season
              <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
                {history.map((s, i) => <option key={s.season} value={i}>{label(s.season)}</option>).reverse()}
              </select>
            </label>
          </div>
          <p className="race-summary">
            {rank === 0
              ? `Real Madrid won the league with ${us[6]} points, ${gap} clear of ${clubs[rows[1][0]].name}.`
              : `${clubs[rows[0][0]].name} won it. Real Madrid finished ${['', 'second', 'third', 'fourth'][rank]} with ${us[6]} points, ${gap === 0 ? 'level at the top' : `${gap} behind`}.`}
          </p>
          <RaceChart race={race} />
          <details className="disclosure">
            <summary>Final table {label(season)}</summary>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">#</th><th scope="col">Club</th><th scope="col">Won</th><th scope="col">Drawn</th>
                    <th scope="col">Lost</th><th scope="col">For</th><th scope="col">Against</th><th scope="col">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([team, ...n], i) => (
                    <tr key={team} data-us={team === CLUB}>
                      <td>{i + 1}</td>
                      <th scope="row"><Badge club={team} size={20} />{clubs[team].name}</th>
                      {n.map((v, k) => <td key={k}>{v}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <p className="note">Tables calculated from openfootball match results.</p>
        </div>
      </section>
    </>
  )
}
