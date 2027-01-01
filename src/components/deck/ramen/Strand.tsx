import { useLayoutEffect, useRef } from 'react'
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
// The effect only animates, so the server has nothing to do.
const useClientLayoutEffect =
  typeof window === 'undefined' ? () => {} : useLayoutEffect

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
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]))
  const spot = (n: Node) => ({ x: n.x + n.w / 2, y: n.y + (n.h ?? H) + 3 })
  const { x, y } = spot(byId[now.to])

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
    const [a, b] = [byId[steps[from].to], byId[now.to]]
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
      <div className='ramen-plan' style={{ height }}>
        {zones.map(z => (
          <div
            key={z.name}
            className={`ramen-zone is-${z.tone}`}
            style={{
              left: z.x,
              top: z.y ?? 0,
              width: z.w,
              height: z.h ?? height,
            }}
          >
            <b>{z.name}</b>
          </div>
        ))}
        <svg
          viewBox={`0 0 1128 ${height}`}
          style={{ height }}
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
                      <path className='ramen-link-edge' d={d} pathLength={1} />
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
            style={{ left: n.x, top: n.y, width: n.w, height: n.h ?? H }}
          >
            <b>{n.title}</b>
            {n.text && <small>{n.text}</small>}
          </div>
        ))}
        <div
          ref={ticketRef}
          className='ramen-ticket'
          style={{ left: x, top: y }}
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
