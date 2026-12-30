import { liveMatches } from '@/lib/liveSeason'
import { createDemoApi } from './demo'
import { createHttpApi } from './http'
import type { Api } from './types'

const url = import.meta.env.VITE_API_URL as string | undefined

export const isDemo = !url
export const api: Api = url ? createHttpApi(url) : createDemoApi({ storage: localStorage, matches: liveMatches })
export * from './types'
