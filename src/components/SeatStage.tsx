import { type PointerEvent, useEffect, useRef, useState } from 'react'
import type { Tier } from '@/lib/data'
import { parseSeat, tierOf } from '@/lib/seating'
import { blockView, seatSpot } from '@/stadium/geometry'
import type { SeatScene } from '@/stadium/seating'
import type { Stadium } from '@/stadium/stadium'
import { reducedMotion, StadiumCanvas } from '@/stadium/StadiumCanvas'

interface Props {
  taken: ReadonlySet<string>
  mine: readonly string[]
  tier: Tier | null
  block: number | null
  /** Seat the visitor is looking out from */
  seat: string | null
  /** Latest seat the visitor picked, to centre on when its block opens */
  picked: string | null
  onBlock: (block: number) => void
  onSeat: (id: string) => void
  onFail: () => void
  describeBlock: (block: number) => string
  describeSeat: (id: string) => string
  label: string
}

type Vec = { x: number; y: number; z: number }
const RAKE = 0.62
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v))

/** The 3D side of the ticket page: moves the camera and turns taps into blocks and seats. */
export function SeatStage(props: Props) {
  const { taken, mine, tier, block, seat, picked, onFail, label } = props
  const mode: SeatScene['mode'] = seat ? 'seat' : block ? 'block' : 'map'
  const stadium = useRef<Stadium | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const tip = useRef<HTMLParagraphElement>(null)
  const [hint, setHint] = useState<string | null>(null)
  const hover = useRef<{ block: number | null; seat: string | null }>({ block: null, seat: null })
  const camera = useRef<{ position: Vec; target: Vec } | null>(null)
  const clock = useRef(0)
  /** What the visitor has dragged or pinched, per mode */
  const hand = useRef({ orbit: 0, along: 0, up: 0, zoom: 1, yaw: 0, pitch: 0 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ moved: 0, pinch: 0 })
  const metresPerPixel = useRef(0.05)

  useEffect(() => {
    stadium.current?.seating?.setTaken(taken)
  }, [taken])

  const pickedNow = useRef(picked)
  useEffect(() => {
    pickedNow.current = picked
  }, [picked])

  useEffect(() => {
    Object.assign(hand.current, { along: 0, up: 0, zoom: 1, yaw: 0, pitch: 0 })
    hover.current = { block: null, seat: null }
    const start = seat ?? pickedNow.current
    if (!block || !start || parseSeat(start)?.block !== block) return
    const { centre, inward } = blockView(block)
    const spot = seatSpot(start)
    hand.current.along = (centre.x - spot.x) * inward.z + (spot.z - centre.z) * inward.x
  }, [block, seat])

  /** Where the camera wants to be. */
  const goal = (s: Stadium, seconds: number): { position: Vec; target: Vec } => {
    const h = hand.current
    const { aspect, fov } = s.camera
    const tan = Math.tan((fov * Math.PI) / 360)
    if (seat) {
      const spot = seatSpot(seat)
      const eye = { x: spot.x, y: spot.y + 1.45, z: spot.z }
      const idle = h.yaw || h.pitch ? 0 : Math.sin(seconds * 0.3) * 0.1
      const yaw = Math.atan2(-eye.x, -eye.z) + h.yaw + idle
      const pitch = Math.atan2(-eye.y, Math.hypot(eye.x, eye.z)) * 0.8 + h.pitch
      return {
        position: eye,
        target: {
          x: eye.x + Math.sin(yaw) * Math.cos(pitch) * 50,
          y: eye.y + Math.sin(pitch) * 50,
          z: eye.z + Math.cos(yaw) * Math.cos(pitch) * 50,
        },
      }
    }
    if (block) {
      const { centre, inward, width, depth } = blockView(block)
      // Phones show part of a block and let you drag along it
      const across = Math.min(width, aspect < 1.1 ? 11 : 30) / 2 + 1.2
      const distance = Math.max(across / (tan * aspect), aspect < 1.1 ? 0 : (depth / 2 + 1.5) / tan) * h.zoom
      metresPerPixel.current = (2 * distance * tan) / (stage.current?.clientHeight || 1)
      // Dragging stops at the edge of the block
      h.along = clamp(h.along, Math.max(0, width / 2 + 1 - distance * tan * aspect))
      h.up = clamp(h.up, Math.max(0, depth / 2 + 1 - distance * tan))
      const target = {
        x: centre.x - inward.z * h.along - inward.x * h.up * Math.cos(RAKE),
        y: centre.y + h.up * Math.sin(RAKE),
        z: centre.z + inward.x * h.along - inward.z * h.up * Math.cos(RAKE),
      }
      const tilt = tierOf(block) === 'back' ? 0.62 : 0.8
      const drift = Math.sin(seconds * 0.25) * 0.05
      return {
        position: {
          x: target.x + (inward.x * Math.cos(tilt) - inward.z * drift) * distance,
          y: target.y + Math.sin(tilt) * distance,
          z: target.z + (inward.z * Math.cos(tilt) + inward.x * drift) * distance,
        },
        target,
      }
    }
    const distance = Math.max(138 / (tan * aspect), 108 / tan)
    const angle = h.orbit + Math.sin(seconds * 0.12) * 0.06
    const tilt = 1.16
    return {
      position: {
        x: Math.sin(angle) * Math.cos(tilt) * distance,
        y: Math.sin(tilt) * distance,
        z: Math.cos(angle) * Math.cos(tilt) * distance,
      },
      target: { x: 0, y: 8, z: 0 },
    }
  }

  const onFrame = (s: Stadium, seconds: number) => {
    const step = Math.min(0.05, Math.max(0, seconds - clock.current))
    clock.current = seconds
    const wanted = goal(s, seconds)
    // The first shot comes in over the outer wall
    const now = (camera.current ??= { position: { x: 170, y: 70, z: 230 }, target: { x: 0, y: 30, z: 0 } })
    const ease = reducedMotion() ? 1 : 1 - Math.exp(-step * (mode === 'map' ? 2.4 : 3.2))
    for (const part of ['position', 'target'] as const) {
      for (const axis of ['x', 'y', 'z'] as const) now[part][axis] += (wanted[part][axis] - now[part][axis]) * ease
    }
    s.openRoof(mode !== 'seat')
    s.look(now.position, now.target)
    s.seating?.update(
      { mode, block, tier, mine, hoverBlock: hover.current.block, hoverSeat: hover.current.seat },
      seconds,
    )
  }

  const find = (e: PointerEvent, reach: number) => {
    const rect = stage.current!.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const seating = stadium.current?.seating
    if (mode === 'block') return { block: null, seat: seating?.seatAt(x, y, rect.width, rect.height, reach) ?? null }
    if (mode === 'map') {
      return { block: seating?.blockAt((x / rect.width) * 2 - 1, 1 - (y / rect.height) * 2) ?? null, seat: null }
    }
    return { block: null, seat: null }
  }

  const point = (e: PointerEvent) => {
    const found = find(e, 30)
    hover.current = found
    setHint(found.block ? props.describeBlock(found.block) : found.seat ? props.describeSeat(found.seat) : null)
    if (tip.current) {
      const rect = stage.current!.getBoundingClientRect()
      const x = Math.min(rect.width - 110, Math.max(110, e.clientX - rect.left))
      tip.current.style.transform = `translate(${x}px, ${Math.max(70, e.clientY - rect.top)}px)`
    }
  }
  const leave = () => {
    hover.current = { block: null, seat: null }
    setHint(null)
  }

  const zoomBy = (factor: number) => {
    hand.current.zoom = Math.min(1.5, Math.max(0.35, hand.current.zoom * factor))
  }

  const down = (e: PointerEvent) => {
    if (e.button) return
    // Clear anything left over from a gesture the browser took away
    if (e.isPrimary) pointers.current.clear()
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) gesture.current = { moved: 0, pinch: 0 }
  }

  const move = (e: PointerEvent) => {
    const last = pointers.current.get(e.pointerId)
    if (!last) {
      if (e.pointerType === 'mouse') point(e)
      return
    }
    const dx = e.clientX - last.x
    const dy = e.clientY - last.y
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    const wasTap = g.moved <= 7
    g.moved += Math.hypot(dx, dy)
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const gap = Math.hypot(a.x - b.x, a.y - b.y)
      if (g.pinch) zoomBy(g.pinch / gap)
      g.pinch = gap
      g.moved = 99
      return
    }
    if (g.moved <= 7) return
    if (wasTap) {
      stage.current!.setPointerCapture(e.pointerId)
      leave()
    }
    const h = hand.current
    if (mode === 'map') h.orbit -= dx * 0.006
    else if (mode === 'block') {
      h.along += dx * metresPerPixel.current
      h.up += dy * metresPerPixel.current
    } else {
      h.yaw += dx * 0.004
      h.pitch = Math.max(-0.5, Math.min(0.6, h.pitch + dy * 0.003))
    }
  }

  const up = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return
    gesture.current.pinch = 0
    if (gesture.current.moved > 7) return
    const found = find(e, e.pointerType === 'mouse' ? 30 : 40)
    if (found.block) {
      leave()
      props.onBlock(found.block)
    } else if (found.seat) {
      props.onSeat(found.seat)
      if (taken.has(found.seat)) {
        point(e)
        if (e.pointerType !== 'mouse') setTimeout(leave, 1600)
      }
    }
  }

  // React listens to wheel events passively, so the zoom needs its own listener
  useEffect(() => {
    const el = stage.current!
    if (mode !== 'block') return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoomBy(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.002))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [mode])

  return (
    <div
      ref={stage}
      className="seat-stage"
      data-mode={mode}
      data-over={hint !== null}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      onPointerLeave={leave}
    >
      <StadiumCanvas
        tickets
        onFrame={onFrame}
        onReady={(s) => {
          stadium.current = s
          s.seating?.setTaken(taken)
        }}
        onFail={onFail}
        label={label}
      />
      <p ref={tip} className="seat-tip" hidden={hint === null} aria-hidden="true"><span>{hint}</span></p>
    </div>
  )
}
