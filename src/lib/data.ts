import clubsJson from '@data/clubs.json'
import honoursJson from '@data/honours.json'
import newsJson from '@data/news.json'
import pricingJson from '@data/pricing.json'
import seasonJson from '@data/season.json'
import squadJson from '@data/squad.json'

export const CLUB = 'RMA'

export type Competition = 'liga' | 'ucl' | 'copa'
export type Score = [number, number]

export interface Match {
  id: string
  competition: Competition
  round: string
  date: string
  time: string | null
  home: string
  away: string
  score: Score | null
}

export type Position = 'GK' | 'DF' | 'MF' | 'FW'

export interface Player {
  number: number
  name: string
  shirt: string
  position: Position
  nation: string
  born: string
  joined: number | null
  from: string
  goals?: number
  assists?: number
}

export interface NewsItem {
  date: string
  tag: string
  title: string
  body: string
  source: string
  url: string
  match?: string
}

export interface Club {
  name: string
  color: string
  aliases: string[]
}

export type Tier = 'front' | 'middle' | 'back'

export const clubs = clubsJson as Record<string, Club>
export const honours = honoursJson
export const news = newsJson as NewsItem[]
export const pricing = pricingJson
export const squad = squadJson as Player[]
export const season = seasonJson as unknown as {
  season: string
  asOf: string
  standings: { team: string; p: number; pts: number }[]
  matches: Match[]
}

export const competitionName: Record<Competition, string> = {
  liga: 'La Liga',
  ucl: 'Champions League',
  copa: 'Copa del Rey',
}

export const positionName: Record<Position, string> = {
  GK: 'Goalkeepers',
  DF: 'Defenders',
  MF: 'Midfielders',
  FW: 'Forwards',
}

export const tierName: Record<Tier, string> = { front: 'Front', middle: 'Middle', back: 'Back' }

export const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
