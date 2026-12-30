import { useSyncExternalStore } from 'react'
import { clubs, type Match, season } from './data'
import { mergeFeed } from './matches'

/**
 * Starts from the bundled season and asks openfootball once per visit for results
 * that came in after the last build. If the request fails the bundled data stays.
 */
const FEED = `https://raw.githubusercontent.com/openfootball/football.json/master/${season.season}/es.1.json`

let matches: Match[] = season.matches
const listeners = new Set<() => void>()

const codeOf = (name: string) =>
  Object.keys(clubs).find((code) => clubs[code].name === name || clubs[code].aliases.includes(name))

export const liveMatches = () => matches

export async function refreshSeason() {
  try {
    const res = await fetch(FEED, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return
    const feed = await res.json()
    matches = mergeFeed(season.matches, feed.matches, codeOf)
    listeners.forEach((notify) => notify())
  } catch {
    // Offline or blocked
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useMatches = () => useSyncExternalStore(subscribe, liveMatches)
