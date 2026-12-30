import { Link } from 'react-router'
import { PageHead } from '@/components/PageHead'
import { Shirt } from '@/components/Shirt'
import { type Position, positionName, slugify, squad } from '@/lib/data'
import { age } from '@/lib/format'

const order: Position[] = ['GK', 'DF', 'MF', 'FW']

export default function Squad() {
  const average = squad.reduce((sum, p) => sum + age(p.born), 0) / squad.length
  return (
    <>
      <PageHead title="The dressing room">
        <p>{squad.length} players from {new Set(squad.map((p) => p.nation)).size} countries, {average.toFixed(1)} years old on average.</p>
      </PageHead>
      {order.map((position) => (
        <section key={position} className="wrap locker">
          <h2>{positionName[position]}</h2>
          <ul>
            {squad.filter((p) => p.position === position).sort((a, b) => a.number - b.number).map((p) => (
              <li key={p.number}>
                <Link to={`/squad/${slugify(p.name)}`}>
                  <Shirt name={p.shirt} number={p.number} keeper={position === 'GK'} />
                  <b>{p.name}</b>
                  <span>{p.nation}, {age(p.born)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
