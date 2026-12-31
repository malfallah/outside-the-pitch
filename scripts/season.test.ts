import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JavaScript module shared with the update script
import { championsLeagueMatches, clubFinder, finalScore, leagueMatches, topOfTable, withGoals } from './season.mjs'

const us = { id: 86, name: 'Real Madrid CF', shortName: 'Real Madrid', tla: 'RMA' }
const bayern = { id: 5, name: 'FC Bayern München', shortName: 'Bayern', tla: 'BAY' }
const clubs = () => ({ RMA: { name: 'Real Madrid', color: '#fff', aliases: ['Real Madrid CF'] } }) as Record<string, { name: string }>
const none = { fullTime: { home: null, away: null } }
const goals = (home: number, away: number) => ({ home, away })

describe('season update', () => {
  it('leaves penalties out of the score', () => {
    const score = { duration: 'PENALTY_SHOOTOUT', regularTime: goals(1, 1), extraTime: goals(1, 0), penalties: goals(4, 2), fullTime: goals(6, 3) }
    expect(finalScore({ status: 'FINISHED', score })).toEqual([2, 1])
  })

  it('has no score until the match is over', () => {
    expect(finalScore({ status: 'IN_PLAY', score: { duration: 'REGULAR', fullTime: goals(1, 0) } })).toBeNull()
  })

  it('shows kick-off in Madrid time, and only once it is confirmed', () => {
    const match = { matchday: 1, homeTeam: us, awayTeam: bayern, score: none }
    const [late, open] = leagueMatches([
      { ...match, status: 'TIMED', utcDate: '2027-05-01T22:30:00Z' },
      { ...match, status: 'SCHEDULED', utcDate: '2027-05-09T00:00:00Z' },
    ], clubFinder(clubs()))
    expect(late).toMatchObject({ date: '2027-05-02', time: '00:30' })
    expect(open).toMatchObject({ date: '2027-05-09', time: null })
  })

  it('names knockout rounds and skips ties without an opponent', () => {
    const tie = { stage: 'LAST_16', matchday: null, status: 'TIMED', homeTeam: us, awayTeam: bayern, score: none }
    const list = championsLeagueMatches([
      { ...tie, utcDate: '2027-03-17T20:00:00Z', homeTeam: bayern, awayTeam: us },
      { ...tie, utcDate: '2027-03-10T20:00:00Z' },
      { ...tie, stage: 'FINAL', utcDate: '2027-06-05T19:00:00Z', awayTeam: { id: null, name: null } },
    ], clubFinder(clubs()))
    expect(list.map((m: { id: string; round: string }) => [m.id, m.round])).toEqual([
      ['ucl-r16-1', 'Round of 16, leg 1'],
      ['ucl-r16-2', 'Round of 16, leg 2'],
    ])
  })

  it('adds clubs it has not met without reusing a code', () => {
    const list = { ...clubs(), BAY: { name: 'Someone else', color: '#000', aliases: [] } }
    expect(clubFinder(list)(bayern)).toBe('BAY2')
    expect(list).toHaveProperty('BAY2.name', 'Bayern')
  })

  it('always keeps us in the short table', () => {
    const table = Array.from({ length: 9 }, (_, i) => ({ team: i === 8 ? us : { ...bayern, name: `Club ${i}`, tla: `C${i}` }, playedGames: 1, points: 9 - i }))
    const rows = topOfTable(table, clubFinder(clubs()))
    expect(rows).toHaveLength(6)
    expect(rows.at(-1).team).toBe('RMA')
  })

  it('matches scorers by name whatever the accents', () => {
    const squad = [{ name: 'Arda Güler', goals: 1, assists: 2 }, { name: 'Thibaut Courtois' }]
    const scorers = [{ player: { name: 'Arda Guler' }, team: us, goals: 5, assists: null }]
    expect(withGoals(squad, scorers)).toEqual([{ name: 'Arda Güler', goals: 5, assists: 2 }, { name: 'Thibaut Courtois' }])
  })
})
