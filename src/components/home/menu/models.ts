// 3Dメニューのモデル。外部のモデルや画像は使わず、すべて基本の立体から組み立てる。
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { MenuItemId } from './items'

/** 3Dで使う色はここにまとめる */
export const COLORS = {
  ink: '#3b3a36',
  white: '#fffdf6',
  sand: '#f3e3bd',
  path: '#fff6dc',
  grass: '#a9e2cf',
  green: '#007a63',
  leaf: '#3fb596',
  yellow: '#ffd45c',
  blue: '#8cc4ea',
  blueDark: '#4c8fc0',
  pink: '#f5a3a8',
  orange: '#ffb473',
  orangeDark: '#ee9350',
  purple: '#b9a4e4',
  purpleDark: '#8d74c6',
  wood: '#d39a62',
  fur: '#6d6a64',
  furDark: '#514f4a',
}

export type Kit = ReturnType<typeof createKit>

/** 同じ色の材質を使い回し、まとめて破棄できるようにする */
export function createKit() {
  const materials = new Map<string, THREE.MeshLambertMaterial>()
  const geometries: THREE.BufferGeometry[] = []
  const material = (color: string) => {
    let m = materials.get(color)
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color })
      materials.set(color, m)
    }
    return m
  }
  const mesh = (
    geometry: THREE.BufferGeometry,
    color: string,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    geometries.push(geometry)
    const m = new THREE.Mesh(geometry, material(color))
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }
  return {
    mesh,
    /** 角の丸い箱。x, y, z は中心 */
    box(
      w: number,
      h: number,
      d: number,
      color: string,
      x = 0,
      y = 0,
      z = 0,
      r = 0.08,
    ) {
      const radius = Math.min(r, w / 2.01, h / 2.01, d / 2.01)
      return mesh(new RoundedBoxGeometry(w, h, d, 3, radius), color, x, y, z)
    },
    ball(r: number, color: string, x = 0, y = 0, z = 0) {
      return mesh(new THREE.SphereGeometry(r, 24, 18), color, x, y, z)
    },
    rod(
      top: number,
      bottom: number,
      h: number,
      color: string,
      x = 0,
      y = 0,
      z = 0,
    ) {
      return mesh(
        new THREE.CylinderGeometry(top, bottom, h, 24),
        color,
        x,
        y,
        z,
      )
    },
    dispose() {
      for (const g of geometries) g.dispose()
      for (const m of materials.values()) m.dispose()
    },
  }
}

const C = COLORS

function pencil({ rod }: Kit, body: string) {
  const g = new THREE.Group()
  g.add(
    rod(0.17, 0.17, 2, body, 0, 1.45),
    rod(0.17, 0.04, 0.4, C.sand, 0, 0.25),
    rod(0.06, 0.01, 0.14, C.ink, 0, 0.07),
    rod(0.18, 0.18, 0.16, C.white, 0, 2.5),
    rod(0.17, 0.17, 0.22, C.pink, 0, 2.68),
  )
  return g
}

function blog(kit: Kit) {
  const { box } = kit
  const g = new THREE.Group()
  // 開いて立てた本。左右のページを背でつなぐ
  for (const side of [-1, 1]) {
    const half = new THREE.Group()
    half.add(
      box(1.7, 2.5, 0.16, C.green, side * 0.85, 1.35, 0),
      box(1.52, 2.26, 0.2, C.white, side * 0.8, 1.35, 0.14, 0.05),
    )
    if (side < 0) {
      half.add(box(1.05, 0.72, 0.05, C.yellow, -0.82, 1.94, 0.25, 0.02))
      for (const [i, w] of [1.05, 1.05, 0.7].entries())
        half.add(
          box(
            w,
            0.1,
            0.05,
            C.fur,
            -0.82 - (1.05 - w) / 2,
            1.32 - i * 0.28,
            0.25,
            0.02,
          ),
        )
    } else {
      for (const [i, w] of [1.05, 1.05, 0.85, 1.05, 0.55].entries())
        half.add(
          box(
            w,
            0.1,
            0.05,
            i === 0 ? C.green : C.fur,
            0.82 - (1.05 - w) / 2,
            2.12 - i * 0.32,
            0.25,
            0.02,
          ),
        )
    }
    half.rotation.y = -side * 0.32
    g.add(half)
  }
  const p = pencil(kit, C.yellow)
  p.position.set(1.95, 0, 0.75)
  p.rotation.z = -0.16
  g.add(p)
  return g
}

function slides({ box, rod }: Kit) {
  const g = new THREE.Group()
  g.add(
    box(3.5, 2.2, 0.16, C.blueDark, 0, 2.05, 0),
    box(3.2, 1.9, 0.08, C.white, 0, 2.05, 0.1, 0.04),
    box(3.7, 0.2, 0.3, C.ink, 0, 3.2, 0),
  )
  // 棒グラフと見出し
  g.add(box(1.3, 0.16, 0.05, C.ink, -0.75, 2.72, 0.16, 0.02))
  for (const [i, h] of [0.45, 0.75, 0.6, 1.1].entries())
    g.add(
      box(
        0.38,
        h,
        0.08,
        [C.blue, C.yellow, C.pink, C.green][i],
        -0.95 + i * 0.63,
        1.3 + h / 2,
        0.17,
        0.03,
      ),
    )
  for (const side of [-1, 1]) {
    const leg = rod(0.07, 0.07, 1.15, C.ink, side * 1, 0.5, 0)
    leg.rotation.z = side * 0.28
    g.add(leg)
  }
  // 客席
  for (const x of [-1, 0, 1])
    g.add(
      rod(0.34, 0.34, 0.16, [C.pink, C.yellow, C.blue][x + 1], x, 0.45, 1.2),
      rod(0.08, 0.08, 0.4, C.ink, x, 0.2, 1.2),
    )
  return g
}

function art({ box, ball, rod, mesh }: Kit) {
  const g = new THREE.Group()
  for (const side of [-1, 1]) {
    const leg = rod(0.08, 0.08, 3.2, C.wood, side * 0.75, 1.52, 0)
    leg.rotation.z = side * 0.16
    g.add(leg)
  }
  const back = rod(0.08, 0.08, 3.1, C.wood, 0, 1.45, -0.6)
  back.rotation.x = 0.36
  g.add(back)
  const canvas = new THREE.Group()
  canvas.add(
    box(2.6, 2, 0.16, C.white, 0, 0, 0, 0.05),
    box(2.36, 1.76, 0.05, C.blue, 0, 0, 0.09, 0.02),
    box(2.36, 0.55, 0.05, C.leaf, 0, -0.605, 0.12, 0.02),
  )
  const sun = rod(0.32, 0.32, 0.06, C.yellow, 0.6, 0.35, 0.13)
  sun.rotation.x = Math.PI / 2
  const hill = mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 0.05, 32, 1, false, 0, Math.PI),
    C.green,
    -0.45,
    -0.36,
    0.13,
  )
  hill.rotation.set(Math.PI / 2, 0, 0)
  hill.rotateY(Math.PI / 2)
  canvas.add(sun, hill)
  canvas.position.set(0, 1.95, 0.16)
  canvas.rotation.x = -0.08
  g.add(canvas, box(2.2, 0.14, 0.4, C.wood, 0, 0.86, 0.2, 0.05))
  // パレット
  const palette = rod(0.75, 0.75, 0.12, C.wood, 1.55, 0.42, 1.05)
  palette.scale.z = 0.8
  palette.rotation.x = 0.3
  g.add(palette)
  for (const [i, color] of [C.pink, C.yellow, C.blue, C.purple].entries()) {
    const a = -0.4 + i * 1.05
    const paint = ball(
      0.15,
      color,
      1.55 + Math.cos(a) * 0.45,
      0.5 - Math.sin(a) * 0.12,
      1.05 + Math.sin(a) * 0.36,
    )
    paint.scale.y = 0.6
    g.add(paint)
  }
  return g
}

function logs({ box, rod }: Kit) {
  const g = new THREE.Group()
  g.add(box(2.1, 3, 1.6, C.orange, 0, 1.55, 0, 0.14))
  for (let i = 0; i < 3; i++) {
    const open = i === 2
    const z = open ? 1.2 : 0.82
    const y = 0.6 + i * 0.92
    g.add(
      box(1.8, 0.78, open ? 0.9 : 0.14, C.orangeDark, 0, y, open ? 0.85 : z),
      box(0.72, 0.26, 0.05, C.white, 0, y + 0.12, z + 0.1, 0.02),
      box(0.5, 0.09, 0.14, C.ink, 0, y - 0.18, z + 0.13, 0.04),
    )
  }
  // 引き出しから見える書類
  for (const [i, color] of [C.white, C.blue, C.yellow].entries()) {
    const paper = box(
      1.35,
      0.7,
      0.07,
      color,
      -0.08 + i * 0.08,
      2.95,
      0.92 + i * 0.13,
      0.03,
    )
    paper.rotation.z = (i - 1) * 0.05
    g.add(paper)
  }
  // 上に積んだ箱と時計
  g.add(
    box(1, 0.55, 0.9, C.wood, -0.38, 3.33, -0.2),
    box(0.22, 0.57, 0.92, C.sand, -0.38, 3.33, -0.2, 0.02),
  )
  const clock = rod(0.36, 0.36, 0.2, C.white, 0.6, 3.42, -0.1)
  clock.rotation.x = Math.PI / 2
  g.add(
    clock,
    box(0.05, 0.24, 0.04, C.ink, 0.6, 3.5, 0.02, 0.01),
    box(0.18, 0.05, 0.04, C.ink, 0.67, 3.4, 0.02, 0.01),
  )
  return g
}

function github({ box, rod }: Kit) {
  const g = new THREE.Group()
  // ノートパソコン
  g.add(
    box(3.1, 0.2, 2, C.purpleDark, 0, 0.14, 0.5, 0.08),
    box(2.7, 0.05, 0.95, C.white, 0, 0.26, 0.3, 0.02),
    box(0.9, 0.05, 0.45, C.purple, 0, 0.26, 1.13, 0.02),
  )
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 8; k++)
      g.add(
        box(
          0.25,
          0.06,
          0.2,
          C.purple,
          -1.13 + k * 0.323,
          0.31,
          0.02 + r * 0.28,
          0.02,
        ),
      )
  const lid = new THREE.Group()
  lid.add(
    box(3.1, 2.1, 0.16, C.purpleDark, 0, 1.05, 0, 0.08),
    box(2.8, 1.8, 0.05, C.ink, 0, 1.05, 0.08, 0.02),
  )
  const lines: [number, number, string][] = [
    [0, 0.8, C.pink],
    [0.3, 1.3, C.yellow],
    [0.3, 0.9, C.blue],
    [0.6, 1.2, C.leaf],
    [0, 0.5, C.pink],
  ]
  for (const [i, [indent, w, color]] of lines.entries())
    lid.add(
      box(
        w,
        0.13,
        0.05,
        color,
        -1.15 + indent + w / 2,
        1.68 - i * 0.3,
        0.12,
        0.02,
      ),
    )
  lid.position.set(0, 0.2, -0.5)
  lid.rotation.x = -0.2
  g.add(lid)
  // マグカップ
  g.add(
    rod(0.3, 0.27, 0.6, C.yellow, 2.05, 0.3, 0.9),
    rod(0.24, 0.24, 0.03, C.wood, 2.05, 0.6, 0.9),
  )
  return g
}

export const MODELS: Record<MenuItemId, (kit: Kit) => THREE.Group> = {
  blog,
  slides,
  art,
  logs,
  github,
}

export function createTree({ ball, rod }: Kit, scale = 1) {
  const g = new THREE.Group()
  g.add(
    rod(0.1, 0.13, 0.8, C.wood, 0, 0.4),
    ball(0.58, C.leaf, 0, 1.15),
    ball(0.42, C.green, 0.1, 1.68),
  )
  g.scale.setScalar(scale)
  return g
}

export function createCloud({ ball }: Kit) {
  const g = new THREE.Group()
  for (const [x, y, r] of [
    [-0.75, 0, 0.42],
    [0, 0.16, 0.62],
    [0.8, 0, 0.46],
  ]) {
    const puff = ball(r, C.white, x, y)
    puff.castShadow = false
    puff.receiveShadow = false
    g.add(puff)
  }
  return g
}

/** アバターの犬。+x を向いて歩く */
export function createDog({ box, ball, rod, mesh }: Kit) {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  const jacket = ball(0.62, C.green, 0, 1.12)
  jacket.scale.set(0.95, 1.02, 0.86)
  const hips = ball(0.47, C.furDark, -0.02, 0.72)
  hips.scale.set(1, 0.7, 0.88)
  const shirt = ball(0.3, C.white, 0.35, 1.38)
  shirt.scale.set(0.95, 1.05, 0.8)
  body.add(jacket, hips, shirt)
  for (const y of [0.92, 1.1]) body.add(ball(0.05, C.yellow, 0.6, y, 0.08))
  // 蝶ネクタイ
  for (const side of [-1, 1]) {
    const bow = mesh(
      new THREE.ConeGeometry(0.15, 0.27, 16),
      C.yellow,
      0.6,
      1.52,
      side * 0.13,
    )
    bow.rotation.x = -side * (Math.PI / 2)
    body.add(bow)
  }

  const head = new THREE.Group()
  const skull = ball(0.5, C.fur, 0, 0)
  const muzzle = ball(0.27, C.fur, 0.48, -0.12)
  muzzle.scale.set(1.35, 0.85, 0.95)
  head.add(skull, muzzle, ball(0.1, C.ink, 0.84, -0.03))
  for (const side of [-1, 1]) {
    const eye = ball(0.065, C.ink, 0.42, 0.13, side * 0.25)
    const glint = ball(0.022, C.white, 0.475, 0.155, side * 0.26)
    const ear = ball(0.2, C.furDark, -0.12, 0.22, side * 0.45)
    ear.scale.set(0.8, 1.35, 0.45)
    ear.rotation.x = -side * 0.35
    head.add(eye, glint, ear)
  }
  for (const [x, y, z, r] of [
    [0.22, 0.45, 0.05, 0.16],
    [0.02, 0.5, -0.12, 0.17],
    [-0.16, 0.46, 0.1, 0.18],
  ])
    head.add(ball(r, C.furDark, x, y, z))
  head.position.set(0.12, 2, 0)
  body.add(head)

  const tail = rod(0.05, 0.13, 0.6, C.furDark, -0.68, 0.95)
  tail.rotation.z = 0.9
  body.add(tail)

  const limb = (
    x: number,
    y: number,
    z: number,
    length: number,
    color: string,
    end: THREE.Object3D,
  ) => {
    const pivot = new THREE.Group()
    pivot.position.set(x, y, z)
    pivot.add(rod(0.15, 0.13, length, color, 0, -length / 2), end)
    root.add(pivot)
    return pivot
  }
  const legs = [-1, 1].map(side =>
    limb(
      0,
      0.66,
      side * 0.22,
      0.5,
      C.furDark,
      box(0.42, 0.18, 0.24, C.ink, 0.08, -0.56, 0),
    ),
  )
  const arms = [-1, 1].map(side =>
    limb(0, 1.4, side * 0.55, 0.5, C.green, ball(0.14, C.fur, 0, -0.55)),
  )

  return {
    root,
    /** phase は歩数に合わせて進む角度、hop は 0〜1 の跳ねる高さ */
    pose(phase: number, hop: number) {
      const swing = Math.sin(phase) * 0.62
      legs[0].rotation.z = swing
      legs[1].rotation.z = -swing
      arms[0].rotation.z = -swing * 0.8
      arms[1].rotation.z = swing * 0.8
      head.rotation.z = Math.sin(phase * 2) * 0.035
      tail.rotation.x = Math.sin(phase * 2) * 0.35
      root.position.y = Math.abs(Math.cos(phase)) * 0.07 + hop
    },
  }
}
