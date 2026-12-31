import { useEffect, useRef, useState } from 'react'
import type { Stadium } from './stadium'

interface Props {
  /** Called before every frame. Move the camera here. */
  onFrame: (stadium: Stadium, seconds: number) => void
  onReady?: (stadium: Stadium) => void
  onFail?: () => void
  label: string
  /** Build every seat, for picking tickets */
  tickets?: boolean
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Mounts the 3D stadium. Three.js loads on demand and only renders while on screen. */
export function StadiumCanvas({ onFrame, onReady, onFail, label, tickets = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const callbacks = useRef({ onFrame, onReady, onFail })
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    callbacks.current = { onFrame, onReady, onFail }
  })

  useEffect(() => {
    const canvas = ref.current!
    let stadium: Stadium | null = null
    let frame = 0
    let visible = false
    let cancelled = false
    const still = reducedMotion()

    const tick = (ms: number) => {
      const seconds = still ? 4 : ms / 1000
      callbacks.current.onFrame(stadium!, seconds)
      stadium!.render(seconds)
      frame = visible ? requestAnimationFrame(tick) : 0
    }
    const start = () => {
      if (stadium && visible && !frame) frame = requestAnimationFrame(tick)
    }
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
    })
    const size = new ResizeObserver(() => stadium?.resize())

    import('./stadium')
      .then(({ createStadium }) => {
        if (cancelled) return
        stadium = createStadium(canvas, { tickets })
        stadium.resize()
        callbacks.current.onReady?.(stadium)
        visibility.observe(canvas)
        size.observe(canvas)
        setState('ready')
      })
      .catch(() => {
        // No WebGL: the CSS background stays
        if (cancelled) return
        setState('failed')
        callbacks.current.onFail?.()
      })

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      visibility.disconnect()
      size.disconnect()
      stadium?.dispose()
    }
  }, [tickets])

  return <canvas ref={ref} className="stadium-canvas" data-state={state} role="img" aria-label={label} />
}
