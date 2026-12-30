import type { Tier } from '@/lib/data'

/** One unit is one metre. The pitch lies on y = 0 with the goals on the x axis. */
export const PITCH = { length: 105, width: 68 }

interface TierShape {
  rows: number
  /** Distance of the first row from the touchline */
  start: number
  base: number
  run: number
  rise: number
}

export const tiers: Record<Tier, TierShape> = {
  front: { rows: 16, start: 9, base: 1.2, run: 0.85, rise: 0.42 },
  middle: { rows: 14, start: 24, base: 11, run: 0.85, rise: 0.58 },
  back: { rows: 18, start: 36.5, base: 22, run: 0.8, rise: 0.72 },
}

export type Stand = 'side' | 'corner' | 'goal'
export const standAngle: Record<Stand, number> = { side: Math.PI / 2, corner: 0.68, goal: 0 }

// The bowl is a rounded rectangle. Corners share the same centres at every distance,
// so rings built at different offsets line up point for point.
const CORNER = 6
const HALF_X = PITCH.length / 2 - CORNER
const HALF_Z = PITCH.width / 2 - CORNER
const TAU = Math.PI * 2

/** Lengths of the nine pieces of a lap, starting behind the right-hand goal. */
const lap = (radius: number) => {
  const arc = (radius * Math.PI) / 2
  return [HALF_Z, arc, HALF_X * 2, arc, HALF_Z * 2, arc, HALF_X * 2, arc, HALF_Z]
}
const reference = lap(CORNER + 30)
const referenceTotal = reference.reduce((a, b) => a + b)

/** Point at an angle around the bowl (0 behind a goal, π/2 on a touchline), `offset` metres from the pitch. */
export function bowl(angle: number, offset: number): [x: number, z: number] {
  let left = (((angle % TAU) + TAU) % TAU) * (referenceTotal / TAU)
  let piece = 0
  while (piece < 8 && left > reference[piece]) left -= reference[piece++]
  const f = left / reference[piece]
  const r = CORNER + offset
  const corner = (cx: number, cz: number, from: number): [number, number] => {
    const a = from + (f * Math.PI) / 2
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]
  }
  switch (piece) {
    case 0: return [HALF_X + r, HALF_Z * f]
    case 1: return corner(HALF_X, HALF_Z, 0)
    case 2: return [HALF_X * (1 - 2 * f), HALF_Z + r]
    case 3: return corner(-HALF_X, HALF_Z, Math.PI / 2)
    case 4: return [-HALF_X - r, HALF_Z * (1 - 2 * f)]
    case 5: return corner(-HALF_X, -HALF_Z, Math.PI)
    case 6: return [HALF_X * (2 * f - 1), -HALF_Z - r]
    case 7: return corner(HALF_X, -HALF_Z, Math.PI * 1.5)
    default: return [HALF_X + r, HALF_Z * (f - 1)]
  }
}

/** Angles that split the ring into steps of equal length, so seats never bunch up. */
export function evenAngles(offset: number, spacing: number): number[] {
  const pieces = lap(CORNER + offset)
  const total = pieces.reduce((a, b) => a + b)
  const count = Math.floor(total / spacing)
  return Array.from({ length: count }, (_, k) => {
    let left = (k / count) * total
    let before = 0
    let piece = 0
    while (piece < 8 && left > pieces[piece]) {
      left -= pieces[piece]
      before += reference[piece++]
    }
    return ((before + (left / pieces[piece]) * reference[piece]) / referenceTotal) * TAU
  })
}

export function seatPosition(tier: Tier, stand: Stand): [number, number, number] {
  const t = tiers[tier]
  const row = Math.round(t.rows * 0.45)
  const [x, z] = bowl(standAngle[stand], t.start + row * t.run)
  return [x, t.base + row * t.rise + 1.9, z]
}

export const seatDistance = (tier: Tier, stand: Stand) => Math.round(Math.hypot(...seatPosition(tier, stand)))
