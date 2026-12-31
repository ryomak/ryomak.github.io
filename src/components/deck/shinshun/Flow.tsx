import { useLayoutEffect, useRef } from 'react'
import { useDeckStep } from '../useDeckStep'

type Tone = 'page' | 'worker' | 'frame' | 'dev' | 'os'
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
  /** shows the little picture that the sketch draws */
  canvas?: boolean
}
interface Step {
  /** the node that the packet goes to */
  to: string
  packet: string
  title: string
  text: string
  /** nodes that are struck out from this step on */
  out?: string[]
  /** nodes that exist only from this step on */
  add?: string[]
  /** square of the sugoroku that the spinning top moves to */
  square?: number
  /** the picture moves from this step on */
  draw?: boolean
}
interface Props {
  height: number
  zones: {
    x: number
    y?: number
    w: number
    h?: number
    name: string
    tone: Tone
  }[]
  nodes: Node[]
  links?: [string, string][]
  steps: Step[]
}

const H = 84
// The effect only measures and animates, so the server has nothing to do.
const useClientLayoutEffect =
  typeof window === 'undefined' ? () => {} : useLayoutEffect

/** Boxes, and one packet that hops between them, one hop per click. */
export default function Flow({
  height,
  zones,
  nodes,
  links = [],
  steps,
}: Props) {
  const { ref, step, active } = useDeckStep<HTMLDivElement>()
  const packetRef = useRef<HTMLDivElement>(null)
  const last = useRef<{ x: number; y: number }>()
  const now = steps[Math.min(step, steps.length - 1)]
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]))
  const spot = (n: Node) => ({ x: n.x + n.w / 2, y: n.y + (n.h ?? H) + 4 })
  const { x, y } = spot(byId[now.to])

  const reached = steps.slice(0, step + 1)
  const out = new Set(reached.flatMap(s => s.out ?? []))
  const added = new Set(reached.flatMap(s => s.add ?? []))
  const later = new Set(steps.flatMap(s => s.add ?? []))

  useClientLayoutEffect(() => {
    const from = last.current
    last.current = { x, y }
    if (!from || !active || (from.x === x && from.y === y)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const hop = packetRef.current?.animate(
      [
        {
          translate: `${from.x - x}px ${from.y - y}px`,
          easing: 'cubic-bezier(.3,0,.6,1)',
        },
        {
          translate: `${(from.x - x) / 2}px ${(from.y - y) / 2 - 52}px`,
          easing: 'cubic-bezier(.4,0,.5,1)',
        },
        { translate: '0 0' },
      ],
      { duration: 760 },
    )
    return () => hop?.cancel()
  }, [x, y, active])

  return (
    <div
      ref={ref}
      data-steps={steps.length - 1}
      data-square={now.square}
      className='shin-flow'
    >
      <div className='shin-flow-board' style={{ height }}>
        {zones.map(z => (
          <div
            key={z.name}
            className={`shin-zone is-${z.tone}`}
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
            .filter(ids => ids.every(id => !later.has(id) || added.has(id)))
            .map(([a, b]) => {
              const [p, q] = [byId[a], byId[b]]
              return (
                <line
                  key={a + b}
                  x1={p.x + p.w / 2}
                  y1={p.y + (p.h ?? H) / 2}
                  x2={q.x + q.w / 2}
                  y2={q.y + (q.h ?? H) / 2}
                />
              )
            })}
        </svg>
        {nodes.map(n => (
          <div
            key={n.id}
            className={[
              'shin-node',
              n.id === now.to && 'is-now',
              n.mono && 'is-mono',
              out.has(n.id) && 'is-out',
              later.has(n.id) && !added.has(n.id) && 'is-later',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{ left: n.x, top: n.y, width: n.w, height: n.h ?? H }}
          >
            <b>{n.title}</b>
            {n.text && <small>{n.text}</small>}
            {n.canvas && (
              <svg
                className={reached.some(s => s.draw) ? 'is-drawing' : ''}
                viewBox='0 0 160 84'
                aria-hidden='true'
              >
                <rect width='160' height='84' fill='#1e2c5c' />
                <circle
                  className='shin-mini-sun'
                  cx='80'
                  cy='46'
                  r='22'
                  fill='#d93a2b'
                />
                <path d='M80 42L150 90H10Z' fill='#5a78b8' />
                <path
                  d='M80 42L96 53L87 52L80 59L73 52L64 53Z'
                  fill='#fffdf7'
                />
              </svg>
            )}
          </div>
        ))}
        <div
          ref={packetRef}
          className='shin-packet'
          style={{ left: x, top: y }}
        >
          <span>{now.packet}</span>
        </div>
      </div>
      <div className='shin-say' aria-live='polite'>
        <i>{Math.min(step, steps.length - 1) + 1}</i>
        <p key={step}>
          <b>{now.title}</b>
          <span>{now.text}</span>
        </p>
        <div aria-hidden='true'>
          {steps.map((s, i) => (
            <u key={s.title} className={i <= step ? 'is-on' : ''} />
          ))}
        </div>
      </div>
    </div>
  )
}
