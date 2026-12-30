import { useState } from 'react'
import { clubs, competitionName, type Match } from '@/lib/data'
import { shortDate } from '@/lib/format'
import { isHome, opponent, ourScore, outcome } from '@/lib/matches'

const UNIT = 26
const STEP = 36

/** Every match as a column: goals scored above the line, conceded below. */
export function SeasonChart({ matches }: { matches: Match[] }) {
  const [active, setActive] = useState<string | null>(null)
  const width = matches.length * STEP
  const scores = matches.map((m) => ourScore(m)!)
  const base = Math.max(...scores.map((s) => s[0])) * UNIT + 24
  const height = base + Math.max(...scores.map((s) => s[1])) * UNIT + 8
  const shown = matches.find((m) => m.id === active) ?? matches[matches.length - 1]
  const [gf, ga] = ourScore(shown)!

  return (
    <figure className="chart">
      <div className="chart-top">
        <p className="chart-readout" aria-live="polite">
          <b>{gf}–{ga}</b> {isHome(shown) ? 'v' : 'at'} {clubs[opponent(shown)].name}
          <span>{shortDate(shown.date)}, {competitionName[shown.competition]}</span>
        </p>
        <ul className="legend">
          <li><i style={{ background: 'var(--series-1)' }} />Scored</li>
          <li><i style={{ background: 'var(--series-muted)' }} />Conceded</li>
        </ul>
      </div>
      <div className="chart-scroll" tabIndex={0} role="group" aria-label="Goals in every match, scrollable">
        <svg viewBox={`0 0 ${width} ${height}`} style={{ minWidth: width * 0.62 }} onPointerLeave={() => setActive(null)}>
          {matches.map((m, i) => {
            const [scored, conceded] = ourScore(m)!
            const x = i * STEP
            return (
              <g
                key={m.id}
                className="chart-column"
                data-active={m.id === shown.id}
                tabIndex={0}
                role="img"
                aria-label={`${shortDate(m.date)}, ${clubs[opponent(m)].name}, ${scored}–${conceded}`}
                onPointerEnter={() => setActive(m.id)}
                onFocus={() => setActive(m.id)}
              >
                <rect x={x} y="0" width={STEP} height={height} className="chart-hit" />
                {scored > 0 && (
                  <path d={bar(x + 7, base - 1, STEP - 14, -scored * UNIT)} fill="var(--series-1)" />
                )}
                {conceded > 0 && (
                  <path d={bar(x + 7, base + 1, STEP - 14, conceded * UNIT)} fill="var(--series-muted)" />
                )}
                <text x={x + STEP / 2} y={base - scored * UNIT - 8} textAnchor="middle">{outcome(m)}</text>
              </g>
            )
          })}
          <line x1="0" x2={width} y1={base} y2={base} className="chart-axis" />
        </svg>
      </div>
    </figure>
  )
}

/** Column rounded at the data end only. Negative height grows upwards. */
function bar(x: number, y: number, w: number, h: number) {
  const r = 4
  const end = y + h
  const inner = end - Math.sign(h) * r
  return `M${x} ${y}V${inner}Q${x} ${end} ${x + r} ${end}H${x + w - r}Q${x + w} ${end} ${x + w} ${inner}V${y}Z`
}
