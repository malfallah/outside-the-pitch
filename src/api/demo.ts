import challenges from '@data/challenges.json'
import productsJson from '@data/products.json'
import { clubs, type Match, pricing, type Score, season } from '@/lib/data'
import { isHome, kickoff, opponent } from '@/lib/matches'
import { isoWeek, predictionReward, priceOrder, ticketPrice } from '@/lib/rules'
import { parseSeat, sampleCrowd, seatLabel } from '@/lib/seating'
import { type Api, ApiError, type Feedback, type Order, type OrderLine, type Product, type User } from './types'

/**
 * The whole backend, in the visitor's own browser. It follows the same rules as
 * the PHP API so the site works on static hosting. Nothing leaves the device.
 */

interface Account extends User {
  salt: string
  hash: string
  reset?: string
}

interface Db {
  version: 1
  nextId: number
  session: number | null
  accounts: Account[]
  products: Product[]
  orders: Order[]
  /** Seats bought in this browser, by match */
  seatsSold?: Record<string, string[]>
  predictions: { userId: number; matchId: string; guess: Score; awarded: number | null }[]
  rides: { id: number; matchId: string; driverId: number; from: string; seats: number }[]
  passengers: { rideId: number; userId: number; phone: string }[]
  quiz: { userId: number; year: number; week: number; correct: number; points: number }[]
  feedback: Feedback[]
}

export interface DemoOptions {
  storage: Pick<Storage, 'getItem' | 'setItem'>
  matches?: () => Match[]
  now?: () => Date
}

const KEY = 'outside-the-pitch'
export const DEMO_ADMIN = { email: 'admin@demo.test', password: 'floodlights' }

const toHex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')

async function hashPassword(password: string, salt: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  return toHex(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 60_000 },
      key,
      256,
    ),
  )
}

function seed(): Db {
  const fan = (id: number, firstName: string, lastName: string, points: number): Account => ({
    id, firstName, lastName, points,
    email: `${firstName.toLowerCase()}@demo.test`,
    phone: '', address: '', bio: '', role: 'fan', salt: '', hash: '',
  })
  const home = season.matches.filter((m) => isHome(m) && !m.score)
  return {
    version: 1,
    nextId: 100,
    session: null,
    accounts: [fan(2, 'Lina', 'Haddad', 900), fan(3, 'Marco', 'Ruiz', 400), fan(4, 'Sofia', 'Novak', 1300)],
    products: structuredClone(productsJson),
    orders: [],
    seatsSold: {},
    predictions: [],
    rides: home.slice(0, 4).flatMap((m, i) => [
      { id: 10 + i * 2, matchId: m.id, driverId: 2, from: 'Alcalá de Henares', seats: 3 },
      { id: 11 + i * 2, matchId: m.id, driverId: 3, from: 'Toledo', seats: 2 },
    ]),
    passengers: home.slice(0, 1).map(() => ({ rideId: 11, userId: 4, phone: '' })),
    quiz: [],
    feedback: [],
  }
}

export function createDemoApi({ storage, matches = () => season.matches, now = () => new Date() }: DemoOptions): Api {
  const load = (): Db => {
    try {
      const saved = JSON.parse(storage.getItem(KEY) ?? 'null') as Db | null
      if (saved?.version === 1) return saved
    } catch {
      // Corrupt storage: start again
    }
    return seed()
  }
  const save = (db: Db) => storage.setItem(KEY, JSON.stringify(db))

  /** Runs a change against the store and saves it only if nothing threw. */
  const write = <T>(change: (db: Db) => T): T => {
    const db = load()
    const result = change(db)
    save(db)
    return result
  }

  const publicUser = ({ id, firstName, lastName, email, phone, address, bio, points, role }: Account): User => ({
    id, firstName, lastName, email, phone, address, bio, points, role,
  })
  const findUser = (db: Db, id: number) => db.accounts.find((a) => a.id === id)
  const current = (db: Db): Account => {
    const user = db.session === null ? undefined : findUser(db, db.session)
    if (!user) throw new ApiError('Log in first.')
    return user
  }
  const requireAdmin = (db: Db) => {
    if (current(db).role !== 'admin') throw new ApiError('Only admins can do that.')
  }
  const openMatch = (id: string) => {
    const match = matches().find((m) => m.id === id)
    if (!match) throw new ApiError('That match does not exist.')
    if (match.score || kickoff(match) <= now()) throw new ApiError('That match has already started.')
    return match
  }
  const nameOf = (a?: Account) => (a ? `${a.firstName} ${a.lastName}` : 'Former member')

  /** Pays every open prediction whose match now has a result. */
  const settleKnown = (db: Db) => {
    for (const p of db.predictions) {
      const score = p.awarded === null ? matches().find((m) => m.id === p.matchId)?.score : null
      if (!score) continue
      p.awarded = predictionReward(p.guess, score)
      const fan = findUser(db, p.userId)
      if (fan) fan.points += p.awarded
    }
  }

  const createAccount = async (
    input: { firstName: string; lastName: string; email: string; password: string },
    role: User['role'],
  ): Promise<User> => {
    const email = input.email.trim().toLowerCase()
    if (input.password.length < 8) throw new ApiError('Use at least 8 characters for your password.')
    const salt = crypto.randomUUID()
    const hash = await hashPassword(input.password, salt)
    return write((db) => {
      if (db.accounts.some((a) => a.email === email)) throw new ApiError('That email already has an account.')
      const account: Account = {
        id: db.nextId++, email, role, salt, hash,
        firstName: input.firstName.trim(), lastName: input.lastName.trim(),
        phone: '', address: '', bio: '', points: 0,
      }
      db.accounts.push(account)
      db.session = account.id
      return publicUser(account)
    })
  }

  return {
    async me() {
      return write((db) => {
        settleKnown(db)
        const user = db.session === null ? undefined : findUser(db, db.session)
        return user ? publicUser(user) : null
      })
    },

    async login(email, password) {
      const address = email.trim().toLowerCase()
      const account = load().accounts.find((a) => a.email === address)
      if (!account && address === DEMO_ADMIN.email && password === DEMO_ADMIN.password) {
        return createAccount({ firstName: 'Club', lastName: 'Admin', email, password }, 'admin')
      }
      if (!account?.hash || (await hashPassword(password, account.salt)) !== account.hash) {
        throw new ApiError('Email and password do not match.')
      }
      return write((db) => {
        db.session = account.id
        return publicUser(account)
      })
    },

    register: (input) => {
      if (input.email.trim().toLowerCase() === DEMO_ADMIN.email) {
        return Promise.reject(new ApiError('That email already has an account.'))
      }
      return createAccount(input, 'fan')
    },

    async logout() {
      write((db) => (db.session = null))
    },

    async forgotPassword(email) {
      return write((db) => {
        const account = db.accounts.find((a) => a.email === email.trim().toLowerCase() && a.hash)
        if (!account) return null
        return (account.reset = crypto.randomUUID())
      })
    },

    async resetPassword(token, password) {
      if (password.length < 8) throw new ApiError('Use at least 8 characters for your password.')
      const salt = crypto.randomUUID()
      const hash = await hashPassword(password, salt)
      write((db) => {
        const account = db.accounts.find((a) => a.reset && a.reset === token)
        if (!account) throw new ApiError('This reset link has expired. Ask for a new one.')
        Object.assign(account, { salt, hash, reset: undefined })
      })
    },

    async updateProfile(fields) {
      return write((db) => {
        const user = current(db)
        const { firstName, lastName, phone, address, bio } = fields
        Object.assign(user, { firstName, lastName, phone, address, bio })
        return publicUser(user)
      })
    },

    async products() {
      return load().products
    },

    async checkout({ items, usePoints }) {
      return write((db) => {
        const user = current(db)
        if (!items.length) throw new ApiError('Your bag is empty.')
        const lines: OrderLine[] = []
        const ticketsInOrder: Record<string, number> = {}
        for (const item of items) {
          if (!Number.isInteger(item.qty) || item.qty < 1) throw new ApiError('Check the quantities in your bag.')
          if (item.kind === 'product') {
            const product = db.products.find((p) => p.id === item.id)
            if (!product) throw new ApiError('One of the items is no longer sold.')
            if (product.stock < item.qty) throw new ApiError(`Only ${product.stock} left of ${product.name}.`)
            product.stock -= item.qty
            lines.push({
              label: item.option ? `${product.name} (${item.option})` : product.name,
              qty: item.qty,
              price: product.price,
            })
          } else {
            const match = openMatch(item.matchId)
            if (!isHome(match)) throw new ApiError('Tickets are only sold for home matches.')
            ticketsInOrder[match.id] = (ticketsInOrder[match.id] ?? 0) + item.qty
            if (ticketsInOrder[match.id] > pricing.maxTicketsPerMatch) {
              throw new ApiError(`You can buy up to ${pricing.maxTicketsPerMatch} tickets per match.`)
            }
            const seat = parseSeat(item.seat)
            if (!seat || item.qty !== 1) throw new ApiError('That seat does not exist.')
            const sold = ((db.seatsSold ??= {})[match.id] ??= [])
            if (sold.includes(item.seat) || sampleCrowd(match.id).has(item.seat)) {
              throw new ApiError(`${seatLabel(seat)} has just been taken. Pick another seat.`)
            }
            sold.push(item.seat)
            lines.push({
              label: `Ticket v ${clubs[opponent(match)].name}, ${seatLabel(seat).toLowerCase()}`,
              qty: 1,
              price: ticketPrice(match.competition, seat.tier),
            })
          }
        }
        const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0)
        const totals = priceOrder(subtotal, user.points, usePoints)
        user.points += totals.pointsEarned - totals.pointsUsed
        const order: Order = {
          id: db.nextId++, userId: user.id, createdAt: now().toISOString(), lines, ...totals,
        }
        db.orders.unshift(order)
        return order
      })
    },

    async orders() {
      const db = load()
      const user = current(db)
      return db.orders.filter((o) => o.userId === user.id)
    },

    async takenSeats(matchId) {
      return [...sampleCrowd(matchId), ...(load().seatsSold?.[matchId] ?? [])]
    },

    async predictions() {
      return write((db) => {
        const user = current(db)
        settleKnown(db)
        return db.predictions
          .filter((p) => p.userId === user.id)
          .map(({ matchId, guess, awarded }) => ({ matchId, guess, awarded }))
      })
    },

    async predict(matchId, guess) {
      openMatch(matchId)
      if (guess.some((g) => !Number.isInteger(g) || g < 0 || g > 20)) throw new ApiError('Enter a score from 0 to 20.')
      write((db) => {
        const user = current(db)
        if (db.predictions.some((p) => p.userId === user.id && p.matchId === matchId)) {
          throw new ApiError('You already predicted this match.')
        }
        db.predictions.push({ userId: user.id, matchId, guess, awarded: null })
      })
    },

    async rides(matchId) {
      const db = load()
      return db.rides
        .filter((r) => r.matchId === matchId)
        .map((r) => {
          const passengers = db.passengers.filter((p) => p.rideId === r.id)
          return {
            ...r,
            driver: nameOf(findUser(db, r.driverId)),
            taken: passengers.length,
            joined: passengers.some((p) => p.userId === db.session),
            passengers:
              r.driverId === db.session
                ? passengers.map((p) => ({ name: nameOf(findUser(db, p.userId)), phone: p.phone }))
                : [],
          }
        })
    },

    async offerRide(matchId, from, seats) {
      openMatch(matchId)
      if (!from.trim()) throw new ApiError('Say where you are leaving from.')
      if (!Number.isInteger(seats) || seats < 1 || seats > 8) throw new ApiError('Offer between 1 and 8 seats.')
      write((db) => {
        const user = current(db)
        if (db.rides.some((r) => r.driverId === user.id && r.matchId === matchId)) {
          throw new ApiError('You already offer a ride to this match.')
        }
        db.rides.push({ id: db.nextId++, matchId, driverId: user.id, from: from.trim(), seats })
      })
    },

    async joinRide(rideId, phone) {
      if (!phone.trim()) throw new ApiError('Leave a phone number so the driver can reach you.')
      write((db) => {
        const user = current(db)
        const ride = db.rides.find((r) => r.id === rideId)
        if (!ride) throw new ApiError('That ride is no longer offered.')
        openMatch(ride.matchId)
        const taken = db.passengers.filter((p) => p.rideId === rideId)
        if (ride.driverId === user.id) throw new ApiError('This is your own ride.')
        if (taken.some((p) => p.userId === user.id)) throw new ApiError('You already have a seat in this car.')
        if (taken.length >= ride.seats) throw new ApiError('This car is full.')
        db.passengers.push({ rideId, userId: user.id, phone: phone.trim() })
      })
    },

    async quizResult(year, week) {
      const db = load()
      const entry = db.quiz.find((q) => q.userId === db.session && q.year === year && q.week === week)
      return entry ? { correct: entry.correct, points: entry.points } : null
    },

    async submitQuiz(year, week, answers) {
      const open = isoWeek(now())
      if (open.year !== year || open.week !== week) throw new ApiError('This quiz has closed. Reload for the new one.')
      return write((db) => {
        const user = current(db)
        if (db.quiz.some((q) => q.userId === user.id && q.year === year && q.week === week)) {
          throw new ApiError('You already played this week.')
        }
        const { questions } = challenges[week - 1]
        const correct = questions.filter((q, i) => q.answer === answers[i]).length
        const points = correct * pricing.points.quizPerCorrect
        user.points += points
        db.quiz.push({ userId: user.id, year, week, correct, points })
        return { correct, points }
      })
    },

    async sendFeedback(message) {
      if (!message.trim()) throw new ApiError('Write a message first.')
      write((db) => {
        const user = current(db)
        db.feedback.unshift({
          id: db.nextId++, name: nameOf(user), message: message.trim(), createdAt: now().toISOString(),
        })
      })
    },

    admin: {
      async fans() {
        const db = load()
        requireAdmin(db)
        return db.accounts.filter((a) => a.role === 'fan').map(publicUser)
      },
      async updateFan(id, fields) {
        write((db) => {
          requireAdmin(db)
          const fan = findUser(db, id)
          if (!fan) throw new ApiError('That fan no longer exists.')
          Object.assign(fan, fields)
        })
      },
      async deleteFan(id) {
        write((db) => {
          requireAdmin(db)
          const rides = new Set(db.rides.filter((r) => r.driverId === id).map((r) => r.id))
          db.accounts = db.accounts.filter((a) => a.id !== id || a.role === 'admin')
          db.predictions = db.predictions.filter((p) => p.userId !== id)
          db.rides = db.rides.filter((r) => r.driverId !== id)
          db.passengers = db.passengers.filter((p) => p.userId !== id && !rides.has(p.rideId))
        })
      },
      async updateProduct(id, fields) {
        write((db) => {
          requireAdmin(db)
          const product = db.products.find((p) => p.id === id)
          if (product) Object.assign(product, fields)
        })
      },
      async orders() {
        const db = load()
        requireAdmin(db)
        return db.orders.map((o) => ({ ...o, fan: nameOf(findUser(db, o.userId)) }))
      },
      async feedback() {
        const db = load()
        requireAdmin(db)
        return db.feedback
      },
      async settle(matchId, score) {
        return write((db) => {
          requireAdmin(db)
          let winners = 0
          for (const p of db.predictions) {
            if (p.matchId !== matchId || p.awarded !== null) continue
            p.awarded = predictionReward(p.guess, score)
            const fan = findUser(db, p.userId)
            if (fan) fan.points += p.awarded
            if (p.awarded) winners++
          }
          return winners
        })
      },
    },
  }
}
