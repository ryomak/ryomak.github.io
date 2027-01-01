/** Shapes for paper-cut scenery, as SVG path data on the 1280x720 stage. */

const r1 = (n: number) => Math.round(n * 10) / 10

/** Fixed pseudo-random number in 0..1, so that every build draws the same picture. */
export function rand(n: number) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

/** Height of a hill's edge at x. */
export const edge = (y: number, amp: number, phase: number) => (x: number) =>
  y +
  Math.sin(x / 210 + phase) * amp +
  Math.sin(x / 97 + phase * 2) * amp * 0.28

export function hill(y: number, amp: number, phase: number) {
  const at = edge(y, amp, phase)
  let d = `M-20 740L-20 ${r1(at(-20))}`
  for (let x = 0; x <= 1300; x += 20) d += `L${x} ${r1(at(x))}`
  return `${d}L1300 740Z`
}

/** A slim fir; `y` is where it stands. */
export function fir(x: number, y: number, h: number) {
  const w = h * 0.23
  const tiers = 4
  const left: string[] = []
  const right: string[] = []
  for (let i = 1; i <= tiers; i++) {
    const ty = y - h + (h * 0.9 * i) / tiers
    const tw = w * (0.34 + (0.66 * i) / tiers)
    right.push(
      `Q${r1(x + tw * 0.42)} ${r1(ty - h * 0.07)} ${r1(x + tw)} ${r1(ty)}`,
    )
    if (i < tiers) right.push(`L${r1(x + tw * 0.48)} ${r1(ty - h * 0.02)}`)
    left.unshift(
      `${i < tiers ? `L${r1(x - tw * 0.48)} ${r1(ty - h * 0.02)}` : ''}L${r1(
        x - tw,
      )} ${r1(ty)}`,
    )
  }
  const t = w * 0.1
  return `M${x} ${r1(y - h)}${right.join('')}L${r1(x + t)} ${r1(y - h * 0.1)}V${
    y + 12
  }H${r1(x - t)}V${r1(y - h * 0.1)}${left.join('')}Z`
}

/** Firs standing along a hill. */
export function forest(
  at: (x: number) => number,
  count: number,
  size: number,
  seed: number,
) {
  return Array.from({ length: count }, (_, i) => {
    const x = r1(((i + 0.2 + rand(seed + i) * 0.6) / count) * 1280)
    return fir(x, r1(at(x) + 4), r1(size * (0.55 + rand(seed + i + 50) * 0.75)))
  }).join('')
}

/** A branch with paired leaves, growing from the origin to the right. */
export function sprig(
  length: number,
  pairs: number,
  leaf: number,
  width: number,
) {
  let d = `M0 -1.5Q${length / 2} -8 ${length} 0Q${length / 2} -4 0 1.5Z`
  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.7) / pairs
    const x = length * t
    const y = -11 * t * (1 - t)
    const l = leaf * (1.1 - t * 0.55)
    for (const side of [-1, 1]) {
      const a = side * (0.95 - t * 0.35)
      const [cx, cy] = [Math.cos(a), Math.sin(a)]
      const [tipX, tipY] = [x + cx * l, y + cy * l]
      const [mx, my] = [x + cx * l * 0.5, y + cy * l * 0.5]
      const [nx, ny] = [-cy * width, cx * width]
      d += `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tipX)} ${r1(
        tipY,
      )}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`
    }
  }
  return d
}

export function star(
  x: number,
  y: number,
  r: number,
  points = 8,
  inner = 0.36,
) {
  return `${Array.from({ length: points * 2 }, (_, i) => {
    const a = (i * Math.PI) / points - Math.PI / 2
    const len = i % 2 ? r * inner : i % 4 ? r * 0.68 : r
    return `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * len)} ${r1(
      y + Math.sin(a) * len,
    )}`
  }).join('')}Z`
}

/** A sheet with a hand-cut, almost rectangular opening. */
export function mat(a: number, b: number, ripple: number, phase: number) {
  let d = 'M-30 -30H1310V750H-30Z'
  const steps = 260
  for (let i = 0; i <= steps; i++) {
    const t = -(i / steps) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    const wave =
      ripple * (Math.sin(t * 9 + phase) + 0.6 * Math.sin(t * 17 + phase * 3))
    const x = 640 + (a + wave) * Math.sign(c) * Math.abs(c) ** 0.24
    const y = 352 + (b + wave) * Math.sign(s) * Math.abs(s) ** 0.24
    d += `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`
  }
  return `${d}Z`
}
