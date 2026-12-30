import { type KeyboardEvent, type PointerEvent, useState } from 'react'
import { clubs } from '@/lib/data'

const W = 860
const H = 400
const pad = { top: 16, right: 122, bottom: 34, left: 34 }
const series: Record<string, string> = { RMA: 'var(--series-1)', BAR: 'var(--series-2)', ATM: 'var(--series-3)' }

/** Running points total for the three clubs that won every title in the archive. */
export function RaceChart({ race }: { race: Record<string, number[]> }) {
  const [round, setRound] = useState<number | null>(null)
  const teams = Object.keys(series)
  const x = (r: number) => pad.left + ((r - 1) / 37) * (W - pad.left - pad.right)
  const y = (points: number) => H - pad.bottom - (points / 100) * (H - pad.top - pad.bottom)
  const shown = round ?? 38
  const ranked = [...teams].sort((a, b) => race[b][shown - 1] - race[a][shown - 1])

  // Keep the end labels at least 20px apart
  const labels = [...teams]
    .sort((a, b) => race[b][37] - race[a][37])
    .reduce<{ team: string; y: number }[]>((list, team) => {
      const wanted = y(race[team][37]) + 5
      const above = list[list.length - 1]
      return [...list, { team, y: above ? Math.max(wanted, above.y + 20) : wanted }]
    }, [])

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const at = ((e.clientX - box.left) / box.width) * W
    setRound(Math.min(38, Math.max(1, Math.round(((at - pad.left) / (W - pad.left - pad.right)) * 37) + 1)))
  }
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    setRound(Math.min(38, Math.max(1, shown + step)))
  }

  return (
    <figure className="chart">
      <div className="chart-top">
        <p className="chart-readout" aria-live="polite">
          <b>Matchday {shown}</b>
          <span>
            {ranked.map((t) => `${clubs[t].name} ${race[t][shown - 1]}`).join(', ')}
          </span>
        </p>
        <ul className="legend">
          {teams.map((t) => <li key={t}><i style={{ background: series[t] }} />{clubs[t].name}</li>)}
        </ul>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`} className="race" tabIndex={0} role="img"
        aria-label="Points after each matchday. Use the left and right arrow keys to move through the season."
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => setRound(null)} onKeyDown={key}
      >
        {[0, 25, 50, 75, 100].map((p) => (
          <g key={p}>
            <line x1={pad.left} x2={W - pad.right} y1={y(p)} y2={y(p)} className="chart-grid" />
            <text x={pad.left - 8} y={y(p) + 4} textAnchor="end">{p}</text>
          </g>
        ))}
        {[1, 10, 19, 28, 38].map((r) => (
          <text key={r} x={x(r)} y={H - 10} textAnchor="middle">{r}</text>
        ))}
        <line x1={x(shown)} x2={x(shown)} y1={pad.top} y2={H - pad.bottom} className="chart-cross" />
        {[...teams].reverse().map((t) => (
          <g key={t}>
            <polyline points={race[t].map((p, i) => `${x(i + 1)},${y(p)}`).join(' ')} stroke={series[t]} className="race-line" />
            <circle cx={x(shown)} cy={y(race[t][shown - 1])} r="5" fill={series[t]} className="race-dot" />
          </g>
        ))}
        {labels.map((l) => (
          <text key={l.team} x={W - pad.right + 14} y={l.y} className="race-label">
            {clubs[l.team].name.replace(' Madrid', l.team === 'RMA' ? ' Madrid' : '')} {race[l.team][37]}
          </text>
        ))}
      </svg>
    </figure>
  )
}
