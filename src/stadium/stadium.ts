import * as THREE from 'three'
import type { Tier } from '@/lib/data'
import { bowl, evenAngles, PITCH, tiers } from './geometry'
import { createSeating, type Seating } from './seating'

export interface Stadium {
  camera: THREE.PerspectiveCamera
  look(position: THREE.Vector3Like, target: THREE.Vector3Like): void
  /** Real seats, one by one. Only when created with `tickets`. */
  seating: Seating | null
  openRoof(open: boolean): void
  resize(): void
  render(seconds: number): void
  dispose(): void
}

const NIGHT = 0x0d0722

function pitchTexture(): THREE.CanvasTexture {
  const scale = 16
  const margin = 3
  const w = PITCH.length + margin * 2
  const h = PITCH.width + margin * 2
  const canvas = document.createElement('canvas')
  canvas.width = w * scale
  canvas.height = h * scale
  const g = canvas.getContext('2d')!
  g.scale(scale, scale)
  g.fillStyle = '#23793a'
  g.fillRect(0, 0, w, h)
  g.translate(margin, margin)
  const stripe = PITCH.length / 18
  for (let i = -1; i < 19; i++) {
    g.fillStyle = i % 2 ? '#2f8f47' : '#287f3f'
    g.fillRect(i * stripe, -margin, stripe, h)
  }
  // Fine noise so the grass holds up when the camera is on it
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,190,.05)' : 'rgba(0,20,0,.09)'
    g.fillRect(Math.random() * w - margin, Math.random() * h - margin, 0.12, 0.35)
  }
  g.strokeStyle = g.fillStyle = 'rgba(255,255,255,.92)'
  g.lineWidth = 0.14
  const { length: L, width: W } = PITCH
  const mid = W / 2
  const arc = (x: number, y: number, r: number, from: number, to: number) => {
    g.beginPath()
    g.arc(x, y, r, from, to)
    g.stroke()
  }
  g.strokeRect(0, 0, L, W)
  g.beginPath()
  g.moveTo(L / 2, 0)
  g.lineTo(L / 2, W)
  g.stroke()
  arc(L / 2, mid, 9.15, 0, Math.PI * 2)
  for (const side of [0, 1]) {
    const x = side ? L : 0
    const dir = side ? -1 : 1
    g.strokeRect(x, mid - 20.16, dir * 16.5, 40.32)
    g.strokeRect(x, mid - 9.16, dir * 5.5, 18.32)
    g.beginPath()
    g.arc(x + dir * 11, mid, 0.18, 0, Math.PI * 2)
    g.fill()
    const a = Math.acos(5.5 / 9.15)
    const facing = side ? Math.PI : 0
    arc(x + dir * 11, mid, 9.15, facing - a, facing + a)
  }
  arc(0, 0, 1, 0, Math.PI / 2)
  arc(L, 0, 1, Math.PI / 2, Math.PI)
  arc(L, W, 1, Math.PI, Math.PI * 1.5)
  arc(0, W, 1, Math.PI * 1.5, Math.PI * 2)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Steps the seats stand on, all the way around. */
function terrace(tier: Tier, segments = 220) {
  const { rows, start, base, run, rise } = tiers[tier]
  const profile: [number, number][] = [[start - 0.6, base]]
  for (let row = 0; row < rows; row++) {
    const y = base + row * rise
    profile.push([start + row * run - 0.05, y], [start + (row + 1) * run - 0.05, y])
  }
  const position: number[] = []
  const index: number[] = []
  for (let i = 0; i <= segments; i++) {
    for (const [offset, y] of profile) {
      const [x, z] = bowl((i / segments) * Math.PI * 2, offset)
      position.push(x, y, z)
    }
  }
  const n = profile.length
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < n - 1; k++) {
      const a = i * n + k
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  return geometry
}

/** Closed strip that follows the bowl between two (offset, height) edges. */
function ring(inner: [number, number], outer: [number, number], segments = 220) {
  const position: number[] = []
  const index: number[] = []
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2
    for (const [offset, y] of [inner, outer]) {
      const [x, z] = bowl(a, offset)
      position.push(x, y, z)
    }
    if (i < segments) {
      const k = i * 2
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** The outside: stacked steel louvres with light travelling around them. */
function facade() {
  const levels = 34
  const segments = 260
  const position: number[] = []
  const around: number[] = []
  const level: number[] = []
  const index: number[] = []
  for (let k = 0; k < levels; k++) {
    const v = k / (levels - 1)
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2
      const wave = Math.sin(a * 3 + v * 2.4) * 2.6 + Math.sin(a * 5 - v * 3.5) * 1.3
      const [x, z] = bowl(a, 57 + Math.sin(v * Math.PI) * 5 + wave * (0.3 + v))
      const y = 1 + v * 45 + Math.sin(a * 2) * v * 2.5
      position.push(x, y, z, x, y + 0.62, z)
      around.push(a, a)
      level.push(v, v)
      if (i < segments) {
        const n = (k * (segments + 1) + i) * 2
        index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('around', new THREE.Float32BufferAttribute(around, 1))
  geometry.setAttribute('level', new THREE.Float32BufferAttribute(level, 1))
  geometry.setIndex(index)
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float around;
      attribute float level;
      varying float vAround;
      varying float vLevel;
      void main() {
        vAround = around;
        vLevel = level;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      varying float vAround;
      varying float vLevel;
      void main() {
        float sweep = sin(vAround * 3.0 + vLevel * 5.0 - time * 0.55) * 0.5 + 0.5;
        float ripple = sin(vAround * 11.0 - vLevel * 9.0 + time * 0.8) * 0.5 + 0.5;
        float glow = pow(sweep, 1.8) * (0.72 + 0.28 * ripple);
        vec3 steel = mix(vec3(0.055, 0.035, 0.12), vec3(0.15, 0.11, 0.27), vLevel);
        vec3 violet = vec3(0.36, 0.17, 0.92);
        vec3 white = vec3(0.93, 0.88, 1.0);
        vec3 light = mix(violet, white, smoothstep(0.55, 1.0, glow));
        gl_FragColor = vec4(steel + light * glow * 0.95, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  return new THREE.Mesh(geometry, material)
}

function roofRibs() {
  const line: number[] = []
  for (const angle of evenAngles(40, 6)) {
    const [x1, z1] = bowl(angle, 24)
    const [x2, z2] = bowl(angle, 59)
    line.push(x1, 41.25, z1, x2, 46.75, z2)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(line, 3))
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x5b41b0 }))
}

/** Light from the louvres spilling onto the square around the ground. */
function groundGlow() {
  const geometry = ring([55, 0.05], [125, 0.05])
  const count = geometry.getAttribute('position').count
  const colors = Array.from({ length: count }, (_, i) => (i % 2 ? [0, 0, 0] : [0.05, 0.025, 0.14])).flat()
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }),
  )
}

/** Soft round lights that can twinkle. Used for floodlights, phones and the city. */
function lights(points: { at: [number, number, number]; size: number; color: THREE.Color; twinkle: number }[]) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p) => p.at), 3))
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(points.flatMap((p) => p.color.toArray()), 3))
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(points.map((p) => p.size), 1))
  geometry.setAttribute('twinkle', new THREE.Float32BufferAttribute(points.map((p) => p.twinkle), 1))
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, height: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 tint;
      attribute float size;
      attribute float twinkle;
      uniform float time;
      uniform float height;
      varying vec3 vTint;
      varying float vPower;
      void main() {
        vTint = tint;
        float blink = pow(max(0.0, sin(time * (0.6 + fract(twinkle * 7.3)) + twinkle * 40.0)), 24.0);
        vPower = twinkle > 0.0 ? blink : 1.0;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(size * height / -view.z, 1.0, height * 0.35);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint;
      varying float vPower;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(0.35, 0.0, d);
        float halo = pow(max(0.0, 1.0 - d), 3.0) * 0.55;
        gl_FragColor = vec4(vTint, (core + halo) * vPower);
        #include <colorspace_fragment>
      }`,
  })
  const object = new THREE.Points(geometry, material)
  object.frustumCulled = false
  return object
}

function goal(side: 1 | -1) {
  const group = new THREE.Group()
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const bar = (length: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z') => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, length, 10), white)
    if (axis === 'z') mesh.rotation.x = Math.PI / 2
    if (axis === 'x') mesh.rotation.z = Math.PI / 2
    mesh.position.set(x, y, z)
    group.add(mesh)
  }
  bar(2.44, 0, 1.22, -3.66, 'y')
  bar(2.44, 0, 1.22, 3.66, 'y')
  bar(7.44, 0, 2.44, 0, 'z')
  const net: number[] = []
  const line = (...p: number[]) => net.push(...p)
  for (let z = -3.66; z <= 3.67; z += 0.244) {
    line(0, 2.44, z, 1.1, 2.3, z, 1.1, 2.3, z, 2.1, 0, z)
  }
  for (let y = 0; y <= 2.3; y += 0.23) {
    const x = 2.1 - (y / 2.3) * 1
    line(x, y, -3.66, x, y, 3.66)
    for (const z of [-3.66, 3.66]) line(0, y, z, x, y, z)
  }
  for (const x of [0.25, 0.5, 0.75, 1]) {
    for (const z of [-3.66, 3.66]) line(x, 0, z, x, 2.3, z)
  }
  const netGeometry = new THREE.BufferGeometry()
  netGeometry.setAttribute('position', new THREE.Float32BufferAttribute(net, 3))
  group.add(
    new THREE.LineSegments(
      netGeometry,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 }),
    ),
  )
  group.position.x = (side * PITCH.length) / 2
  group.rotation.y = side === 1 ? 0 : Math.PI
  return group
}

const crowdPalette = [
  ...Array(9).fill('#f4f1fb'),
  ...Array(4).fill('#b9a6f0'),
  ...Array(4).fill('#6b46d6'),
  ...Array(3).fill('#3a2a63'),
  '#f5b82e',
  '#d98d6a',
  '#8a5a44',
].map((c) => new THREE.Color(c))

function crowd(spacing: number) {
  const seats: { x: number; y: number; z: number; angle: number; color: THREE.Color }[] = []
  for (const [tier, shape] of Object.entries(tiers) as [Tier, (typeof tiers)[Tier]][]) {
    for (let row = 0; row < shape.rows; row++) {
      const offset = shape.start + row * shape.run + 0.35
      const angles = evenAngles(offset, spacing)
      angles.forEach((angle, i) => {
        // Stairways
        if (i % Math.round(26 / spacing) < 1.4 / spacing) return
        if (Math.random() < 0.05) return
        const [x, z] = bowl(angle, offset)
        // Both ends hold up striped cards on the lower tier
        const end = tier === 'front' && Math.abs(x) > PITCH.length / 2 + 6 && Math.abs(z) < 30
        const color = end
          ? crowdPalette[Math.floor((z + 100) / 5) % 2 ? 0 : 14]
          : crowdPalette[Math.floor(Math.random() * crowdPalette.length)]
        seats.push({ x, y: shape.base + row * shape.rise + 0.5, z, angle: Math.atan2(-x, -z), color })
      })
    }
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.62, 1, 0.45),
    new THREE.MeshLambertMaterial(),
    seats.length,
  )
  const dummy = new THREE.Object3D()
  seats.forEach((s, i) => {
    dummy.position.set(s.x, s.y + Math.random() * 0.2, s.z)
    dummy.rotation.y = s.angle
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, s.color)
  })
  mesh.frustumCulled = false
  return mesh
}

export function createStadium(canvas: HTMLCanvasElement, { tickets = false } = {}): Stadium {
  const compact = window.matchMedia('(max-width: 700px)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? 1.5 : 1.75))

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(NIGHT)
  scene.fog = new THREE.Fog(NIGHT, 260, 900)
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1600)

  scene.add(new THREE.HemisphereLight(0xffffff, 0x4b3a7a, 2.1))
  const key = new THREE.DirectionalLight(0xffffff, 1.6)
  key.position.set(40, 90, 30)
  scene.add(key)

  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length + 6, PITCH.width + 6),
    new THREE.MeshBasicMaterial({ map: pitchTexture() }),
  )
  pitch.rotation.x = -Math.PI / 2
  scene.add(pitch, goal(1), goal(-1))

  const ground = new THREE.Mesh(new THREE.CircleGeometry(1500, 48), new THREE.MeshBasicMaterial({ color: 0x120a2b }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.15
  scene.add(ground)

  const ball = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.16, 3),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
  )
  ball.position.set(PITCH.length / 2 - 11, 0.16, 0)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.2, 20),
    new THREE.MeshBasicMaterial({ color: 0x0b2a14, transparent: true, opacity: 0.55 }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(ball.position.x + 0.06, 0.015, 0.05)
  // Dark panels sit on the twelve corners of an icosahedron
  const g = (1 + Math.sqrt(5)) / 2
  for (const a of [-1, 1]) {
    for (const b of [-g, g]) {
      for (const [x, y, z] of [[0, a, b], [a, b, 0], [b, 0, a]]) {
        const panel = new THREE.Mesh(
          new THREE.CircleGeometry(0.052, 5),
          new THREE.MeshBasicMaterial({ color: 0x1c1236 }),
        )
        panel.position.set(x, y, z).setLength(0.1595)
        panel.lookAt(x * 9, y * 9, z * 9)
        ball.add(panel)
      }
    }
  }
  ball.rotation.set(0.4, 0.3, 0.2)
  scene.add(ball, shadow)

  // Concrete under the seats, tier fronts, outer wall and roof
  const concrete = new THREE.MeshLambertMaterial({ color: 0x2b1f4d, side: THREE.DoubleSide })
  const band = new THREE.MeshBasicMaterial({ color: 0x7c4dff, side: THREE.DoubleSide })
  const boards = new THREE.MeshBasicMaterial({ color: 0x4b2a9b, side: THREE.DoubleSide })
  const steps = new THREE.MeshLambertMaterial({ color: 0x3a2b63, side: THREE.DoubleSide, flatShading: true })
  for (const [tier, t] of Object.entries(tiers) as [Tier, (typeof tiers)[Tier]][]) {
    const depth = t.rows * t.run
    scene.add(
      tickets
        ? new THREE.Mesh(terrace(tier), steps)
        : new THREE.Mesh(ring([t.start - 0.6, t.base - 0.2], [t.start + depth, t.base + t.rows * t.rise]), concrete),
    )
    scene.add(new THREE.Mesh(ring([t.start - 0.6, t.base - 1.6], [t.start - 0.6, t.base + 0.5]), concrete))
    if (t.base > 5) scene.add(new THREE.Mesh(ring([t.start - 0.65, t.base - 1.3], [t.start - 0.65, t.base - 0.5]), band))
  }
  scene.add(new THREE.Mesh(ring([6.2, 0], [6.2, 0.95]), boards))
  scene.add(new THREE.Mesh(ring([-2, -0.04], [9, -0.04]), concrete))
  scene.add(new THREE.Mesh(ring([52, 0], [52, 43]), new THREE.MeshBasicMaterial({ color: 0x0a0519, side: THREE.DoubleSide })))
  // The roof can open, so seats are visible from above
  const roof = new THREE.Group()
  scene.add(roof)
  roof.add(new THREE.Mesh(ring([24, 41], [59, 46.5]), new THREE.MeshLambertMaterial({ color: 0x1d1440, side: THREE.DoubleSide })))
  roof.add(new THREE.Mesh(ring([23.6, 40], [23.6, 41.4]), new THREE.MeshBasicMaterial({ color: 0xf4efff, side: THREE.DoubleSide })))

  roof.add(roofRibs())
  scene.add(groundGlow())
  const skin = facade()
  scene.add(skin)

  const seating = tickets ? createSeating(scene, camera) : null
  if (!seating) scene.add(crowd(compact ? 1.5 : 1.05))

  const white = new THREE.Color('#fff8ea')
  const flood = lights(
    evenAngles(24, 9).map((a) => {
      const [x, z] = bowl(a, 23.4)
      return { at: [x, 40, z] as [number, number, number], size: 9, color: white, twinkle: 0 }
    }),
  )
  const phones = lights(
    Array.from({ length: 420 }, () => {
      const t = Object.values(tiers)[Math.floor(Math.random() * 3)]
      const row = Math.random() * t.rows
      const [x, z] = bowl(Math.random() * Math.PI * 2, t.start + row * t.run)
      return { at: [x, t.base + row * t.rise + 1.3, z] as [number, number, number], size: 1.6, color: white, twinkle: Math.random() + 0.01 }
    }),
  )
  const cityColors = ['#ffd08a', '#ffb45c', '#fff1d6', '#a98bff'].map((c) => new THREE.Color(c))
  const city = lights(
    Array.from({ length: compact ? 900 : 2200 }, () => {
      const a = Math.random() * Math.PI * 2
      const r = 220 + Math.random() ** 0.7 * 800
      return {
        at: [Math.cos(a) * r, 1 + Math.random() ** 3 * 34, Math.sin(a) * r] as [number, number, number],
        size: 5 + Math.random() * 6,
        color: cityColors[Math.floor(Math.random() * cityColors.length)],
        twinkle: 0,
      }
    }),
  )
  const points = [flood, phones, city]
  roof.add(flood)
  scene.add(phones, city)

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // Keep the horizontal view wide enough on tall phone screens
    camera.fov = camera.aspect < 1 ? 62 : 45
    camera.updateProjectionMatrix()
    for (const p of points) p.material.uniforms.height.value = renderer.domElement.height
  }

  return {
    camera,
    resize,
    seating,
    openRoof(open) {
      if (roof.visible === !open) return
      roof.visible = !open
      // From far away a closer near plane makes the pitch lines flicker
      camera.near = open ? 2 : 0.1
      camera.updateProjectionMatrix()
    },
    look(position, target) {
      camera.position.copy(position)
      camera.lookAt(target.x, target.y, target.z)
    },
    render(seconds) {
      skin.material.uniforms.time.value = seconds
      for (const p of points) p.material.uniforms.time.value = seconds
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose()
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments || o instanceof THREE.Sprite)) return
        o.geometry.dispose()
        for (const m of [o.material].flat()) {
          if ('map' in m) (m.map as THREE.Texture | null)?.dispose()
          m.dispose()
        }
      })
      renderer.dispose()
    },
  }
}
