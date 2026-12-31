import { beforeEach, describe, expect, it } from 'vitest'
import type { Match } from '@/lib/data'
import { sampleCrowd, seatsInBlock } from '@/lib/seating'
import { createDemoApi, DEMO_ADMIN } from './demo'
import type { Api, CartItem } from './types'

const NOW = new Date('2026-12-30T12:00:00Z')
const fan = { firstName: 'Test', lastName: 'Fan', email: 'Fan@Example.com', password: 'longenough' }

/** Free middle-tier seats for m1 */
const seats = (count: number) =>
  seatsInBlock(207)
    .filter((id) => !sampleCrowd('m1').has(id))
    .slice(0, count)
    .map((seat) => ({ kind: 'ticket', matchId: 'm1', seat, qty: 1 }) as const)

let matches: Match[]
let api: Api

beforeEach(async () => {
  const store = new Map<string, string>()
  matches = [
    { id: 'm1', competition: 'liga', round: '', date: '2027-01-03', time: '16:15', home: 'RMA', away: 'GET', score: null },
    { id: 'm2', competition: 'liga', round: '', date: '2027-01-09', time: null, home: 'MLG', away: 'RMA', score: null },
    { id: 'old', competition: 'liga', round: '', date: '2026-12-13', time: null, home: 'RMA', away: 'OSA', score: [5, 0] },
  ]
  api = createDemoApi({
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    matches: () => matches,
    now: () => NOW,
  })
  await api.register(fan)
})

describe('accounts', () => {
  it('logs in case-insensitively and rejects a wrong password', async () => {
    await api.logout()
    expect(await api.me()).toBeNull()
    await expect(api.login('fan@example.com', 'wrong-password')).rejects.toThrow('do not match')
    expect((await api.login('FAN@example.com', fan.password)).firstName).toBe('Test')
  })

  it('never exposes password material', async () => {
    expect(Object.keys((await api.me())!)).not.toEqual(expect.arrayContaining(['hash']))
  })

  it('resets a password once per token', async () => {
    const token = await api.forgotPassword(fan.email)
    await api.resetPassword(token!, 'another-one')
    await expect(api.resetPassword(token!, 'third-time')).rejects.toThrow('expired')
    await expect(api.login(fan.email, 'another-one')).resolves.toBeTruthy()
  })
})

describe('checkout', () => {
  it('takes stock and gives the spending bonus', async () => {
    const order = await api.checkout({
      items: [...seats(2), { kind: 'product', id: 'scarf', qty: 1 }],
      usePoints: false, address: '',
    })
    expect(order.total).toBe(978)
    expect((await api.me())!.points).toBe(200)
    expect((await api.products()).find((p) => p.id === 'scarf')!.stock).toBe(119)
  })

  it('changes nothing when one line fails', async () => {
    await expect(
      api.checkout({
        items: [{ kind: 'product', id: 'scarf', qty: 1 }, { kind: 'product', id: 'mannequin', qty: 99 }],
        usePoints: false, address: '',
      }),
    ).rejects.toThrow('Only 8 left')
    expect((await api.products()).find((p) => p.id === 'scarf')!.stock).toBe(120)
  })

  it('refuses away matches, more than six tickets and seats that do not exist', async () => {
    const buy = (items: CartItem[]) => api.checkout({ items, usePoints: false, address: '' })
    await expect(buy([{ ...seats(1)[0], matchId: 'm2' }])).rejects.toThrow('home matches')
    await expect(buy(seats(7))).rejects.toThrow('up to 6')
    await expect(buy([{ kind: 'ticket', matchId: 'm1', seat: '207-99-1', qty: 1 }])).rejects.toThrow('does not exist')
  })

  it('sells every seat once', async () => {
    const buy = (items: CartItem[]) => api.checkout({ items, usePoints: false, address: '' })
    const [mine] = seats(1)
    await buy([mine])
    expect(await api.takenSeats('m1')).toContain(mine.seat)
    await expect(buy([mine])).rejects.toThrow('just been taken')
    const [crowd] = sampleCrowd('m1')
    await expect(buy([{ ...mine, seat: crowd }])).rejects.toThrow('just been taken')
  })
})

describe('predictions', () => {
  it('pays 700 points when the exact score comes in', async () => {
    await api.predict('m1', [2, 0])
    await expect(api.predict('m1', [3, 0])).rejects.toThrow('already')
    await expect(api.predict('old', [5, 0])).rejects.toThrow('started')
    matches[0] = { ...matches[0], score: [2, 0] }
    expect((await api.me())!.points).toBe(700)
    expect((await api.me())!.points).toBe(700)
  })
})

describe('rides', () => {
  it('fills up and shows phone numbers to the driver only', async () => {
    await api.offerRide('m1', 'Segovia', 1)
    await api.register({ ...fan, email: 'second@example.com' })
    const [ride] = await api.rides('m1')
    await api.joinRide(ride.id, '600 000 000')
    expect((await api.rides('m1'))[0]).toMatchObject({ taken: 1, joined: true, passengers: [] })
    await api.register({ ...fan, email: 'third@example.com' })
    await expect(api.joinRide(ride.id, '1')).rejects.toThrow('full')
    await api.login(fan.email, fan.password)
    expect((await api.rides('m1'))[0].passengers).toEqual([{ name: 'Test Fan', phone: '600 000 000' }])
  })
})

describe('admin', () => {
  it('is closed to fans', async () => {
    await expect(api.admin.fans()).rejects.toThrow('Only admins')
    await expect(api.admin.settle('m1', [1, 0])).rejects.toThrow('Only admins')
  })

  it('settles a match once', async () => {
    await api.predict('m1', [1, 0])
    await api.login(DEMO_ADMIN.email, DEMO_ADMIN.password)
    expect(await api.admin.settle('m1', [1, 0])).toBe(1)
    expect(await api.admin.settle('m1', [1, 0])).toBe(0)
  })
})
