import plan from '@data/seating.json'
import type { Tier } from './data'

/**
 * The seating plan. Seat ids look like "207-5-12": block 207, row 5, seat 12.
 * server/src/Seating.php reads the same plan to check what fans order.
 */
export type BlockKind = 'goal' | 'corner' | 'side'
export const blockKinds = plan.blocks as BlockKind[]
export const tierNames = Object.keys(plan.tiers) as Tier[]

export interface Seat {
  tier: Tier
  block: number
  row: number
  number: number
}

export const rowsIn = (tier: Tier) => plan.tiers[tier].rows
export const blockIndex = (block: number) => (block % 100) - 1
export const tierOf = (block: number) => tierNames.find((t) => plan.tiers[t].hundred === Math.floor(block / 100))!
export const blocksIn = (tier: Tier) => blockKinds.map((_, i) => plan.tiers[tier].hundred * 100 + i + 1)
export const allBlocks = tierNames.flatMap(blocksIn)

/** Rows get longer towards the back of a corner, and keep their length everywhere else. */
export function seatsInRow(block: number, row: number): number {
  const seats = plan.tiers[tierOf(block)][blockKinds[blockIndex(block)]]
  return typeof seats === 'number' ? seats : seats[row - 1]
}

export const seatId = (block: number, row: number, number: number) => `${block}-${row}-${number}`

export function parseSeat(id: string): Seat | null {
  if (!/^\d{3}-[1-9]\d?-[1-9]\d?$/.test(id)) return null
  const [block, row, number] = id.split('-').map(Number)
  if (!allBlocks.includes(block)) return null
  const tier = tierOf(block)
  return row <= rowsIn(tier) && number <= seatsInRow(block, row) ? { tier, block, row, number } : null
}

export const seatLabel = (s: Seat) => `Block ${s.block}, row ${s.row}, seat ${s.number}`

const blockSeats = new Map<number, string[]>()
export function seatsInBlock(block: number): string[] {
  let ids = blockSeats.get(block)
  if (!ids) {
    ids = Array.from({ length: rowsIn(tierOf(block)) }, (_, r) =>
      Array.from({ length: seatsInRow(block, r + 1) }, (_, n) => seatId(block, r + 1, n + 1)),
    ).flat()
    blockSeats.set(block, ids)
  }
  return ids
}

/** Small seeded random generator, so the same text always gives the same numbers. */
export function seeded(text: string): () => number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const crowds = new Map<string, Set<string>>()

/** Made-up ticket holders for the demo. They sit in groups, and every match always has the same ones. */
export function sampleCrowd(matchId: string): Set<string> {
  let crowd = crowds.get(matchId)
  if (crowd) return crowd
  crowd = new Set()
  const demand = 0.68 + seeded(matchId)() * 0.14
  for (const block of allBlocks) {
    const random = seeded(`${matchId}:${block}`)
    const full = Math.min(0.97, demand + (random() - 0.4) * 0.3)
    for (let row = 1; row <= rowsIn(tierOf(block)); row++) {
      const seats = seatsInRow(block, row)
      let n = 1
      while (n <= seats) {
        const group = 1 + Math.floor(random() * 4)
        const taken = random() < full
        for (const end = n + group; n < end && n <= seats; n++) if (taken) crowd.add(seatId(block, row, n))
      }
    }
  }
  crowds.set(matchId, crowd)
  return crowd
}

/** The best free seats next to each other: close to the halfway line, around the middle rows. */
export function bestSeats(tier: Tier, count: number, taken: ReadonlySet<string>): string[] {
  let best: string[] = []
  let bestScore = Infinity
  for (const block of blocksIn(tier)) {
    const i = blockIndex(block)
    const kind = blockKinds[i]
    for (let row = 1; row <= rowsIn(tier); row++) {
      const seats = seatsInRow(block, row)
      for (let first = 1; first + count - 1 <= seats; first++) {
        const middle = (first - 1 + count / 2) / seats
        // Distance from the halfway line in blocks. Four side blocks start after three goal and two corner blocks.
        const along = kind === 'side' ? Math.abs((i % 11) - 5 + middle - 2) : kind === 'corner' ? 4 : 6
        const score = along * 6 + Math.abs(row - rowsIn(tier) * 0.55)
        if (score >= bestScore) continue
        const ids = Array.from({ length: count }, (_, n) => seatId(block, row, first + n))
        if (ids.some((id) => taken.has(id))) continue
        best = ids
        bestScore = score
      }
    }
  }
  return best
}
