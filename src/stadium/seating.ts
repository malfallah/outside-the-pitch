import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { allBlocks, seatsInBlock, seeded, tierOf } from '@/lib/seating'
import type { Tier } from '@/lib/data'
import { bowl, blockAngle, seatSpot, type Spot, spotAt, tiers } from './geometry'

/** What the seats look like right now. The ticket page owns this and hands it over before each frame. */
export interface SeatScene {
  mode: 'map' | 'block' | 'seat'
  block: number | null
  /** Only this tier stays lit on the map */
  tier: Tier | null
  hoverBlock: number | null
  hoverSeat: string | null
  mine: readonly string[]
}

export interface Seating {
  setTaken(taken: ReadonlySet<string>): void
  update(scene: SeatScene, seconds: number): void
  /** Block under a point in normalised device coordinates */
  blockAt(x: number, y: number): number | null
  /** Seat closest to a point on the canvas, within `reach` pixels */
  seatAt(x: number, y: number, width: number, height: number, reach: number): string | null
}

const FREE = new THREE.Color('#2fe3a4')
const MINE = new THREE.Color('#ffc53d')
const HOVER = new THREE.Color('#fff3c9')
const CHAIR = new THREE.Color('#4a3192')

const shirts = ['#f4f1fb', '#f4f1fb', '#f4f1fb', '#e4dcfa', '#8f74e6', '#6b46d6', '#4a3192', '#2b2147', '#c9c3d6'].map((c) => new THREE.Color(c))
const skins = ['#f1c7a5', '#e0a87f', '#c68a5e', '#8f5b3a', '#5f3b26'].map((c) => new THREE.Color(c))
const hairs = ['#1c1420', '#1c1420', '#3b2417', '#6b4423', '#b98a4a', '#8d8896', '#5b35c8', '#f4f1fb'].map((c) => new THREE.Color(c))
const trousers = ['#1d1a2b', '#26304d', '#3a3550', '#5a5468'].map((c) => new THREE.Color(c))
const scarves = ['#ffc53d', '#5b35c8', '#f4f1fb'].map((c) => new THREE.Color(c))

const placed = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) =>
  g.rotateX(rx).rotateZ(rz).translate(x, y, z)

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
const capsule = (r: number, length: number) => new THREE.CapsuleGeometry(r, length, 3, 8)

/** A folding stadium seat that looks along +z. */
const chairShape = () =>
  mergeGeometries([
    placed(box(0.58, 0.09, 0.5), 0, 0.46, 0.02),
    placed(box(0.58, 0.56, 0.08), 0, 0.78, -0.25, -0.16),
    placed(box(0.1, 0.44, 0.3), 0, 0.22, -0.08),
    placed(box(0.06, 0.06, 0.42), 0.33, 0.68, -0.02),
    placed(box(0.06, 0.06, 0.42), -0.33, 0.68, -0.02),
  ])

/** A fan in parts, so each part can have its own colour and the arms can go up. */
const fanShapes = () => ({
  body: mergeGeometries([placed(capsule(0.19, 0.34), 0, 0.86, -0.06), placed(capsule(0.1, 0.3), 0, 1.07, -0.06, 0, Math.PI / 2)]),
  legs: mergeGeometries([-0.12, 0.12].flatMap((x) => [
    placed(capsule(0.095, 0.36), x, 0.58, 0.16, Math.PI / 2),
    placed(capsule(0.075, 0.36), x, 0.3, 0.4),
  ])),
  // Shoulders are at the origin, hands rest on the knees
  arms: mergeGeometries([-0.25, 0.25].map((x) => placed(capsule(0.06, 0.42), x, -0.17, 0.2, -0.95))),
  head: mergeGeometries([placed(new THREE.SphereGeometry(0.135, 12, 9), 0, 1.34, -0.03), placed(capsule(0.06, 0.08), 0, 1.2, -0.05)]),
  hair: placed(new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 1.36, -0.05, -0.35),
  scarf: placed(new THREE.TorusGeometry(0.125, 0.05, 6, 12), 0, 1.16, -0.03, Math.PI / 2 - 0.2),
})
type Part = keyof ReturnType<typeof fanShapes>

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 0 at rest, 1 when the wave is right on top of an angle. A lap takes about fifteen seconds. */
const wave = (angle: number, seconds: number) => still() ? 0 : Math.max(0, Math.cos(angle - seconds * 0.42)) ** 60

/** The same wave for the far crowd, done on the graphics card. */
function waving(material: THREE.MeshLambertMaterial) {
  const time = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time
    shader.vertexShader = `uniform float time;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float turn = atan(instanceMatrix[3].z, instanceMatrix[3].x) - time * 0.42;
      transformed.y += pow(max(0.0, cos(turn)), 60.0) * 0.8;`,
    )
  }
  return time
}

/** Flat patch that covers a whole block just above the heads. */
function blockPatch(block: number) {
  const { start, run, rows, base, rise } = tiers[tierOf(block)]
  const position: number[] = []
  const index: number[] = []
  const segments = 8
  for (let i = 0; i <= segments; i++) {
    for (const [offset, y] of [[start - 0.4, base + 1.2], [start + rows * run, base + rows * rise + 1.2]]) {
      const [x, z] = bowl(blockAngle(block, offset, i / segments), offset)
      position.push(x, y, z)
    }
    if (i < segments) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  return geometry
}

function numberSprite(block: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const g = canvas.getContext('2d')!
  g.font = "800 58px 'Sofia Sans Extra Condensed Variable', sans-serif"
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 12
  g.lineJoin = 'round'
  g.strokeStyle = '#0d0722'
  g.strokeText(String(block), 64, 34)
  g.fillStyle = '#fff'
  g.fillText(String(block), 64, 34)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }))
  const tier = tierOf(block)
  const spot = spotAt(tier, block, tiers[tier].rows * 0.55, 0.5)
  sprite.position.set(spot.x, spot.y + 2, spot.z)
  sprite.renderOrder = 5
  return sprite
}

/** Column of light over a chosen seat, bright at the bottom. */
function beam() {
  const geometry = new THREE.CylinderGeometry(0.42, 0.3, 5, 20, 1, true).translate(0, 2.5, 0)
  const colors = Array.from({ length: geometry.getAttribute('position').count }, (_, i) =>
    geometry.getAttribute('position').getY(i) > 1 ? [0, 0, 0] : [0.75, 0.5, 0.1],
  ).flat()
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }),
  )
}

export function createSeating(scene: THREE.Scene, camera: THREE.PerspectiveCamera): Seating {
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0)
  const ray = new THREE.Raycaster()
  const point = new THREE.Vector3()

  // Every seat in the ground as one small box: tall for a fan, low for a free seat
  const far = new THREE.Group()
  scene.add(far)
  const ids = allBlocks.flatMap(seatsInBlock)
  const spots = ids.map(seatSpot)
  const range = new Map<number, [from: number, to: number]>()
  let at = 0
  for (const block of allBlocks) range.set(block, [at, (at += seatsInBlock(block).length)])
  const farMaterial = new THREE.MeshLambertMaterial()
  const farTime = still() ? { value: 0 } : waving(farMaterial)
  const freeMaterial = new THREE.MeshBasicMaterial({ color: FREE })
  let people: THREE.InstancedMesh | null = null
  let empty: THREE.InstancedMesh | null = null
  let taken: ReadonlySet<string> = new Set()

  const place = (i: number) => {
    const s = spots[i]
    const isTaken = taken.has(ids[i])
    dummy.rotation.set(0, s.facing, 0)
    dummy.scale.setScalar(1)
    dummy.position.set(s.x, s.y + 0.5, s.z)
    if (isTaken) dummy.scale.set(1, 1.15, 1)
    else {
      dummy.position.y = s.y + 0.3
      dummy.scale.set(1.05, 0.55, 1.1)
    }
    dummy.updateMatrix()
    people!.setMatrixAt(i, isTaken ? dummy.matrix : hidden)
    empty!.setMatrixAt(i, isTaken ? hidden : dummy.matrix)
  }

  const patches = new Map(
    allBlocks.map((block) => {
      const material = new THREE.MeshBasicMaterial({
        color: MINE, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(blockPatch(block), material)
      mesh.userData.block = block
      return [block, mesh]
    }),
  )
  const labels = new Map(allBlocks.map((block) => [block, numberSprite(block)]))
  const map = new THREE.Group()
  map.add(...patches.values(), ...labels.values())
  scene.add(map)

  // The block in close-up
  const detail = new THREE.Group()
  scene.add(detail)
  const chairGeometry = chairShape()
  const fanGeometry = fanShapes()
  const parts = Object.keys(fanGeometry) as Part[]
  const chairMaterial = new THREE.MeshLambertMaterial()
  const glow = new THREE.MeshLambertMaterial({ emissive: '#0c3a2c' })
  const cloth = new THREE.MeshLambertMaterial()
  let chairs: THREE.InstancedMesh | null = null
  let freeChairs: THREE.InstancedMesh | null = null
  let fans: Record<Part, THREE.InstancedMesh> | null = null
  let fanSpots: (Spot & { angle: number; mood: number })[] = []
  let detailIds: string[] = []
  let freeIds: string[] = []
  let shown: number | null = null
  const lift = new Map<string, number>()

  const beams = Array.from({ length: 6 }, beam)
  beams.forEach((b) => (b.visible = false))
  scene.add(...beams)

  const clearDetail = () => {
    for (const child of [...detail.children]) {
      detail.remove(child)
      ;(child as THREE.InstancedMesh).dispose()
    }
    chairs = freeChairs = fans = null
  }

  const buildDetail = (block: number) => {
    clearDetail()
    detailIds = seatsInBlock(block)
    freeIds = detailIds.filter((id) => !taken.has(id))
    const seated = detailIds.filter((id) => taken.has(id))
    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count)
      mesh.frustumCulled = false
      detail.add(mesh)
      return mesh
    }
    chairs = instanced(chairGeometry, chairMaterial, seated.length)
    freeChairs = instanced(chairGeometry, glow, freeIds.length)
    fans = Object.fromEntries(parts.map((p) => [p, instanced(fanGeometry[p], cloth, seated.length)])) as typeof fans
    const pick = (list: THREE.Color[], random: () => number) => list[Math.floor(random() * list.length)]
    fanSpots = seated.map((id, i) => {
      const s = seatSpot(id)
      const random = seeded(id)
      dummy.position.set(s.x, s.y, s.z)
      dummy.rotation.set(0, s.facing, 0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      chairs!.setMatrixAt(i, dummy.matrix)
      chairs!.setColorAt(i, CHAIR)
      const shirt = pick(shirts, random)
      fans!.body.setColorAt(i, shirt)
      fans!.arms.setColorAt(i, random() < 0.5 ? shirt : pick(skins, random))
      fans!.legs.setColorAt(i, pick(trousers, random))
      fans!.head.setColorAt(i, pick(skins, random))
      fans!.hair.setColorAt(i, pick(hairs, random))
      fans!.scarf.setColorAt(i, pick(scarves, random))
      return { ...s, angle: Math.atan2(s.z, s.x), mood: random() }
    })
  }

  const moveFans = (seconds: number) => {
    fanSpots.forEach((s, i) => {
      const up = wave(s.angle, seconds)
      const sway = Math.sin(seconds * (1.1 + s.mood) + s.mood * 40)
      dummy.position.set(s.x, s.y + up * 0.34, s.z)
      dummy.rotation.set(0, s.facing + sway * 0.12, sway * 0.03)
      dummy.scale.setScalar(0.94 + s.mood * 0.12)
      dummy.updateMatrix()
      for (const part of parts) {
        // Two in three fans wear a scarf
        if (part === 'scarf' && s.mood > 0.66) fans!.scarf.setMatrixAt(i, hidden)
        else if (part !== 'arms') fans![part].setMatrixAt(i, dummy.matrix)
      }
      dummy.translateY(1.08 * dummy.scale.y)
      dummy.rotateX(-up * 2.1 - (s.mood > 0.93 ? 1.9 + sway * 0.15 : 0))
      dummy.updateMatrix()
      fans!.arms.setMatrixAt(i, dummy.matrix)
    })
    for (const part of parts) fans![part].instanceMatrix.needsUpdate = true
  }

  const paintChairs = ({ hoverSeat, mine }: SeatScene, seconds: number) => {
    freeIds.forEach((id, i) => {
      const isMine = mine.includes(id)
      const goal = id === hoverSeat ? 1 : isMine ? 0.6 : 0
      const now = lift.get(id) ?? 0
      const next = Math.abs(goal - now) < 0.01 ? goal : now + (goal - now) * 0.25
      if (next) lift.set(id, next)
      else lift.delete(id)
      const s = seatSpotOf(id)
      dummy.position.set(s.x, s.y + next * 0.12, s.z)
      dummy.rotation.set(0, s.facing, 0)
      dummy.scale.setScalar(1 + next * 0.22)
      dummy.updateMatrix()
      freeChairs!.setMatrixAt(i, dummy.matrix)
      const pulse = 0.86 + Math.sin(seconds * 2 + i * 0.35) * 0.1
      freeChairs!.setColorAt(i, isMine ? MINE : id === hoverSeat ? HOVER : color.copy(FREE).multiplyScalar(pulse))
    })
    freeChairs!.instanceMatrix.needsUpdate = true
    freeChairs!.instanceColor!.needsUpdate = true
  }
  const spotCache = new Map<string, Spot>()
  const seatSpotOf = (id: string) => {
    let s = spotCache.get(id)
    if (!s) spotCache.set(id, (s = seatSpot(id)))
    return s
  }

  return {
    setTaken(next) {
      taken = next
      for (const mesh of [people, empty]) {
        if (mesh) far.remove(mesh)
        mesh?.dispose()
      }
      const shape = box(0.62, 1, 0.45)
      people = new THREE.InstancedMesh(shape, farMaterial, ids.length)
      empty = new THREE.InstancedMesh(shape, freeMaterial, ids.length)
      people.frustumCulled = empty.frustumCulled = false
      const random = seeded('crowd')
      ids.forEach((_, i) => {
        place(i)
        people!.setColorAt(i, shirts[Math.floor(random() * shirts.length)])
      })
      far.add(people, empty)
      if (shown !== null) clearDetail()
      shown = null
    },

    update(state, seconds) {
      if (!people || !empty) return
      farTime.value = seconds
      const onMap = state.mode === 'map'
      // On the map the crowd steps back so free seats stand out,
      // and in a block the neighbours go dark
      farMaterial.color.lerp(color.setScalar(onMap ? 0.42 : state.mode === 'block' ? 0.2 : 1), 0.08)
      freeMaterial.color.lerp(onMap ? FREE : CHAIR, 0.08)
      map.visible = onMap
      if (onMap) {
        const size = camera.aspect < 1.1 ? 17 : 11
        for (const block of allBlocks) {
          const dim = state.tier !== null && tierOf(block) !== state.tier
          const hover = block === state.hoverBlock
          const patch = patches.get(block)!.material
          patch.color.set(dim ? '#0d0722' : '#ffc53d')
          patch.opacity += ((hover ? 0.5 : dim ? 0.78 : 0) - patch.opacity) * 0.2
          const label = labels.get(block)!
          label.material.opacity = dim && !hover ? 0.25 : 1
          const wide = size * (hover ? 1.35 : 1)
          label.scale.set(wide, wide / 2, 1)
        }
      }
      if (shown !== state.block) {
        for (const block of [shown, state.block]) {
          if (block === null) continue
          const [from, to] = range.get(block)!
          for (let i = from; i < to; i++) {
            if (block === state.block) {
              people.setMatrixAt(i, hidden)
              empty.setMatrixAt(i, hidden)
            } else place(i)
          }
        }
        people.instanceMatrix.needsUpdate = empty.instanceMatrix.needsUpdate = true
        if (state.block === null) clearDetail()
        else buildDetail(state.block)
        shown = state.block
      }
      if (shown !== null) {
        moveFans(seconds)
        paintChairs(state, seconds)
      }
      beams.forEach((b, i) => {
        const id = state.mine[i]
        b.visible = id !== undefined && state.mode !== 'seat'
        if (!b.visible) return
        const s = seatSpotOf(id)
        b.position.set(s.x, s.y + 0.5, s.z)
        const size = onMap ? 5 : 1
        b.scale.set(size, size * (1 + Math.sin(seconds * 2.4 + i) * 0.08), size)
      })
    },

    blockAt(x, y) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera)
      const [hit] = ray.intersectObjects([...patches.values()], false)
      return hit ? (hit.object.userData.block as number) : null
    },

    seatAt(x, y, width, height, reach) {
      let best: string | null = null
      let bestDistance = reach
      for (const id of detailIds) {
        const s = seatSpotOf(id)
        point.set(s.x, s.y + 0.65, s.z).project(camera)
        if (point.z > 1) continue
        const d = Math.hypot(((point.x + 1) / 2) * width - x, ((1 - point.y) / 2) * height - y)
        if (d < bestDistance) {
          bestDistance = d
          best = id
        }
      }
      return best
    },
  }
}
