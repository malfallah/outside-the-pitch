import { type Api, ApiError } from './types'

/** Client for the PHP API in /server. */
export function createHttpApi(baseUrl: string): Api {
  let csrf = ''

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new ApiError('The server cannot be reached. Check your connection and try again.')
    }
    csrf = res.headers.get('X-CSRF-Token') ?? csrf
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new ApiError(data?.error ?? 'Something went wrong on our side. Try again.')
    return data as T
  }
  const get = <T>(path: string) => call<T>('GET', path)
  const post = <T>(path: string, body: unknown = {}) => call<T>('POST', path, body)

  return {
    me: () => get('/me'),
    login: (email, password) => post('/login', { email, password }),
    register: (input) => post('/register', input),
    logout: () => post('/logout'),
    forgotPassword: (email) => post('/password/forgot', { email }),
    resetPassword: (token, password) => post('/password/reset', { token, password }),
    updateProfile: (fields) => call('PATCH', '/me', fields),

    products: () => get('/products'),
    checkout: (request) => post('/orders', request),
    orders: () => get('/orders'),

    takenSeats: (matchId) => get(`/matches/${matchId}/seats`),

    predictions: () => get('/predictions'),
    predict: (matchId, guess) => post('/predictions', { matchId, guess }),

    rides: (matchId) => get(`/matches/${matchId}/rides`),
    offerRide: (matchId, from, seats) => post(`/matches/${matchId}/rides`, { from, seats }),
    joinRide: (rideId, phone) => post(`/rides/${rideId}/passengers`, { phone }),

    quizResult: (year, week) => get(`/quiz/${year}/${week}`),
    submitQuiz: (year, week, answers) => post(`/quiz/${year}/${week}`, { answers }),
    sendFeedback: (message) => post('/feedback', { message }),

    admin: {
      fans: () => get('/admin/fans'),
      updateFan: (id, fields) => call('PATCH', `/admin/fans/${id}`, fields),
      deleteFan: (id) => call('DELETE', `/admin/fans/${id}`),
      updateProduct: (id, fields) => call('PATCH', `/admin/products/${id}`, fields),
      orders: () => get('/admin/orders'),
      feedback: () => get('/admin/feedback'),
      settle: (matchId, score) => post(`/admin/matches/${matchId}/settle`, { score }),
    },
  }
}
