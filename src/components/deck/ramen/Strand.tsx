import { type CSSProperties, useLayoutEffect, useRef } from 'react'
import { useDeckStep } from '../useDeckStep'

export type Tone = 'go' | 'llm' | 'human' | 'git' | 'plain'
interface Node {
  id: string
  /** left, top and width on a 1128px wide board */
  x: number
  y: number
  w: number
  h?: number
  title: string
  text?: string
  mono?: boolean
  tone?: Tone
}
interface Step {
  /** the node that the ticket goes to */
  to: string
  ticket: string
  title: string
  text: string
  /** the ticket jumps there instead of following a noodle */
  jump?: boolean
  /** nodes that exist only from this step on */
  add?: string[]
  /** nodes that are crossed out from this step on */
  out?: string[]
  /** strip on the wall to light up */
  strip?: number
}
interface Props {
  height: number
  zones?: {
    x: number
    y?: number
    w: number
    h?: number
    name: string
    tone: Tone
  }[]
  nodes: Node[]
  links: [string, string][]
  steps: Step[]
}

const H = 84
/** On an upright phone the board is turned: left to right becomes top to bottom. */
const TALL = { w: 640, h: 677 }
const turn = (nodes: Node[]): Node[] => {
  const k = TALL.h / 1128
  const rows = nodes.map(n => n.y + (n.h ?? H) / 2)
  const [top, bottom] = [Math.min(...rows), Math.max(...rows)]
  return nodes.map((n, i) => {
    const w = Math.min(n.w, 300)
    const t = top === bottom ? 0.5 : (rows[i] - top) / (bottom - top)
    return {
      ...n,
      w,
      x: Math.round((TALL.w - w) * t),
      y: Math.round((n.x + n.w / 2) * k - (n.h ?? H) / 2),
    }
  })
}
const middle = (n: Node) => ({ x: n.x + n.w / 2, y: n.y + (n.h ?? H) / 2 })
/** A slack noodle between two boxes. */
const noodle = (a: Node, b: Node) => {
  const [p, q] = [middle(a), middle(b)]
  const [dx, dy] = [q.x - p.x, q.y - p.y]
  return Math.abs(dx) > Math.abs(dy)
    ? `M${p.x} ${p.y}C${p.x + dx / 2} ${p.y + 14} ${q.x - dx / 2} ${q.y + 14} ${
        q.x
      } ${q.y}`
    : `M${p.x} ${p.y}C${p.x + 14} ${p.y + dy / 2} ${q.x + 14} ${q.y - dy / 2} ${
        q.x
      } ${q.y}`
}
/** the same query as in ramen.css */
const UPRIGHT = '(max-width: 768px) and (orientation: portrait)'
// The effect only animates, so the server has nothing to do.
const useClientLayoutEffect =
  typeof window === 'undefined' ? () => {} : useLayoutEffect

/** Both layouts go into custom properties, and ramen.css picks one. */
const vars = (o: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [`--${k}`, `${v}px`]),
  ) as CSSProperties

/** Boxes joined by noodles, and an order ticket that slides along one per click. */
export default function Strand({
  height,
  zones = [],
  nodes,
  links,
  steps,
}: Props) {
  const { ref, step, active } = useDeckStep<HTMLDivElement>()
  const ticketRef = useRef<HTMLDivElement>(null)
  const shown = useRef(0)
  const at = Math.min(step, steps.length - 1)
  const now = steps[at]
  const index = (list: Node[]) => Object.fromEntries(list.map(n => [n.id, n]))
  const wide = index(nodes)
  const tall = index(turn(nodes))
  const spot = (n: Node) => ({ x: n.x + n.w / 2, y: n.y + (n.h ?? H) + 3 })

  const reached = steps.slice(0, at + 1)
  const added = new Set(reached.flatMap(s => s.add ?? []))
  const later = new Set(steps.flatMap(s => s.add ?? []))
  const out = new Set(reached.flatMap(s => s.out ?? []))
  const hidden = (id: string) => later.has(id) && !added.has(id)
  const used = new Map(
    reached
      .slice(1)
      .flatMap((s, i) =>
        s.jump ? [] : [[`${steps[i].to} ${s.to}`, i + 1] as const],
      ),
  )

  useClientLayoutEffect(() => {
    const from = shown.current
    shown.current = at
    const el = ticketRef.current
    if (!el || !active || at !== from + 1) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const byId = window.matchMedia(UPRIGHT).matches ? tall : wide
    const [a, b] = [byId[steps[from].to], byId[now.to]]
    const { x, y } = spot(b)
    if (a === b) return
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', noodle(a, b))
    const length = path.getTotalLength()
    const [p, q] = [spot(a), spot(b)]
    const frames = Array.from({ length: 15 }, (_, i) => {
      const t = i / 14
      const on = path.getPointAtLength(length * t)
      // starts and ends under the boxes, and rides the noodle in between
      const ride = Math.sin(Math.PI * t)
      const fx = p.x + (q.x - p.x) * t
      const fy = p.y + (q.y - p.y) * t
      return {
        translate: `${fx + (on.x - fx) * ride - x}px ${
          fy + (on.y - fy) * ride - y
        }px`,
      }
    })
    const slide = el.animate(frames, {
      duration: 720,
      easing: 'cubic-bezier(.4,0,.2,1)',
    })
    return () => slide.cancel()
  }, [at, active])

  return (
    <div
      ref={ref}
      data-steps={steps.length - 1}
      data-strip={now.strip}
      className='ramen-strand'
    >
      <div className='ramen-plan' style={vars({ h: height, th: TALL.h })}>
        {zones.map(z => (
          <div
            key={z.name}
            className={`ramen-zone is-${z.tone}`}
            style={vars({
              x: z.x,
              y: z.y ?? 0,
              w: z.w,
              h: z.h ?? height,
              tx: 0,
              ty: (z.x * TALL.h) / 1128,
              tw: TALL.w,
              th: (z.w * TALL.h) / 1128,
            })}
          >
            <b>{z.name}</b>
          </div>
        ))}
        {[wide, tall].map(byId => (
          <svg
            key={byId === wide ? 'wide' : 'tall'}
            className={byId === wide ? 'is-wide' : 'is-tall'}
            viewBox={
              byId === wide ? `0 0 1128 ${height}` : `0 0 ${TALL.w} ${TALL.h}`
            }
            aria-hidden='true'
          >
            {links
              .filter(l => !l.some(hidden))
              .map(([a, b]) => {
                const d = noodle(byId[a], byId[b])
                const nth = used.get(`${a} ${b}`)
                return (
                  <g key={a + b}>
                    <path className='ramen-link' d={d} />
                    {nth !== undefined && (
                      <g key={nth} className={nth === at ? 'is-new' : ''}>
                        <path
                          className='ramen-link-edge'
                          d={d}
                          pathLength={1}
                        />
                        <path
                          className='ramen-link-noodle'
                          d={d}
                          pathLength={1}
                        />
                      </g>
                    )}
                  </g>
                )
              })}
          </svg>
        ))}
        {nodes.map(n => (
          <div
            key={n.id}
            className={[
              'ramen-node',
              n.tone && `is-${n.tone}`,
              n.id === now.to && 'is-now',
              n.mono && 'is-mono',
              hidden(n.id) && 'is-later',
              out.has(n.id) && 'is-out',
            ]
              .filter(Boolean)
              .join(' ')}
            style={vars({
              x: n.x,
              y: n.y,
              w: n.w,
              h: n.h ?? H,
              tx: tall[n.id].x,
              ty: tall[n.id].y,
              tw: tall[n.id].w,
              th: n.h ?? H,
            })}
          >
            <b>{n.title}</b>
            {n.text && <small>{n.text}</small>}
          </div>
        ))}
        <div
          ref={ticketRef}
          className='ramen-ticket'
          style={vars({
            x: spot(wide[now.to]).x,
            y: spot(wide[now.to]).y,
            tx: spot(tall[now.to]).x,
            ty: spot(tall[now.to]).y,
          })}
        >
          <span>{now.ticket}</span>
        </div>
      </div>
      <div className='ramen-say' aria-live='polite'>
        <i>{at + 1}</i>
        <p key={at}>
          <b>{now.title}</b>
          <span>{now.text}</span>
        </p>
        <small>
          {at + 1} / {steps.length}
        </small>
      </div>
    </div>
  )
}
