import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useDeckStep } from '../useDeckStep'

export type Tone = 'yellow' | 'green' | 'red' | 'blue' | 'gray'
export interface FlowNode {
  id: string
  /** left, top and width on a board that is 1128 wide */
  x: number
  y: number
  w: number
  h?: number
  title: string
  text?: string
  /** the title is code */
  mono?: boolean
  tone?: Tone
  /** a picture that the theme has */
  icon?: string
}
interface Zone {
  x: number
  /** the whole height of the board when left out */
  y?: number
  w: number
  h?: number
  name?: string
  tone?: Tone
  /** marks what the main agent or a subagent does, and lights the tag of whoever is working */
  who?: 'main' | 'sub'
}
export interface FlowStep {
  /** the node that the packet goes to; the others in a list light up with it */
  to: string | string[]
  /** what is written on the packet */
  packet: string
  title: string
  text: string
  /** stop of the deck's track that this step has reached */
  at?: number
  /** the packet doesn't come along a link */
  jump?: boolean
  /** nodes that exist only from this step on */
  add?: string[]
  /** nodes that are struck out from this step on */
  out?: string[]
}
export interface FlowProps {
  height: number
  nodes: FlowNode[]
  links?: [string, string][]
  zones?: Zone[]
  steps: FlowStep[]
}
interface Point {
  x: number
  y: number
}
export interface Box extends Point {
  w: number
  h: number
}
/** What a theme can change; the rest of the look is CSS. */
export interface FlowLook {
  nodeHeight?: number
  /** the line between two boxes, as an SVG path */
  link?: (a: Box, b: Box) => string
  /** moves the packet from `from` to where it now is */
  move?: (packet: HTMLElement, from: Point, to: Point, path: string) => Animation
  picture?: (node: FlowNode) => ReactNode
}

const W = 1128
const TURNED_W = 640
const UPRIGHT = 'screen and (max-width: 768px) and (orientation: portrait)'
const NAMES = { main: 'メイン', sub: 'サブエージェント' }

const centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
/** where the packet hangs on a box */
const hook = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h + 3 })
const straight = (a: Box, b: Box) => {
  const [p, q] = [centre(a), centre(b)]
  return `M${p.x} ${p.y}L${q.x} ${q.y}`
}
const slide: FlowLook['move'] = (packet, from, to) =>
  packet.animate(
    [
      { translate: `${from.x - to.x}px ${from.y - to.y}px` },
      { translate: '0 0' },
    ],
    { duration: 680, easing: 'cubic-bezier(.5,0,.2,1)' },
  )

/** The board turned for an upright phone: left to right becomes top to bottom. */
function turn(boxes: Record<string, Box>, height: number, turnedHeight: number) {
  const entries = Object.entries(boxes)
  const at = entries.map(([, b]) => ({
    x: (centre(b).y * TURNED_W) / height,
    y: (centre(b).x * turnedHeight) / W,
    h: Math.min(b.h, 124),
  }))
  // as wide as the neighbours on the same height allow
  const widths = at.map((a, i) =>
    Math.min(
      2 * (a.x - 14),
      2 * (TURNED_W - 14 - a.x),
      ...at.map((o, j) =>
        j !== i && Math.abs(o.y - a.y) < a.h ? Math.abs(o.x - a.x) - 16 : 290,
      ),
    ),
  )
  return Object.fromEntries(
    entries.map(([id], i) => {
      const { x, y, h } = at[i]
      const w = Math.min(...widths.filter((_, j) => Math.abs(at[j].x - x) < 5))
      return [id, { x: x - w / 2, y: y - h / 2, w, h }]
    }),
  ) as Record<string, Box>
}

/** Height of the turned board, or 0 while the board lies flat. */
function useTurned() {
  const [turned, setTurned] = useState(0)
  useEffect(() => {
    const query = window.matchMedia(UPRIGHT)
    const update = () => {
      const room = (720 * window.innerHeight) / window.innerWidth - 650
      setTurned(query.matches ? Math.min(Math.max(room, 600), 880) : 0)
    }
    update()
    query.addEventListener('change', update)
    window.addEventListener('resize', update)
    return () => {
      query.removeEventListener('change', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return turned
}

// The effect only animates, so the server has nothing to do.
const useClientLayoutEffect =
  typeof window === 'undefined' ? () => {} : useLayoutEffect

const classes = (...names: unknown[]) => names.filter(Boolean).join(' ')

/** Boxes joined by lines, and a packet that goes to one of them per click. */
export default function Flow({
  height,
  nodes,
  links = [],
  zones = [],
  steps,
  nodeHeight = 84,
  link = straight,
  move = slide,
  picture,
}: FlowProps & FlowLook) {
  const { ref, step, active } = useDeckStep<HTMLDivElement>()
  const packet = useRef<HTMLDivElement>(null)
  const last = useRef<Box>()
  const turned = useTurned()

  const index = Math.min(step, steps.length - 1)
  const now = steps[index]
  const targets = steps.map(s => [s.to].flat())
  const flat = Object.fromEntries(
    nodes.map(({ id, x, y, w, h = nodeHeight }) => [id, { x, y, w, h }]),
  )
  const boxes = turned ? turn(flat, height, turned) : flat
  const width = turned ? TURNED_W : W
  const tall = turned || height
  const target = boxes[targets[index][0]]
  const { x, y } = hook(target)

  const reached = steps.slice(0, index + 1)
  const seen = new Set(targets.slice(0, index + 1).flat())
  const out = new Set(reached.flatMap(s => s.out ?? []))
  const added = new Set(reached.flatMap(s => s.add ?? []))
  const later = new Set(steps.flatMap(s => s.add ?? []))
  const hidden = (id: string) => later.has(id) && !added.has(id)
  /** the step at which each link was last travelled */
  const travelled = new Map(
    reached
      .slice(1)
      .flatMap((s, i) =>
        s.jump ? [] : [[`${targets[i][0]} ${targets[i + 1][0]}`, i + 1] as const],
      ),
  )
  const who = targets.map(([id]) => {
    const c = centre(flat[id])
    const zone = zones.find(
      ({ x, y = 0, w, h = height, who }) =>
        who && c.x > x && c.x < x + w && c.y > y && c.y < y + h,
    )
    return zone?.who ?? ''
  })

  useClientLayoutEffect(() => {
    last.current = undefined
  }, [turned])
  useClientLayoutEffect(() => {
    const from = last.current
    last.current = target
    if (!from || !active || !packet.current) return
    if (from.x === target.x && from.y === target.y) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const moving = move(packet.current, hook(from), { x, y }, link(from, target))
    return () => moving.cancel()
  }, [x, y, active])

  return (
    <div
      ref={ref}
      data-steps={steps.length - 1}
      data-now={now.at}
      data-turned={turned}
      data-who={who.some(Boolean) ? who.join('|') : undefined}
    >
      <div
        className={classes('deck-board', turned && 'is-upright')}
        style={{ width, height: tall }}
      >
        {zones.map(z => {
          const { x, y = 0, w, h = height } = z
          const [sx, sy] = [TURNED_W / height, turned / W]
          return (
            <div
              key={`${x} ${y}`}
              className={classes(
                'deck-zone',
                z.tone && `is-${z.tone}`,
                z.who && `is-${z.who}`,
              )}
              style={
                turned
                  ? { left: y * sx, top: x * sy, width: h * sx, height: w * sy }
                  : { left: x, top: y, width: w, height: h }
              }
            >
              <b>{z.name ?? (z.who && NAMES[z.who])}</b>
            </div>
          )
        })}
        <svg viewBox={`0 0 ${width} ${tall}`} aria-hidden='true'>
          {links
            .filter(ends => !ends.some(hidden))
            .map(([a, b]) => {
              const d = link(boxes[a], boxes[b])
              const nth = travelled.get(`${a} ${b}`)
              return (
                <g key={`${a} ${b}`}>
                  <path
                    className={classes(
                      'deck-link',
                      seen.has(a) && seen.has(b) && 'is-seen',
                    )}
                    d={d}
                  />
                  {nth !== undefined && (
                    <g
                      key={nth}
                      className={classes('deck-trail', nth === index && 'is-new')}
                    >
                      <path d={d} pathLength={1} />
                      <path d={d} pathLength={1} />
                    </g>
                  )}
                </g>
              )
            })}
        </svg>
        {nodes.map(n => {
          const b = boxes[n.id]
          return (
            <div
              key={n.id}
              className={classes(
                'deck-node',
                n.tone && `is-${n.tone}`,
                targets[index].includes(n.id) && 'is-now',
                !seen.has(n.id) && 'is-unseen',
                n.mono && 'is-mono',
                hidden(n.id) && 'is-later',
                out.has(n.id) && 'is-out',
              )}
              style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
            >
              {n.icon && picture?.(n)}
              <div>
                <b>{n.title}</b>
                {n.text && <small>{n.text}</small>}
              </div>
            </div>
          )
        })}
        <div ref={packet} className='deck-packet' style={{ left: x, top: y }}>
          <span>{now.packet}</span>
        </div>
      </div>
      <div className='deck-say' aria-live='polite'>
        <i>{index + 1}</i>
        <p key={index}>
          <b>{now.title}</b>
          <span>{now.text}</span>
        </p>
        <small
          style={{ '--n': index + 1, '--of': steps.length } as CSSProperties}
        >
          {index + 1} / {steps.length}
        </small>
      </div>
    </div>
  )
}
