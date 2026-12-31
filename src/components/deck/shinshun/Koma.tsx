import { forwardRef } from 'react'

/** A spinning top. `spinRef` turns the disc by hand; without it, CSS does. */
const Koma = forwardRef<SVGGElement, { className?: string }>(function Koma(
  { className = '' },
  spinRef,
) {
  return (
    <svg
      className={`shin-koma ${className}`}
      viewBox='0 0 100 104'
      aria-hidden='true'
    >
      <rect x='46' y='2' width='8' height='30' rx='4' fill='#1e2550' />
      <path
        d='M8 40C10 62 34 78 46 98Q50 104 54 98C66 78 90 62 92 40Z'
        fill='#d93a2b'
      />
      <path d='M17 57C25 68 35 76 41 86H59C65 76 75 68 83 57Z' fill='#f2b632' />
      <path d='M30 71C35 76 39 81 41 86H59C61 81 65 76 70 71Z' fill='#0b6b55' />
      <g transform='translate(50 40) scale(1 .34)'>
        <circle r='42' fill='#fffdf7' />
        <g ref={spinRef} className={spinRef ? undefined : 'shin-spin'}>
          <path
            d='M0 0L42 0A42 42 0 0 1 21 36.4ZM0 0L-21 36.4A42 42 0 0 1 -42 0ZM0 0L-21 -36.4A42 42 0 0 1 21 -36.4Z'
            fill='#d93a2b'
          />
        </g>
        <circle r='25' fill='#f2b632' />
        <circle r='14' fill='#1e2c5c' />
      </g>
      <rect x='46' y='2' width='8' height='36' rx='4' fill='#1e2550' />
    </svg>
  )
})
export default Koma
