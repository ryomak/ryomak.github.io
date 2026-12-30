import * as THREE from 'three'
import type { MenuItemId } from './items'
import {
  COLORS,
  MODELS,
  createCloud,
  createDog,
  createKit,
  createTree,
} from './models'

const DOG_URL = '/models/home/schnauzer.bin'

/** 当たり判定だけに使う箱のレイヤー */
const HIT_AREA = 1

/** 犬の形。先に島を見せるため後から読み込み、ページを移っても使い回す */
let dogData: Promise<ArrayBuffer> | undefined
const loadDog = () => {
  dogData ??= fetch(DOG_URL)
    .then(r => {
      if (!r.ok) throw new Error(`schnauzer.bin: ${r.status}`)
      return r.arrayBuffer()
    })
    .catch(error => {
      dogData = undefined
      throw error
    })
  return dogData
}

type Layout = {
  /** 島の半分の幅と奥行き */
  half: [number, number]
  /** カメラの見下ろす角度(度) */
  elevation: number
  /** モデルの大きさ */
  scale: number
  items: Record<MenuItemId, [x: number, z: number, turn: number]>
  trees: [x: number, z: number, scale: number][]
  clouds: [x: number, y: number, z: number, scale: number][]
}

// 横長の画面では1つの弧に、縦長の画面では2列に並べる
const WIDE: Layout = {
  half: [12.6, 6.5],
  elevation: 31,
  scale: 1.28,
  items: {
    blog: [-8, 1, 0.2],
    slides: [-4.1, -2.9, 0.08],
    art: [0, 0.9, 0],
    logs: [3.9, -2.4, -0.1],
    github: [7.7, 0.9, -0.2],
  },
  trees: [
    [-9.4, -2.6, 1.3],
    [-7.5, -3.3, 1],
    [-0.9, -3.3, 1.1],
    [1.2, -3.5, 1.35],
    [6.7, -3.2, 1.25],
    [9.2, -2.4, 1],
    [-3.9, 3, 0.75],
    [3.8, 3, 0.75],
  ],
  clouds: [
    [-7.6, 3.9, -5.4, 1],
    [7.8, 4.2, -5.4, 0.85],
  ],
}
const TALL: Layout = {
  half: [6.3, 11.2],
  elevation: 48,
  scale: 1.1,
  items: {
    blog: [-2.4, -6.2, 0.12],
    slides: [2.3, -6.3, -0.1],
    art: [-2.3, 0.7, 0.1],
    logs: [2.4, 1, -0.1],
    github: [-0.2, 6.6, 0],
  },
  trees: [
    [0, -8.4, 0.8],
    [0.2, -2.6, 0.9],
    [-3.6, 3.9, 0.9],
    [3.6, 3.9, 1],
    [3.5, 7.8, 0.8],
  ],
  clouds: [
    [-3.6, 0.9, -12.5, 0.75],
    [3.9, 1.1, -12.5, 0.65],
  ],
}

function roundedRect(hw: number, hd: number, r: number) {
  const s = new THREE.Shape()
  s.moveTo(-hw + r, -hd)
  s.lineTo(hw - r, -hd)
  s.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false)
  s.lineTo(hw, hd - r)
  s.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false)
  s.lineTo(-hw + r, hd)
  s.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-hw, -hd + r)
  s.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

export type LabelPosition = { id: MenuItemId; x: number; y: number }

export function createMenuScene(
  canvas: HTMLCanvasElement,
  onLabels: (labels: LabelPosition[]) => void,
  /** 後から読み込んだものが加わり、描き直しが必要になったとき */
  onChange: () => void,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#ffffff', '#f6e6c4', 2.3))
  const sun = new THREE.DirectionalLight('#fff4dd', 1.7)
  sun.position.set(-9, 18, 11)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 5
  sun.shadow.normalBias = 0.04
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 15,
    bottom: -15,
    near: 1,
    far: 50,
  })
  scene.add(sun)

  const camera = new THREE.PerspectiveCamera(24, 1, 1, 200)
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  type Entry = {
    id: MenuItemId
    group: THREE.Group
    lift: number
    anchor: THREE.Vector3
  }
  let layout: Layout | undefined
  let kit = createKit()
  let world = new THREE.Group()
  let entries: Entry[] = []
  let clouds: { group: THREE.Group; x: number }[] = []
  let dog: ReturnType<typeof createDog> | undefined
  let dogShape: ArrayBuffer | undefined
  let disposed = false
  let track = new THREE.CatmullRomCurve3()
  let trackLength = 1
  let hovered: MenuItemId | undefined
  let time = 0
  let walked = 0
  let hop = 0
  let width = 1
  let height = 1
  const tilt = { x: 0, y: 0, targetX: 0, targetY: 0 }

  function build(next: Layout) {
    scene.remove(world)
    kit.dispose()
    kit = createKit()
    dog = undefined
    world = new THREE.Group()
    layout = next
    const [hw, hd] = next.half

    const slab = (inset: number, r: number, depth: number, color: string) => {
      const m = kit.mesh(
        new THREE.ExtrudeGeometry(roundedRect(hw - inset, hd - inset, r), {
          depth,
          bevelEnabled: true,
          bevelSize: 0.12,
          bevelThickness: 0.12,
          bevelSegments: 4,
          curveSegments: 24,
        }),
        color,
      )
      m.rotation.x = -Math.PI / 2
      return m
    }
    const base = slab(0.12, 3, 0.9, COLORS.sand)
    base.position.y = -1.16
    const path = slab(0.6, 2.6, 0.02, COLORS.path)
    path.position.y = -0.2
    const grass = slab(2.05, 1.5, 0.02, COLORS.grass)
    grass.position.y = -0.14
    world.add(base, path, grass)

    entries = (
      Object.entries(next.items) as [MenuItemId, [number, number, number]][]
    ).map(([id, [x, z, turn]]) => {
      const group = MODELS[id](kit)
      // 脚の間などの隙間を押しても選べるよう、全体を囲む見えない箱を重ねる
      const bounds = new THREE.Box3().setFromObject(group)
      const size = bounds.getSize(new THREE.Vector3())
      const hitArea = kit.mesh(
        new THREE.BoxGeometry(size.x, size.y, size.z),
        COLORS.white,
      )
      bounds.getCenter(hitArea.position)
      hitArea.visible = false
      hitArea.layers.set(HIT_AREA)
      group.add(hitArea)
      group.position.set(x, 0, z)
      group.rotation.y = turn
      group.scale.setScalar(next.scale)
      group.userData.menuId = id
      // ラベルはモデルの手前の足元に置く
      const front = new THREE.Box3().setFromObject(group).max.z
      world.add(group)
      return { id, group, lift: 0, anchor: new THREE.Vector3(x, 0, front) }
    })
    for (const [x, z, scale] of next.trees) {
      const tree = createTree(kit, scale)
      tree.position.set(x, 0, z)
      world.add(tree)
    }
    clouds = next.clouds.map(([x, y, z, scale]) => {
      const group = createCloud(kit)
      group.position.set(x, y, z)
      group.scale.setScalar(scale)
      world.add(group)
      return { group, x }
    })

    const points = roundedRect(hw - 1.38, hd - 1.38, 2).getSpacedPoints(80)
    points.pop()
    track = new THREE.CatmullRomCurve3(
      points.map(p => new THREE.Vector3(p.x, 0, -p.y)),
      true,
    )
    trackLength = track.getLength()
    // 開いたときに手前の道にいるようにする
    walked = trackLength * 0.08
    addDog()
    scene.add(world)
  }

  function addDog() {
    if (!dogShape || !layout) return
    dog = createDog(kit, dogShape)
    dog.root.scale.setScalar(layout.scale * 0.92)
    dog.root.userData.dog = true
    world.add(dog.root)
  }
  loadDog()
    .then(data => {
      if (disposed) return
      dogShape = data
      addDog()
      onChange()
    })
    .catch(error => console.warn('[menu] 犬を読み込めませんでした:', error))

  /** 島全体がちょうど収まる距離にカメラを置き、上下の余りは中央に寄せる */
  function fit() {
    if (!layout) return
    const [hw, hd] = layout.half
    const corners: THREE.Vector3[] = []
    for (const x of [-hw, hw])
      for (const z of [-hd, hd]) {
        const inset = 1.1
        corners.push(
          new THREE.Vector3(x - Math.sign(x) * inset, -1.1, z),
          new THREE.Vector3(x, -1.1, z - Math.sign(z) * inset),
        )
      }
    for (const { group } of entries) {
      const top = new THREE.Box3().setFromObject(group).max.y
      corners.push(
        new THREE.Vector3(group.position.x, top + 0.5, group.position.z),
      )
    }
    const angle = THREE.MathUtils.degToRad(layout.elevation)
    const v = new THREE.Vector3()
    const bounds = (distance: number) => {
      camera.position.set(
        0,
        Math.sin(angle) * distance,
        Math.cos(angle) * distance,
      )
      camera.lookAt(0, 0, 0)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      const b = { l: 9, r: -9, b: 9, t: -9 }
      for (const c of corners) {
        v.copy(c).project(camera)
        b.l = Math.min(b.l, v.x)
        b.r = Math.max(b.r, v.x)
        b.b = Math.min(b.b, v.y)
        b.t = Math.max(b.t, v.y)
      }
      return b
    }
    let near = 15
    let far = 150
    for (let i = 0; i < 24; i++) {
      const mid = (near + far) / 2
      const b = bounds(mid)
      if (b.r - b.l < 1.9 && b.t - b.b < 1.86) far = mid
      else near = mid
    }
    const b = bounds(far)
    camera.projectionMatrix.elements[9] += (b.t + b.b) / 2
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }

  function resize(w: number, h: number, ratio: number) {
    width = Math.max(1, w)
    height = Math.max(1, h)
    renderer.setPixelRatio(Math.min(ratio, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    const next = camera.aspect < 1.15 ? TALL : WIDE
    if (next !== layout) build(next)
    fit()
  }

  const v = new THREE.Vector3()
  /** dt は秒。0 のときは動かさず、いまの状態だけを描く */
  function render(dt: number) {
    const step = Math.min(dt, 0.05)
    const still = dt === 0
    time += step
    walked += step * 1.5
    hop = Math.max(0, hop - step * 1.8)

    const scale = layout?.scale ?? 1
    const ease = still ? 1 : 1 - Math.exp(-step * 12)
    for (const e of entries) {
      e.lift += ((e.id === hovered ? 1 : 0) - e.lift) * ease
      e.group.scale.setScalar(scale * (1 + e.lift * 0.1))
      e.group.position.y = e.lift * 0.22
    }
    for (const [i, c] of clouds.entries())
      c.group.position.x = c.x + Math.sin(time * 0.25 + i * 2) * 0.9

    if (dog) {
      const at = (walked / trackLength) % 1
      track.getPointAt(at, dog.root.position)
      track.getTangentAt(at, v)
      const heading = Math.atan2(-v.z, v.x)
      dog.root.rotation.y =
        heading + (1 - Math.cos(hop * Math.PI * 2)) * Math.PI
      dog.pose(
        (walked * 3.5) / scale,
        Math.sin(hop * Math.PI) * 1.1,
        // 顔を少し手前に向ける
        -Math.cos(heading) * 0.5,
      )
    }

    if (!still) {
      tilt.x += (tilt.targetX - tilt.x) * (1 - Math.exp(-step * 4))
      tilt.y += (tilt.targetY - tilt.y) * (1 - Math.exp(-step * 4))
    }
    world.rotation.set(tilt.y * 0.025, tilt.x * 0.05, 0)

    renderer.render(scene, camera)
    onLabels(
      entries.map(({ id, anchor }) => {
        v.copy(anchor).applyMatrix4(world.matrixWorld).project(camera)
        return {
          id,
          x: (v.x * 0.5 + 0.5) * width,
          y: (-v.y * 0.5 + 0.5) * height,
        }
      }),
    )
  }

  /** キャンバス上の位置にあるモデルを返す */
  function pick(x: number, y: number): MenuItemId | 'dog' | undefined {
    pointer.set((x / width) * 2 - 1, -(y / height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    // まず見えている形で調べ、何もなければ見えない箱で調べる
    for (const layer of [0, HIT_AREA]) {
      raycaster.layers.set(layer)
      const hit = raycaster.intersectObject(world, true)[0]
      for (
        let o: THREE.Object3D | null = hit?.object ?? null;
        o;
        o = o.parent
      ) {
        if (o.userData.menuId) return o.userData.menuId
        if (o.userData.dog) return 'dog'
      }
    }
    return undefined
  }

  return {
    resize,
    render,
    pick,
    setHovered(id: MenuItemId | undefined) {
      hovered = id
    },
    /** -1〜1 のポインター位置に合わせて島をわずかに傾ける */
    setTilt(x: number, y: number) {
      tilt.targetX = x
      tilt.targetY = y
    },
    hopDog() {
      if (hop === 0) hop = 1
    },
    dispose() {
      disposed = true
      kit.dispose()
      sun.shadow.map?.dispose()
      renderer.dispose()
    },
  }
}

export type MenuScene = ReturnType<typeof createMenuScene>
