import type { Score } from '@/lib/data'

export interface User {
  id: number
  firstName: string
  lastName: string
  email: string
  phone: string
  address: string
  bio: string
  points: number
  role: 'fan' | 'admin'
}

export type ProfileFields = Pick<User, 'firstName' | 'lastName' | 'phone' | 'address' | 'bio'>

export interface Product {
  id: string
  name: string
  price: number
  wasPrice: number | null
  stock: number
  blurb: string
}

export type CartItem =
  | { kind: 'product'; id: string; qty: number; option?: string }
  | { kind: 'ticket'; matchId: string; seat: string; qty: 1 }

export interface OrderLine {
  label: string
  qty: number
  price: number
}

export interface Order {
  id: number
  userId: number
  createdAt: string
  lines: OrderLine[]
  subtotal: number
  discount: number
  total: number
  pointsUsed: number
  pointsEarned: number
}

export interface Prediction {
  matchId: string
  guess: Score
  /** null until the match is settled */
  awarded: number | null
}

export interface Ride {
  id: number
  matchId: string
  driverId: number
  driver: string
  from: string
  seats: number
  taken: number
  joined: boolean
  /** Only filled in for the driver. */
  passengers: { name: string; phone: string }[]
}

export interface QuizResult {
  correct: number
  points: number
}

export interface Feedback {
  id: number
  name: string
  message: string
  createdAt: string
}

export interface CheckoutRequest {
  items: CartItem[]
  usePoints: boolean
  address: string
}

export class ApiError extends Error {}

/** Everything the UI needs from a backend. demo.ts runs in the browser, http.ts talks to /server. */
export interface Api {
  me(): Promise<User | null>
  login(email: string, password: string): Promise<User>
  register(input: { firstName: string; lastName: string; email: string; password: string }): Promise<User>
  logout(): Promise<void>
  /** Resolves to a reset token only in the demo, where no email can be sent. */
  forgotPassword(email: string): Promise<string | null>
  resetPassword(token: string, password: string): Promise<void>
  updateProfile(fields: ProfileFields): Promise<User>

  products(): Promise<Product[]>
  checkout(request: CheckoutRequest): Promise<Order>
  orders(): Promise<Order[]>

  /** Ids of the seats that can no longer be bought for a match. */
  takenSeats(matchId: string): Promise<string[]>

  predictions(): Promise<Prediction[]>
  predict(matchId: string, guess: Score): Promise<void>

  rides(matchId: string): Promise<Ride[]>
  offerRide(matchId: string, from: string, seats: number): Promise<void>
  joinRide(rideId: number, phone: string): Promise<void>

  quizResult(year: number, week: number): Promise<QuizResult | null>
  submitQuiz(year: number, week: number, answers: number[]): Promise<QuizResult>
  sendFeedback(message: string): Promise<void>

  admin: {
    fans(): Promise<User[]>
    updateFan(id: number, fields: Partial<Pick<User, 'firstName' | 'lastName' | 'points'>>): Promise<void>
    deleteFan(id: number): Promise<void>
    updateProduct(id: string, fields: Partial<Pick<Product, 'price' | 'stock'>>): Promise<void>
    orders(): Promise<(Order & { fan: string })[]>
    feedback(): Promise<Feedback[]>
    /** Pays out predictions for a finished match and returns how many fans won. */
    settle(matchId: string, score: Score): Promise<number>
  }
}
