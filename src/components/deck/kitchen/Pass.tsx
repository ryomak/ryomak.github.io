import { useLayoutEffect, useRef } from 'react'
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
  steps: Step[]
}

const H = 96
// The effect only measures and animates, so the server has nothing to do.
const useClientLayoutEffect =
  typeof window === 'undefined' ? () => {} : useLayoutEffect

/** People and things in the kitchen, and one dish that is handed on per click. */
export default function Pass({ height, nodes, links = [], steps }: Props) {
  const { ref, step, active } = useDeckStep<HTMLDivElement>()
  const dishRef = useRef<HTMLDivElement>(null)
  const last = useRef<{ x: number; y: number }>()
  const index = Math.min(step, steps.length - 1)
  const now = steps[index]
  const lit = [now.to].flat()
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]))
  const target = byId[lit[0]]
  const x = target.x + target.w / 2
  const y = target.y + (target.h ?? H) + 2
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
  }, [x, y, active])

  return (
    <div ref={ref} data-steps={steps.length - 1} data-station={now.station}>
      <div className='kit-board' style={{ height }}>
        <svg
          viewBox={`0 0 1128 ${height}`}
          style={{ height }}
          aria-hidden='true'
        >
          {links.map(([a, b]) => {
            const [p, q] = [byId[a], byId[b]]
            return (
              <line
                key={a + b}
                className={seen.has(a) && seen.has(b) ? 'is-seen' : ''}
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
              'kit-node',
              `is-${n.tone ?? 'steel'}`,
              lit.includes(n.id) && 'is-now',
              !seen.has(n.id) && 'is-later',
              n.mono && 'is-mono',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{ left: n.x, top: n.y, width: n.w, height: n.h ?? H }}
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
