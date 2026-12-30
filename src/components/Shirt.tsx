import { useId } from 'react'

interface Props {
  name?: string
  number?: number | string
  keeper?: boolean
}

/** Back of a shirt. Long names shrink to stay between the seams. */
export function Shirt({ name = '', number = '', keeper = false }: Props) {
  const id = useId()
  const body = keeper ? '#ffc53d' : '#ffffff'
  const fold = keeper ? '#dc9d12' : '#dcd6ec'
  const trim = keeper ? '#0d0722' : '#5b35c8'
  const ink = keeper ? '#0d0722' : '#2a1761'
  const label = name.toUpperCase()
  return (
    <svg className="shirt" viewBox="0 0 240 250" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor={fold} />
          <stop offset=".2" stopColor={body} />
          <stop offset=".78" stopColor={body} />
          <stop offset="1" stopColor={fold} />
        </linearGradient>
      </defs>
      <path d="M84 14 40 32 6 92l36 24 16-22Z" fill={fold} />
      <path d="M156 14l44 18 34 60-36 24-16-22Z" fill={fold} />
      <path d="M6 92l36 24 4-6L10 85ZM234 92l-36 24-4-6 36-25Z" fill={trim} />
      <path d="M84 14c18 13 54 13 72 0l30 14-4 206c-38 9-86 9-124 0L54 28Z" fill={`url(#${id})`} />
      <path d="M84 14c18 13 54 13 72 0l-5-4c-16 9-46 9-62 0Z" fill={trim} />
      <path d="M58 226c40 9 84 9 124 0v8c-38 9-86 9-124 0Z" fill={trim} />
      <path d="M72 120c-3 38-4 70 2 104M168 116c4 40 3 72-3 108" stroke={fold} strokeWidth="3" fill="none" opacity=".7" />
      <text
        x="120" y="74" textAnchor="middle" fill={ink} fontFamily="var(--display)" fontWeight="800" fontSize="27"
        letterSpacing="1.5" {...(label.length > 8 ? { textLength: 108, lengthAdjust: 'spacingAndGlyphs' } : {})}
      >
        {label}
      </text>
      <text x="120" y="184" textAnchor="middle" fill={ink} fontFamily="var(--display)" fontWeight="900" fontSize="132">
        {number}
      </text>
    </svg>
  )
}
