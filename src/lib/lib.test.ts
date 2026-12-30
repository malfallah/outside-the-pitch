import { describe, expect, it } from 'vitest'
import history from '@data/history.json'
import { type Match, season, squad } from './data'
import { kickoff, mergeFeed, outcome, played, record, timeUntil } from './matches'
import { discountFor, isoWeek, predictionReward, priceOrder, redeemable } from './rules'

const match = (over: Partial<Match>): Match => ({
  id: 'x', competition: 'liga', round: 'Matchday 1', date: '2027-01-03', time: '16:15',
  home: 'RMA', away: 'GET', score: null, ...over,
})

describe('season data', () => {
  it('matches the published 2026/27 league record', () => {
    const league = played(season.matches.filter((m) => m.competition === 'liga')).filter((m) => m.date <= season.asOf)
    expect(record(league)).toEqual({ p: 18, w: 14, d: 1, l: 3, gf: 47, ga: 14 })
  })

  it('matches the published Champions League record', () => {
    expect(record(season.matches.filter((m) => m.competition === 'ucl' && m.date <= season.asOf))).toEqual({
      p: 6, w: 6, d: 0, l: 0, gf: 22, ga: 10,
    })
  })

  it('has the right champions in the archive', () => {
    const champions = history.map((s) => s.table[0][0])
    expect(champions).toEqual([
      'BAR', 'ATM', 'BAR', 'BAR', 'RMA', 'BAR', 'BAR', 'RMA', 'ATM', 'RMA', 'BAR', 'RMA', 'BAR', 'BAR',
    ])
    for (const s of history) expect(s.results).toHaveLength(38)
  })

  it('gives every player a different number', () => {
    expect(new Set(squad.map((p) => p.number)).size).toBe(squad.length)
  })
})

describe('matches', () => {
  it('converts Madrid time to an instant in winter and summer', () => {
    expect(kickoff(match({})).toISOString()).toBe('2027-01-03T15:15:00.000Z')
    expect(kickoff(match({ date: '2026-09-20' })).toISOString()).toBe('2026-09-20T14:15:00.000Z')
    expect(kickoff(match({ date: '2026-10-25' })).toISOString()).toBe('2026-10-25T15:15:00.000Z')
  })

  it('reads the outcome from our side', () => {
    expect(outcome(match({ score: [2, 1] }))).toBe('W')
    expect(outcome(match({ home: 'GET', away: 'RMA', score: [2, 1] }))).toBe('L')
    expect(outcome(match({}))).toBeNull()
  })

  it('only fills gaps when merging the live feed', () => {
    const base = [match({ id: 'a' }), match({ id: 'b', away: 'LEV', score: [1, 0] })]
    const merged = mergeFeed(
      base,
      [
        { round: '', team1: 'RMA', team2: 'GET', score: { ft: [3, 0] } },
        { round: '', team1: 'RMA', team2: 'LEV', score: [9, 9] },
      ],
      (name) => name,
    )
    expect(merged.map((m) => m.score)).toEqual([[3, 0], [1, 0]])
  })

  it('never counts below zero', () => {
    expect(timeUntil(new Date(0), new Date(5000))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 })
  })
})

describe('points', () => {
  it('redeems whole blocks and never more than the order is worth', () => {
    expect(redeemable(120, 1000)).toBe(400)
    expect(redeemable(500, 399)).toBe(200)
    expect(redeemable(49, 1000)).toBe(0)
    expect(discountFor(400)).toBe(100)
  })

  it('rewards the amount paid after the discount', () => {
    expect(priceOrder(1040, 400, true)).toEqual({
      subtotal: 1040, pointsUsed: 400, discount: 100, total: 940, pointsEarned: 200,
    })
    expect(priceOrder(1040, 400, false).pointsEarned).toBe(400)
  })

  it('pays only exact predictions', () => {
    expect(predictionReward([2, 1], [2, 1])).toBe(700)
    expect(predictionReward([1, 2], [2, 1])).toBe(0)
  })

  it('knows ISO weeks around new year', () => {
    expect(isoWeek(new Date('2026-12-30T00:00:00Z'))).toEqual({ year: 2026, week: 53 })
    expect(isoWeek(new Date('2027-01-04T00:00:00Z'))).toEqual({ year: 2027, week: 1 })
  })
})
