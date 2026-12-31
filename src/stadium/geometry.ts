import type { Tier } from '@/lib/data'
import { type BlockKind, blockIndex, blockKinds, parseSeat, rowsIn, seatId, seatsInRow, tierOf } from '@/lib/seating'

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
  front: { rows: rowsIn('front'), start: 9, base: 1.2, run: 0.85, rise: 0.42 },
  middle: { rows: rowsIn('middle'), start: 24, base: 11, run: 0.85, rise: 0.58 },
  back: { rows: rowsIn('back'), start: 36.5, base: 22, run: 0.8, rise: 0.72 },
}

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

const lapLength: Record<BlockKind, number> = {
  goal: (HALF_Z * 2) / blockKinds.slice(0, 3).length,
  corner: reference[1] / 2,
  side: (HALF_X * 2) / 4,
}
const blockStart: number[] = []
blockKinds.reduce((at, kind) => {
  blockStart.push(at)
  return at + lapLength[kind]
}, -HALF_Z)

const AISLE = 1.2

/** Angle inside a block, from one aisle (0) to the next (1). */
export function blockAngle(block: number, offset: number, t: number): number {
  const i = blockIndex(block)
  const kind = blockKinds[i]
  const length = lapLength[kind]
  // Corner blocks get wider towards the back, the aisles do not
  const stretch = kind === 'corner' ? (CORNER + offset) / (CORNER + 30) : 1
  const inset = AISLE / 2 / stretch
  return ((blockStart[i] + inset + t * (length - inset * 2)) / referenceTotal) * TAU
}

export interface Spot {
  x: number
  /** Floor under the seat */
  y: number
  z: number
  /** Turns an object that looks along +z towards the pitch */
  facing: number
}

export function spotAt(tier: Tier, block: number, row: number, t: number): Spot {
  const shape = tiers[tier]
  const offset = shape.start + (row - 1) * shape.run + 0.4
  const angle = blockAngle(block, offset, t)
  const [x, z] = bowl(angle, offset)
  const [ix, iz] = bowl(angle, offset - 1)
  return { x, y: shape.base + (row - 1) * shape.rise, z, facing: Math.atan2(ix - x, iz - z) }
}

export function seatSpot(id: string): Spot {
  const seat = parseSeat(id)!
  return spotAt(seat.tier, seat.block, seat.row, (seat.number - 0.5) / seatsInRow(seat.block, seat.row))
}

/** Metres from a seat to the centre spot. */
export function seatDistance(id: string): number {
  const { x, y, z } = seatSpot(id)
  return Math.round(Math.hypot(x, y, z))
}

/** Middle of a block and the direction from there to the pitch. */
export function blockView(block: number) {
  const tier = tierOf(block)
  const { rows, run, rise } = tiers[tier]
  const spot = spotAt(tier, block, (rows + 1) / 2, 0.5)
  const [a, b] = [seatSpot(seatId(block, rows, 1)), seatSpot(seatId(block, rows, seatsInRow(block, rows)))]
  return {
    centre: { x: spot.x, y: spot.y + 0.7, z: spot.z },
    inward: { x: Math.sin(spot.facing), z: Math.cos(spot.facing) },
    width: Math.hypot(a.x - b.x, a.z - b.z),
    /** Length of the slope from the first row to the last */
    depth: Math.hypot(rows * run, rows * rise),
  }
}
