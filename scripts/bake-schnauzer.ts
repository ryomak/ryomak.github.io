// トップを歩くシュナウザーの形を作り、public/models/home/schnauzer.bin に書き出す。
// 使い方: npx tsx scripts/bake-schnauzer.ts
//
// 丸い立体を距離関数でなめらかにつなぎ、毛の筋を彫ってから三角形にする。
// ブラウザで計算すると表示が遅れるので、結果だけを配る。+x が前、+y が上。
import { writeFileSync } from 'node:fs'

type V = [number, number, number]
type Sdf = (x: number, y: number, z: number) => number
type Shape = { sdf: Sdf; color: string }

const COLOR = {
  coat: '#64615b',
  coatDark: '#4a4844',
  silver: '#ebe8e1',
  silverDark: '#c4c0b8',
  jacket: '#007a63',
  jacketLight: '#0c8f75',
  jacketDark: '#00604e',
  shirt: '#fffdf6',
  bow: '#ffc93c',
  trousers: '#4b4945',
  shoe: '#33312e',
}

const len = Math.hypot
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smin = (a: number, b: number, k: number) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k)
  return mix(b, a, h) - k * h * (1 - h)
}

const ellipsoid =
  ([cx, cy, cz]: V, [rx, ry, rz]: V): Sdf =>
  (x, y, z) => {
    const px = x - cx
    const py = y - cy
    const pz = z - cz
    const k0 = len(px / rx, py / ry, pz / rz)
    const k1 = len(px / (rx * rx), py / (ry * ry), pz / (rz * rz))
    return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
  }
const box =
  ([cx, cy, cz]: V, [hx, hy, hz]: V, r: number): Sdf =>
  (x, y, z) => {
    const qx = Math.abs(x - cx) - hx + r
    const qy = Math.abs(y - cy) - hy + r
    const qz = Math.abs(z - cz) - hz + r
    return (
      len(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
      Math.min(Math.max(qx, qy, qz), 0) -
      r
    )
  }
/** 両端の太さが違う棒 */
const limb =
  (a: V, b: V, ra: number, rb: number): Sdf =>
  (x, y, z) => {
    const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const t = clamp(
      ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) /
        (d[0] ** 2 + d[1] ** 2 + d[2] ** 2),
    )
    return (
      len(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) -
      mix(ra, rb, t)
    )
  }
/** c を中心に、z・y・x 軸の順に回す(ラジアン) */
const turn = (sdf: Sdf, c: V, [ax, ay, az]: V): Sdf => {
  const [sx, cx, sy, cy, sz, cz] = [
    Math.sin(ax),
    Math.cos(ax),
    Math.sin(ay),
    Math.cos(ay),
    Math.sin(az),
    Math.cos(az),
  ]
  return (x0, y0, z0) => {
    let x = x0 - c[0]
    let y = y0 - c[1]
    let z = z0 - c[2]
    ;[x, y] = [cz * x + sz * y, -sz * x + cz * y]
    ;[x, z] = [cy * x - sy * z, sy * x + cy * z]
    ;[y, z] = [cx * y + sx * z, -sx * y + cx * z]
    return sdf(x + c[0], y + c[1], z + c[2])
  }
}
/** 毛の筋。amount の深さだけ表面を彫る */
const groove =
  (sdf: Sdf, amount: number, wave: Sdf): Sdf =>
  (x, y, z) => {
    const d = sdf(x, y, z)
    return Math.abs(d) > 0.3 ? d : d + amount * wave(x, y, z)
  }
const both = (make: (side: number) => Shape[]) => [...make(-1), ...make(1)]
/** ばらついた短い毛並み */
const shaggy: Sdf = (x, y, z) =>
  Math.sin(x * 15 + y * 9 + Math.sin(z * 11) * 1.4) *
  Math.sin(z * 16 - y * 7 + Math.sin(x * 9) * 1.2)

function hash(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return s - Math.floor(s)
}
const rgb = (hex: string) =>
  [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16))

type Mesh = {
  group: string
  positions: number[]
  colors: number[]
  indices: number[]
}

/** 距離関数の表面を三角形にする(surface nets) */
function bake(
  group: string,
  shapes: Shape[],
  o: { cell: number; k?: number; blend?: number; speckle?: number; cut?: Sdf },
): Mesh {
  const { cell, k = 0.05, blend = 0.03, speckle = 0, cut } = o
  const field: Sdf = (x, y, z) => {
    let d = 9
    for (const s of shapes) d = smin(d, s.sdf(x, y, z), k)
    return cut ? Math.max(d, -cut(x, y, z)) : d
  }
  // 粗く調べて、形のある範囲だけを細かく分割する
  const lo: V = [9, 9, 9]
  const hi: V = [-9, -9, -9]
  const probe = 0.08
  for (let x = -1.6; x <= 1.6; x += probe)
    for (let y = -1.4; y <= 2.2; y += probe)
      for (let z = -1.2; z <= 1.2; z += probe)
        if (field(x, y, z) < probe)
          for (const [i, v] of [x, y, z].entries()) {
            lo[i] = Math.min(lo[i], v - probe * 2)
            hi[i] = Math.max(hi[i], v + probe * 2)
          }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1)
  const at = (i: number, j: number, l: number) => i + n[0] * (j + n[1] * l)
  const grid = new Float32Array(n[0] * n[1] * n[2])
  for (let l = 0; l < n[2]; l++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++)
        grid[at(i, j, l)] = field(
          lo[0] + i * cell,
          lo[1] + j * cell,
          lo[2] + l * cell,
        )
  const mesh: Mesh = { group, positions: [], colors: [], indices: [] }
  const ids = new Int32Array(grid.length).fill(-1)
  for (let l = 0; l < n[2] - 1; l++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const sum = [0, 0, 0]
        let hits = 0
        for (let a = 0; a < 8; a++)
          for (let axis = 0; axis < 3; axis++) {
            if (a & (1 << axis)) continue
            const b = a | (1 << axis)
            const pa = [a & 1, (a >> 1) & 1, (a >> 2) & 1]
            const pb = [b & 1, (b >> 1) & 1, (b >> 2) & 1]
            const da = grid[at(i + pa[0], j + pa[1], l + pa[2])]
            const db = grid[at(i + pb[0], j + pb[1], l + pb[2])]
            if (da < 0 === db < 0) continue
            const t = da / (da - db)
            for (let c = 0; c < 3; c++) sum[c] += mix(pa[c], pb[c], t)
            hits++
          }
        if (!hits) continue
        const p = [i, j, l].map(
          (v, c) => lo[c] + (v + sum[c] / hits) * cell,
        ) as V
        ids[at(i, j, l)] = mesh.positions.length / 3
        mesh.positions.push(...p)
        // 近い形ほど強く混ぜ、色の境目をなじませる
        const ds = shapes.map(s => s.sdf(...p))
        const near = Math.min(...ds)
        const w = ds.map(d => Math.exp(-(d - near) / blend))
        const total = w.reduce((a, b) => a + b)
        const tone = 1 + (hash(...p) - 0.5) * speckle
        for (let c = 0; c < 3; c++)
          mesh.colors.push(
            clamp(
              (tone *
                shapes.reduce((s, q, m) => s + rgb(q.color)[c] * w[m], 0)) /
                total,
              0,
              255,
            ),
          )
      }
  const step = [1, n[0], n[0] * n[1]]
  for (let l = 1; l < n[2] - 1; l++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const s = at(i, j, l)
        for (let axis = 0; axis < 3; axis++) {
          const inside = grid[s] < 0
          if (inside === grid[s + step[axis]] < 0) continue
          const u = step[(axis + 1) % 3]
          const v = step[(axis + 2) % 3]
          const [a, b, c, d] = [ids[s - u - v], ids[s - v], ids[s], ids[s - u]]
          mesh.indices.push(
            ...(inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]),
          )
        }
      }
  return mesh
}

// ---- 頭(首の付け根が原点) ----
const strands =
  (cx: number, freq: number): Sdf =>
  (x, y, z) =>
    Math.sin(Math.atan2(z, x - cx) * freq + y * 2)

const head: Shape[] = [
  // 四角く長い頭
  {
    sdf: groove(box([-0.02, 0.36, 0], [0.38, 0.36, 0.34], 0.2), 0.009, shaggy),
    color: COLOR.coat,
  },
  // 頭のてっぺんの短い巻き毛
  ...(
    [
      [0.16, 0.7, 0.08, 0.13],
      [0.12, 0.71, -0.12, 0.12],
      [-0.06, 0.74, 0.02, 0.15],
      [-0.22, 0.68, 0.13, 0.13],
      [-0.24, 0.67, -0.12, 0.13],
    ] as [number, number, number, number][]
  ).map(([x, y, z, r]) => ({
    sdf: ellipsoid([x, y, z], [r * 1.15, r * 0.8, r]),
    color: COLOR.coatDark,
  })),
  // 鼻筋の通った四角い口元
  {
    sdf: box([0.5, 0.22, 0], [0.31, 0.14, 0.15], 0.11),
    color: COLOR.silverDark,
  },
  // あごひげ
  {
    sdf: groove(
      (x, y, z) =>
        smin(
          ellipsoid([0.57, 0.06, 0], [0.24, 0.2, 0.22])(x, y, z),
          ellipsoid([0.64, -0.07, 0], [0.15, 0.2, 0.16])(x, y, z),
          0.1,
        ),
      0.02,
      strands(0.56, 9),
    ),
    color: COLOR.silver,
  },
  // 口ひげ、頬の毛、太い眉
  ...both(side => [
    {
      sdf: groove(
        turn(
          ellipsoid([0.62, 0.12, side * 0.16], [0.25, 0.17, 0.12]),
          [0.62, 0.12, side * 0.16],
          [side * -0.35, side * 0.25, -0.5],
        ),
        0.018,
        (x, y) => Math.sin((x * 0.8 - y) * 26),
      ),
      color: COLOR.silver,
    },
    {
      sdf: groove(
        ellipsoid([0.26, 0.06, side * 0.24], [0.2, 0.2, 0.12]),
        0.016,
        (x, y) => Math.sin((x * 0.5 - y) * 24),
      ),
      color: COLOR.silverDark,
    },
    {
      sdf: groove(
        turn(
          ellipsoid([0.38, 0.585, side * 0.18], [0.2, 0.075, 0.13]),
          [0.38, 0.585, side * 0.18],
          [side * 0.32, side * -0.4, -0.18],
        ),
        0.016,
        (_x, _y, z) => Math.sin(z * 44),
      ),
      color: COLOR.silver,
    },
  ]),
]

// 根元が立ち、途中で前に折れて垂れる耳
const ear = (side: number): Shape[] => [
  {
    sdf: limb([-0.12, 0.62, side * 0.27], [-0.08, 0.8, side * 0.37], 0.1, 0.09),
    color: COLOR.coatDark,
  },
  {
    sdf: turn(
      (x, y, z) => {
        // 下に行くほど細くなる三角の耳たぶ
        const t = clamp((0.84 - y) / 0.42)
        return (
          box([0.02, 0.63, side * 0.43], [0.17, 0.23, 0.05], 0.045)(
            0.02 + (x - 0.02) / mix(1, 0.42, t),
            y,
            z,
          ) * mix(1, 0.5, t)
        )
      },
      [0.02, 0.84, side * 0.4],
      [side * -0.22, side * -0.45, 0.12],
    ),
    color: COLOR.coatDark,
  },
]

// ---- 体 ----
const torso: Sdf = (x, y, z) =>
  smin(
    ellipsoid([0, 0.98, 0], [0.56, 0.42, 0.5])(x, y, z),
    ellipsoid([0.02, 1.36, 0], [0.42, 0.36, 0.41])(x, y, z),
    0.16,
  )
/** 前の合わせ目。上ほど広く開く */
const opening = (y: number) => clamp((y - 1.02) / 0.45) * 0.3
const jacketCut: Sdf = (x, y, z) =>
  Math.max((Math.abs(z) - opening(y)) * 0.8, 1.02 - y, 0.1 - x)
const lapel = (side: number): Shape => ({
  sdf: (x, y, z) => {
    if (x < 0.05) return 0.3
    // 上着の表面に沿った帯。角を丸めて縁のぎざぎざを防ぐ
    const width = 0.075 * clamp((y - 0.98) / 0.25)
    const across = Math.abs(z * side - opening(y) - 0.07) - width
    const along = Math.max(y - 1.6, 1.04 - y)
    return len(torso(x, y, z), Math.max(across, 0), Math.max(along, 0)) - 0.042
  },
  color: COLOR.jacketLight,
})

const meshes: Mesh[] = [
  bake('head', head, { cell: 0.038, k: 0.05, blend: 0.02, speckle: 0.1 }),
  bake('head', ear(-1), { cell: 0.036, k: 0.06, speckle: 0.08 }),
  bake('head', ear(1), { cell: 0.036, k: 0.06, speckle: 0.08 }),
  bake('body', [{ sdf: torso, color: COLOR.jacket }], {
    // 裾は水平に切る
    cell: 0.056,
    cut: (x, y, z) => Math.min(jacketCut(x, y, z), y - 0.68),
  }),
  bake(
    'body',
    [
      {
        sdf: (x, y, z) => torso(x, y, z) + 0.03,
        color: COLOR.shirt,
      },
    ],
    { cell: 0.064, cut: (_x, y) => 0.95 - y },
  ),
  bake('body', [lapel(-1), lapel(1)], { cell: 0.036, k: 0.005 }),
  // ポケットのふた
  bake(
    'body',
    [-1, 1].map(side => ({
      sdf: (x: number, y: number, z: number) =>
        Math.max(
          Math.abs(torso(x, y, z)) - 0.03,
          box([0.22, 0.98, side * 0.45], [0.13, 0.04, 0.3], 0.02)(x, y, z),
        ),
      color: COLOR.jacketDark,
    })),
    { cell: 0.035, k: 0.005 },
  ),
  // 襟
  bake(
    'body',
    both(side => [
      {
        sdf: turn(
          box([0.24, 1.66, side * 0.17], [0.2, 0.035, 0.12], 0.03),
          [0.24, 1.66, side * 0.17],
          [side * 0.5, side * 0.5, -0.55],
        ),
        color: COLOR.shirt,
      },
    ]),
    { cell: 0.035, k: 0.01 },
  ),
  // 蝶ネクタイ
  bake(
    'body',
    [
      {
        sdf: ellipsoid([0.51, 1.46, 0], [0.075, 0.075, 0.07]),
        color: COLOR.bow,
      },
      ...both(side => [
        {
          sdf: (x: number, y: number, z: number) => {
            const t = clamp((z * side - 0.02) / 0.25)
            return (
              box([0.48, 1.46, side * 0.15], [0.06, 0.14, 0.14], 0.045)(
                x,
                1.46 + (y - 1.46) / mix(0.42, 1, t),
                z,
              ) * 0.5
            )
          },
          color: COLOR.bow,
        },
      ]),
    ],
    { cell: 0.03, k: 0.03 },
  ),
  bake(
    'body',
    [
      {
        sdf: ellipsoid([-0.01, 0.68, 0], [0.45, 0.27, 0.41]),
        color: COLOR.trousers,
      },
    ],
    { cell: 0.06 },
  ),
  // ---- ふさふさの尾(付け根が原点) ----
  bake(
    'tail',
    [
      {
        sdf: groove(
          (x, y, z) =>
            smin(
              limb([0.08, -0.03, 0], [-0.2, 0.12, 0], 0.09, 0.13)(x, y, z),
              limb([-0.2, 0.12, 0], [-0.34, 0.42, 0], 0.13, 0.035)(x, y, z),
              0.08,
            ),
          0.018,
          (x, y, z) => Math.sin(Math.atan2(z, x + y * 0.4 + 0.2) * 7 + y * 8),
        ),
        color: COLOR.coat,
      },
    ],
    { cell: 0.038, speckle: 0.1 },
  ),
  // ---- 脚(股関節が原点。左右で共用) ----
  bake(
    'leg',
    [
      {
        sdf: limb([0, 0, 0], [0, -0.42, 0], 0.18, 0.145),
        color: COLOR.trousers,
      },
    ],
    { cell: 0.045 },
  ),
  bake(
    'leg',
    [
      {
        sdf: (x, y, z) =>
          Math.max(
            smin(
              ellipsoid([0.2, -0.58, 0], [0.19, 0.12, 0.135])(x, y, z),
              ellipsoid([0, -0.54, 0], [0.16, 0.14, 0.12])(x, y, z),
              0.07,
            ),
            -0.65 - y,
          ),
        color: COLOR.shoe,
      },
    ],
    { cell: 0.036 },
  ),
  // ---- 腕(肩が原点。左右で共用) ----
  bake(
    'arm',
    [
      {
        sdf: limb([0, 0, 0], [0.03, -0.46, 0], 0.155, 0.125),
        color: COLOR.jacket,
      },
    ],
    { cell: 0.045 },
  ),
  bake(
    'arm',
    [
      {
        sdf: limb([0.035, -0.5, 0], [0.036, -0.535, 0], 0.137, 0.13),
        color: COLOR.shirt,
      },
    ],
    { cell: 0.04 },
  ),
  bake(
    'arm',
    [
      {
        sdf: groove(
          ellipsoid([0.05, -0.69, 0], [0.13, 0.13, 0.115]),
          0.012,
          (x, _y, z) => Math.sin(Math.atan2(z, x - 0.05) * 6),
        ),
        color: COLOR.silver,
      },
    ],
    { cell: 0.036, speckle: 0.05 },
  ),
]

// 形式: [ヘッダー長 u32][ヘッダー JSON][全メッシュの位置 i16][三角形 u16][色 u8]
// 位置は 1/10000 単位の整数で持つ。
const header = meshes.map(m => ({
  group: m.group,
  vertices: m.positions.length / 3,
  indices: m.indices.length,
}))
let json = JSON.stringify(header)
while (json.length % 4) json += ' '
const head4 = Buffer.alloc(4)
head4.writeUInt32LE(json.length)
const pos = Int16Array.from(
  meshes.flatMap(m => m.positions.map(v => Math.round(v * 10000))),
)
const idx = Uint16Array.from(meshes.flatMap(m => m.indices))
const col = Uint8Array.from(meshes.flatMap(m => m.colors.map(Math.round)))
const out = Buffer.concat([
  head4,
  Buffer.from(json),
  Buffer.from(pos.buffer),
  Buffer.from(idx.buffer),
  Buffer.from(col.buffer),
])
writeFileSync(
  new URL('../public/models/home/schnauzer.bin', import.meta.url),
  out,
)
console.log(header.map(h => `${h.group}:${h.vertices}`).join(' '))
console.log(
  `頂点 ${pos.length / 3} / 三角形 ${idx.length / 3} / ${(
    out.length / 1024
  ).toFixed(0)} KB`,
)
