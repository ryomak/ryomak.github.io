import Flow, { type FlowProps } from '../../parts/Flow'

/** A gift envelope hops from box to box. The icon `picture` is a little sunrise. */
export default function ShinshunFlow(props: FlowProps) {
  return (
    <Flow
      {...props}
      picture={node => (
        <svg
          className={`shin-picture ${node.icon === 'sunrise' ? 'is-drawing' : ''}`}
          viewBox='0 0 160 84'
          aria-hidden='true'
        >
          <rect width='160' height='84' fill='#1e2c5c' />
          <circle className='shin-mini-sun' cx='80' cy='46' r='22' fill='#d93a2b' />
          <path d='M80 42L150 90H10Z' fill='#5a78b8' />
          <path
            d='M80 42L96 53L87 52L80 59L73 52L64 53Z'
            fill='#fffdf7'
          />
        </svg>
      )}
      move={(envelope, from, to) => {
        const [x, y] = [from.x - to.x, from.y - to.y]
        return envelope.animate(
          [
            {
              translate: `${x}px ${y}px`,
              easing: 'cubic-bezier(.3,0,.6,1)',
            },
            {
              translate: `${x / 2}px ${y / 2 - 52}px`,
              easing: 'cubic-bezier(.4,0,.5,1)',
            },
            { translate: '0 0' },
          ],
          { duration: 760 },
        )
      }}
    />
  )
}
