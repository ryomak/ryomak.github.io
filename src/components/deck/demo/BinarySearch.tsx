import { useDeckStep } from '../useDeckStep'
import './demo.css'

const VALUES = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]

/** Every state of the search, so that a click can go backwards too. */
function trace(target: number) {
  const states: { lo: number; hi: number; mid?: number }[] = [
    { lo: 0, hi: VALUES.length - 1 },
  ]
  let lo = 0
  let hi = VALUES.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    states.push({ lo, hi, mid })
    if (VALUES[mid] === target) break
    if (VALUES[mid] < target) lo = mid + 1
    else hi = mid - 1
  }
  return states
}

export default function BinarySearch({ target = 23 }: { target?: number }) {
  const states = trace(target)
  const { ref, step } = useDeckStep<HTMLDivElement>()
  const { lo, hi, mid } = states[Math.min(step, states.length - 1)]

  let message = `${target} を探します`
  if (mid !== undefined) {
    const value = VALUES[mid]
    if (value === target) message = `${value} が見つかりました（${step} 回）`
    else
      message = `${value} は ${target} より${
        value < target ? '小さいので右' : '大きいので左'
      }半分へ`
  }

  return (
    <div ref={ref} data-steps={states.length - 1} className='demo-search'>
      <div className='demo-cells'>
        {VALUES.map((value, i) => {
          const found = i === mid && value === target
          const className = [
            'demo-cell',
            i < lo || i > hi ? 'is-out' : '',
            i === mid ? 'is-mid' : '',
            found ? 'is-found' : '',
          ].join(' ')
          return (
            <span key={value} className={className}>
              {value}
            </span>
          )
        })}
      </div>
      <p>{message}</p>
    </div>
  )
}
