import Flow, { type Box, type FlowProps } from '../../parts/Flow'

/** A slack noodle between two boxes. */
const noodle = (a: Box, b: Box) => {
  const [px, py] = [a.x + a.w / 2, a.y + a.h / 2]
  const [qx, qy] = [b.x + b.w / 2, b.y + b.h / 2]
  const [dx, dy] = [(qx - px) / 2, (qy - py) / 2]
  return Math.abs(dx) > Math.abs(dy)
    ? `M${px} ${py}C${px + dx} ${py + 14} ${qx - dx} ${qy + 14} ${qx} ${qy}`
    : `M${px} ${py}C${px + 14} ${py + dy} ${qx + 14} ${qy - dy} ${qx} ${qy}`
}

/** Boxes joined by noodles, and an order ticket that slides along one per click. */
export default function RamenFlow(props: FlowProps) {
  return (
    <Flow
      {...props}
      link={noodle}
      move={(ticket, from, to, d) => {
        const path = document.createElementNS(
          'http://www.w3.org/2000/svg',
          'path',
        )
        path.setAttribute('d', d)
        const length = path.getTotalLength()
        const frames = Array.from({ length: 15 }, (_, i) => {
          const t = i / 14
          const on = path.getPointAtLength(length * t)
          // starts and ends under the boxes, and rides the noodle in between
          const ride = Math.sin(Math.PI * t)
          const x = from.x + (to.x - from.x) * t
          const y = from.y + (to.y - from.y) * t
          return {
            translate: `${x + (on.x - x) * ride - to.x}px ${
              y + (on.y - y) * ride - to.y
            }px`,
          }
        })
        return ticket.animate(frames, {
          duration: 720,
          easing: 'cubic-bezier(.4,0,.2,1)',
        })
      }}
    />
  )
}
