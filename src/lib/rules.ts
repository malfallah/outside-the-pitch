import { type Competition, pricing, type Score, type Tier } from './data'

/**
 * Points and pricing rules. server/src/Rules.php implements the same functions;
 * both read their numbers from data/pricing.json.
 */
const { points } = pricing

export const ticketPrice = (competition: Competition, tier: Tier) => pricing.tickets[competition][tier]

/** Points that can be used on an order: whole blocks, never worth more than the order. */
export function redeemable(subtotal: number, balance: number): number {
  const blocks = Math.min(
    Math.floor(balance / points.redeemBlock),
    Math.floor(subtotal / points.redeemValue),
  )
  return Math.max(0, blocks) * points.redeemBlock
}

export const discountFor = (used: number) => (used / points.redeemBlock) * points.redeemValue

/** Reward for the amount actually paid. */
export const earned = (paid: number) => Math.floor(paid / points.spendBlock) * points.spendReward

export function priceOrder(subtotal: number, balance: number, usePoints: boolean) {
  const pointsUsed = usePoints ? redeemable(subtotal, balance) : 0
  const total = subtotal - discountFor(pointsUsed)
  return { subtotal, pointsUsed, discount: subtotal - total, total, pointsEarned: earned(total) }
}

export const predictionReward = (guess: Score, result: Score) =>
  guess[0] === result[0] && guess[1] === result[1] ? points.exactPrediction : 0

/** ISO 8601 week number, 1 to 53. */
export function isoWeek(date: Date): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7))
  const year = d.getUTCFullYear()
  return { year, week: Math.ceil(((d.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7) }
}
