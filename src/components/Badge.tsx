import { clubs } from '@/lib/data'

/** Neutral club marker in the club's colour. Real crests are trademarks, so we do not ship them. */
export function Badge({ club, size = 40 }: { club: string; size?: number }) {
  const { color } = clubs[club]
  return (
    <svg className="badge" width={size} height={size * 1.15} viewBox="0 0 40 46" aria-hidden="true">
      <path d="M3 3h34v22c0 9-7 14.5-17 18.5C10 39.5 3 34 3 25Z" fill={color} stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
      <path d="M3 3h34v7H3Z" fill="#fff" fillOpacity=".22" />
      <text x="20" y="26" textAnchor="middle" fill="#fff" fontSize="14.5" fontWeight="800" fontFamily="var(--display)">
        {club}
      </text>
    </svg>
  )
}
