import type { ReactNode } from 'react'
import { Shirt } from './Shirt'

const ink = '#0d0722'
const violet = '#5b35c8'
const deep = '#3a1f8f'
const gold = '#ffc53d'
const amber = '#dc9d12'
const paper = '#ffffff'
const shade = '#dcd6ec'

const art: Record<string, ReactNode> = {
  boots: (
    <>
      <path d="M60 60c14 8 32 8 44 0l8 52c18 18 52 22 84 34 16 6 20 18 18 34H52c-8-34 0-82 8-120Z" fill={violet} />
      <path d="M52 180h162v12c-54 8-110 8-160 0Z" fill={ink} />
      <path d="M64 192h16l-3 16H67ZM98 195h16l-3 14h-10ZM150 195h16l-3 14h-10ZM186 192h16l-3 14h-10Z" fill={gold} />
      <path d="M104 74c12 6 14 30 24 44M118 108l22-14M130 120l22-14M146 130l20-14" stroke={paper} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M62 172c10-26 34-46 70-46-28 12-40 28-44 46Z" fill={gold} />
      <path d="M58 58c16 10 34 10 48 0v10c-16 10-34 10-49 0Z" fill={ink} />
    </>
  ),
  ball: (
    <>
      <circle cx="120" cy="125" r="84" fill={paper} />
      <path d="M120 41a84 84 0 0 1 0 168c40-24 58-54 58-84s-18-60-58-84Z" fill={shade} />
      <path d="m120 92 32 23-12 38h-40l-12-38Z" fill={violet} />
      <path d="M120 92V62M152 115l30-10M140 153l18 26M100 153l-18 26M88 115l-30-10" stroke={ink} strokeWidth="4" />
      <path d="m98 45 22 17 22-17c-14-5-30-5-44 0ZM201 103l-19 2 4 30 17-2c1-11 0-21-2-30ZM39 103l19 2-4 30-17-2c-1-11 0-21 2-30ZM174 189l-16-10-24 20 8 7c12-3 22-9 32-17ZM66 189l16-10 24 20-8 7c-12-3-22-9-32-17Z" fill={ink} />
    </>
  ),
  scarf: (
    <>
      <path d="M58 40h50l12 60 12-60h50l-22 96h-80Z" fill={violet} />
      <path d="M80 136h34v84H80ZM126 136h34v68h-34Z" fill={violet} />
      <path d="M72 100h96l-5 20H77ZM80 160h34v16H80ZM126 154h34v16h-34ZM80 196h34v14H80ZM126 186h34v10h-34Z" fill={gold} />
      <path d="M62 58h48l3 14H66ZM178 58h-48l-3 14h47Z" fill={paper} />
      <path d="M84 220v12M92 220v12M100 220v12M108 220v12M130 204v12M138 204v12M146 204v12M154 204v12" stroke={violet} strokeWidth="4" />
    </>
  ),
  gloves: (
    <>
      <g id="glove">
        <path d="M34 120V74c0-12 16-12 16 0v-14c0-12 17-12 17 0v10c0-12 17-12 17 0v16c2-10 16-8 16 3v30l10-14c8-8 18 0 13 9l-23 40H42c-6-10-8-20-8-34Z" fill={gold} />
        <path d="M44 128c12 8 36 8 48 0v18c-14 8-34 8-46 0Z" fill={amber} />
        <path d="M40 158h62v34H40Z" fill={violet} />
        <path d="M40 168h62v10H40Z" fill={paper} />
      </g>
      <use href="#glove" transform="matrix(-1 0 0 1 240 22)" />
    </>
  ),
  vest: (
    <>
      <path d="M84 30c0 30 14 46 36 46s36-16 36-46h20c0 36 6 54 22 68v116c-46 12-110 12-156 0V98c16-14 22-32 22-68Z" fill={violet} />
      <path d="M42 98c16-14 22-32 22-68h10c0 40-6 64-24 78v108l-8-2ZM198 98c-16-14-22-32-22-68h-10c0 40 6 64 24 78v108l8-2Z" fill={deep} />
      <path d="M84 30c0 30 14 46 36 46s36-16 36-46h-9c0 24-10 37-27 37S93 54 93 30Z" fill={gold} />
      <path d="M74 140h92v12H74Z" fill={paper} />
    </>
  ),
  bibs: (
    <>
      <path d="M92 26c4 24 12 34 34 34s30-10 34-34h22l12 40v130H60V66l10-40Z" fill={gold} transform="translate(14 -4)" />
      <path d="M66 46c4 24 12 34 34 34s30-10 34-34h22l10 40v130H34V86l10-40Z" fill={violet} />
      <path d="M34 196h132v20H34Z" fill={deep} />
      <text x="100" y="172" textAnchor="middle" fontFamily="var(--display)" fontWeight="900" fontSize="86" fill={paper}>10</text>
    </>
  ),
  mannequin: (
    <>
      <circle cx="120" cy="44" r="22" fill={gold} />
      <path d="M84 78c10-10 62-10 72 0l14 62-16 6-6-26v98H92v-98l-6 26-16-6Z" fill={gold} />
      <path d="M118 150h4v68h-4ZM100 88h40v6h-40ZM98 104h44v6H98ZM98 120h44v6H98Z" fill={amber} />
      <path d="M100 218h12v18h-12ZM128 218h12v18h-12Z" fill={ink} />
      <ellipse cx="120" cy="238" rx="54" ry="5" fill={ink} opacity=".3" />
    </>
  ),
}

export function ProductArt({ id, name, number }: { id: string; name?: string; number?: string }) {
  if (id === 'shirt') return <Shirt name={name} number={number} />
  return <svg className="shirt" viewBox="0 0 240 250" aria-hidden="true">{art[id]}</svg>
}
