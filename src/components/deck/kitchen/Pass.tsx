import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDeckStep } from '../useDeckStep'
import Icon, { type IconName } from './Icon'

interface Node {
  id: string
  /** left, top and width on a 1128px wide board */
  x: number
  y: number
  w: number
  h?: number
  icon?: IconName
  title: string
  text?: string
  mono?: boolean
  tone?: 'potato' | 'leaf' | 'tomato' | 'steel'
}
interface Zone {
  x: number
  y: number
  w: number
  h: number
  who: 'main' | 'sub'
  label?: string
}
interface Step {
  /** nodes that the step is about; the dish goes to the first one */
  to: string | string[]
  dish: string
  title: string
  text: string
  /** station on the rail */
  station?: number
}
interface Props {
  height: number
  nodes: Node[]
  links?: [string, string][]
  /** areas behind the nodes: what the main agent does, what a subagent does */
  zones?: Zone[]
  steps: Step[]
}

const H = 96
const W = 1128
const UPRIGHT = 'screen and (max-width: 768px) and (orientation: portrait)'

interface Box {
  x: number
  y: number
  w: number
  h: number
}
/** The board turned for an upright phone: left to right becomes top to bottom. */
function turn(nodes: Node[], height: number, turnedHeight: number) {
  const sx = 640 / height
  const sy = turnedHeight / W
  const at = nodes.map(n => ({
    cx: (n.y + (n.h ?? H) / 2) * sx,
    cy: (n.x + n.w / 2) * sy,
  }))
  const h = Math.min(nodes[0].h ?? H, 80)
  const widths = at.map(({ cx, cy }, i) => {
      // as wide as the neighbours on the same height allow
    const room = at.map((o, j) =>
      j !== i && Math.abs(o.cy - cy) < h ? Math.abs(o.cx - cx) - 16 : 290,
    )
    return Math.min(...room, 2 * (cx - 14), 2 * (626 - cx))
  })
  return Object.fromEntries(
    nodes.map((n, i) => {
      const { cx, cy } = at[i]
      const column = widths.filter((_, j) => Math.abs(at[j].cx - cx) < 5)
      const w = Math.min(...column)
      return [n.id, { x: cx - w / 2, y: cy - h / 2, w, h }]
    }),
  ) as Record<string, Box>
}
// The effect only measures and animates, so the server has nothing to do.
const useClientLayoutEffect =
  typeof window === 'undefined' ? () => {} : useLayoutEffect

/** People and things in the kitchen, and one dish that is handed on per click. */
export default function Pass({ height, nodes, links = [], zones = [], steps }: Props) {
  const { ref, step, active } = useDeckStep<HTMLDivElement>()
  const dishRef = useRef<HTMLDivElement>(null)
  const last = useRef<{ x: number; y: number }>()
  const index = Math.min(step, steps.length - 1)
  const now = steps[index]
  const lit = [now.to].flat()
  // height of the turned board, 0 when the board lies flat
  const [turned, setTurned] = useState(0)
  const upright = turned > 0
  useEffect(() => {
    const query = window.matchMedia(UPRIGHT)
    const onChange = () => 
      setTurned(
        query.matches
          ? Math.min(
              Math.max((720 * innerHeight) / innerWidth - 650, 600),
              880,
            )
          : 0,
      )
    onChange()
    query.addEventListener('change', onChange)
    window.addEventListener('resize', onChange)
    return () => {
      query.removeEventListener('change', onChange)
      window.removeEventListener('resize', onChange)
    }
  }, [])
  const width = upright ? 640 : W
  const tall = upright ? turned : height
  const flat = Object.fromEntries(
    nodes.map(n => [n.id, { x: n.x, y: n.y, w: n.w, h: n.h ?? H }]),
  ) as Record<string, Box>
  const boxes = upright ? turn(nodes, height, turned) : flat
  const target = boxes[lit[0]]
  const x = target.x + target.w / 2
  const y = target.y + target.h + 2
  const who = steps.map(s => {
    const n = flat[[s.to].flat()[0]]
    const [cx, cy] = [n.x + n.w / 2, n.y + n.h / 2]
    const zone = zones.find(
      z => cx > z.x && cx < z.x + z.w && cy > z.y && cy < z.y + z.h,
    )
    return zone?.who ?? ''
  })
  const seen = new Set(steps.slice(0, index + 1).flatMap(s => s.to))

  useClientLayoutEffect(() => {
    const from = last.current
    last.current = { x, y }
    if (!from || !active || (from.x === x && from.y === y)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const slide = dishRef.current?.animate(
      [
        { translate: `${from.x - x}px ${from.y - y}px`, rotate: '0deg' },
        { rotate: from.x < x ? '7deg' : '-7deg', offset: 0.45 },
        { translate: '0 0', rotate: '0deg' },
      ],
      { duration: 680, easing: 'cubic-bezier(.5,0,.2,1)' },
    )
    return () => slide?.cancel()
  }, [x, y, active, upright])

  return (
    <div ref={ref} data-steps={steps.length - 1} data-station={now.station}
      data-turned={turned} data-who={zones.length ? who.join('|') : undefined}>
      <div
        className={`kit-board ${upright ? 'is-upright' : ''}`}
        style={{ width, height: tall }}
      >
        {zones.map(z => (
          <div
            key={`${z.x}-${z.y}`}
            className={`kit-zone is-${z.who}`}
            style={
              upright
                ? {
                    left: (z.y * 640) / height,
                    top: (z.x * turned) / W,
                    width: (z.h * 640) / height,
                    height: (z.w * turned) / W,
                  }
                : { left: z.x, top: z.y, width: z.w, height: z.h }
            }
          >
            {z.label ?? (z.who === 'main' ? 'メイン' : 'サブエージェント')}
          </div>
        ))}
        <svg
          viewBox={`0 0 ${width} ${tall}`}
          style={{ height: tall }}
          aria-hidden='true'
        >
          {links.map(([a, b]) => {
            const [p, q] = [boxes[a], boxes[b]]
            return (
              <line
                key={a + b}
                className={seen.has(a) && seen.has(b) ? 'is-seen' : ''}
                x1={p.x + p.w / 2}
                y1={p.y + p.h / 2}
                x2={q.x + q.w / 2}
                y2={q.y + q.h / 2}
              />
            )
          })}
        </svg>
        {nodes.map(n => (
          <div
            key={n.id}
            className={[
              'kit-node',
              `is-${n.tone ?? 'steel'}`,
              lit.includes(n.id) && 'is-now',
              !seen.has(n.id) && 'is-later',
              n.mono && 'is-mono',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{
              left: boxes[n.id].x,
              top: boxes[n.id].y,
              width: boxes[n.id].w,
              height: boxes[n.id].h,
            }}
          >
            {n.icon && <Icon name={n.icon} />}
            <div>
              <b>{n.title}</b>
              {n.text && <small>{n.text}</small>}
            </div>
          </div>
        ))}
        <div ref={dishRef} className='kit-dish' style={{ left: x, top: y }}>
          <span>{now.dish}</span>
        </div>
      </div>
      <div className='kit-say' aria-live='polite'>
        <p key={index}>
          <b>{now.title}</b>
          <span>{now.text}</span>
        </p>
        <i>
          {index + 1} / {steps.length}
        </i>
      </div>
    </div>
  )
}
