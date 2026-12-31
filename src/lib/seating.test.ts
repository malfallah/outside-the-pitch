import { describe, expect, it } from 'vitest'
import { seatSpot } from '@/stadium/geometry'
import { allBlocks, bestSeats, parseSeat, sampleCrowd, seatsInBlock, seatsInRow, tierNames } from './seating'

describe('seating plan', () => {
  it('accepts only seats that exist', () => {
    expect(parseSeat('207-5-12')).toEqual({ tier: 'middle', block: 207, row: 5, number: 12 })
    for (const id of ['', '207-5', '207-0-1', '207-15-1', '207-5-25', '223-1-1', '407-1-1', '207-5-1x']) {
      expect(parseSeat(id), id).toBeNull()
    }
  })

  it('leaves room for a person in every seat', () => {
    for (const block of allBlocks) {
      for (const row of [1, 8, 14]) {
        const last = seatsInRow(block, row)
        for (const n of [1, last - 1]) {
          const [a, b] = [seatSpot(`${block}-${row}-${n}`), seatSpot(`${block}-${row}-${n + 1}`)]
          const gap = Math.hypot(a.x - b.x, a.z - b.z)
          expect(gap, `${block}-${row}-${n}`).toBeGreaterThan(0.8)
          expect(gap, `${block}-${row}-${n}`).toBeLessThan(1.05)
        }
      }
    }
  })

  it('fills most of the ground with the same sample crowd every time', () => {
    const crowd = sampleCrowd('liga-18')
    const total = allBlocks.flatMap(seatsInBlock).length
    expect(crowd.size / total).toBeGreaterThan(0.6)
    expect(crowd.size / total).toBeLessThan(0.95)
    expect([...crowd].every(parseSeat)).toBe(true)
  })

  it('finds free seats side by side near the halfway line', () => {
    const taken = sampleCrowd('liga-18')
    for (const tier of tierNames) {
      const seats = bestSeats(tier, 4, taken).map((id) => parseSeat(id)!)
      expect(seats).toHaveLength(4)
      expect(seats.every((s, i) => s.row === seats[0].row && s.number === seats[0].number + i)).toBe(true)
      expect(Math.abs(seatSpot(`${seats[0].block}-1-1`).x)).toBeLessThan(47)
      expect(seats.some((s) => taken.has(`${s.block}-${s.row}-${s.number}`))).toBe(false)
    }
    expect(bestSeats('front', 2, new Set(allBlocks.flatMap(seatsInBlock)))).toEqual([])
  })
})
