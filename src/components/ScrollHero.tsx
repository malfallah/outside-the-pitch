import { type ReactNode, useEffect, useRef } from 'react'
import type { Stadium } from '@/stadium/stadium'
import { reducedMotion, StadiumCanvas } from '@/stadium/StadiumCanvas'

type Vec = [number, number, number]

/** Camera flight: across the square, over the roof, down to the penalty spot. */
const path: { at: number; position: Vec; target: Vec }[] = [
  { at: 0, position: [-130, 14, 185], target: [18, 27, 0] },
  { at: 0.26, position: [-126, 74, 166], target: [0, 20, 0] },
  { at: 0.48, position: [-52, 104, 74], target: [0, 0, -4] },
  { at: 0.72, position: [4, 26, 30], target: [36, 2, 0] },
  { at: 0.88, position: [30, 2.8, 3.4], target: [52.5, 2, -1.6] },
  { at: 1, position: [34.2, 1.4, 0.6], target: [52.5, -0.4, -2.6] },
]

/** Catmull-Rom through the keyframes, so the flight has no visible corners. */
function sample(progress: number, key: 'position' | 'target'): Vec {
  let i = 0
  while (i < path.length - 2 && progress > path[i + 1].at) i++
  const t = Math.min(1, Math.max(0, (progress - path[i].at) / (path[i + 1].at - path[i].at)))
  const p = [path[Math.max(0, i - 1)], path[i], path[i + 1], path[Math.min(path.length - 1, i + 2)]].map((k) => k[key])
  return [0, 1, 2].map(
    (d) =>
      0.5 *
      (2 * p[1][d] +
        (p[2][d] - p[0][d]) * t +
        (2 * p[0][d] - 5 * p[1][d] + 4 * p[2][d] - p[3][d]) * t * t +
        (3 * p[1][d] - p[0][d] - 3 * p[2][d] + p[3][d]) * t ** 3),
  ) as Vec
}

const toObject = ([x, y, z]: Vec) => ({ x, y, z })

/** Each beat is visible between `from` and `to` on the 0–1 scroll scale. */
export interface Beat {
  from: number
  to: number
  className?: string
  content: ReactNode
}

export function ScrollHero({ beats }: { beats: Beat[] }) {
  const section = useRef<HTMLElement>(null)
  const goal = useRef(0)
  const eased = useRef(0)

  useEffect(() => {
    if (reducedMotion()) return
    const el = section.current!
    const nodes = [...el.querySelectorAll<HTMLElement>('.beat')]
    const update = () => {
      const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / (el.offsetHeight - window.innerHeight)))
      goal.current = p
      nodes.forEach((node, i) => {
        const { from, to } = beats[i]
        const fade = 0.05
        const show = Math.min(from === 0 ? 1 : (p - from) / fade, to === 1 ? 1 : (to - p) / fade)
        const opacity = Math.min(1, Math.max(0, show))
        node.style.opacity = String(opacity)
        node.style.transform = `translateY(${(1 - opacity) * (p < (from + to) / 2 ? 28 : -28)}px)`
        node.inert = opacity < 0.5
      })
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [beats])

  const fly = (stadium: Stadium, seconds: number) => {
    eased.current += (goal.current - eased.current) * 0.09
    const p = eased.current
    const position = sample(p, 'position')
    // A slow drift keeps the opening shot alive
    const drift = Math.max(0, 1 - p * 5)
    position[0] += Math.sin(seconds * 0.12) * 12 * drift
    position[1] += Math.sin(seconds * 0.17) * 2 * drift
    stadium.look(toObject(position), toObject(sample(p, 'target')))
  }

  return (
    <section ref={section} className="hero" aria-label="Welcome">
      <div className="hero-stage">
        <StadiumCanvas onFrame={fly} label="A floodlit stadium at night, seen from outside and then from the penalty spot" />
        <div className="hero-shade" />
        {beats.map((beat, i) => (
          <div key={i} className={`beat ${beat.className ?? ''}`}>
            <div className="wrap">{beat.content}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
