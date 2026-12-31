import { clubs } from '@/lib/data'

// Drop a file named after the club code into assets/crests and it is used everywhere
const files = import.meta.glob<string>('../assets/crests/*.webp', { eager: true, query: '?url&no-inline', import: 'default' })
const crests = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]),
)

/** Club crest, or a shield in the club's colour when we have no crest for it. The club name is always next to it. */
export function Badge({ club, size = 40 }: { club: string; size?: number }) {
  const height = Math.round(size * 1.15)
  if (crests[club]) {
    return <img className="badge" src={crests[club]} width={size} height={height} alt="" loading="lazy" decoding="async" />
  }
  return (
    <svg className="badge" width={size} height={height} viewBox="0 0 40 46" aria-hidden="true">
      <path d="M3 3h34v22c0 9-7 14.5-17 18.5C10 39.5 3 34 3 25Z" fill={clubs[club].color} stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
      <path d="M3 3h34v7H3Z" fill="#fff" fillOpacity=".22" />
      <text x="20" y="26" textAnchor="middle" fill="#fff" fontSize="14.5" fontWeight="800" fontFamily="var(--display)">
        {club}
      </text>
    </svg>
  )
}
