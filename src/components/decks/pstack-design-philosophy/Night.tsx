import { useEffect, useState } from 'react'
import { useDeckStep } from '@deck/useDeckStep'

const PLACES = [
  '完了条件を見る',
  '最小の変更',
  '本物で確かめる',
  '残すか捨てる',
  '記録を 1 行',
]
// callers of the old parser that are left after each round; a repeat is a round that failed
const LEFT = [12, 9, 9, 6, 4, 4, 2, 0]
const TICKS = (LEFT.length - 1) * PLACES.length

/** The overnight loop, running by itself while the slide is shown. */
export default function Night() {
  const { ref, active } = useDeckStep<HTMLDivElement>()
  const [tick, setTick] = useState(TICKS)

  useEffect(() => {
    if (!active) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setTick(0)
    const id = setInterval(() => setTick(t => (t >= TICKS ? t : t + 1)), 520)
    return () => {
      clearInterval(id)
      setTick(TICKS)
    }
  }, [active])

  const round = Math.floor(tick / PLACES.length)
  const place = tick % PLACES.length
  const done = tick >= TICKS
  // the count moves when the change is kept, at the fourth place
  const rows = LEFT.slice(1, 1 + round + (place === 4 ? 1 : 0))
  const left = rows.length ? rows[rows.length - 1] : LEFT[0]
  return (
    <div ref={ref} className='kit-night'>
      <div className='kit-ring'>
        {PLACES.map((p, i) => {
          const a = (i / PLACES.length) * Math.PI * 2 - Math.PI / 2
          return (
            <span
              key={p}
              className={(done ? i === 0 : i === place) ? 'is-now' : ''}
              style={{
                left: 270 + Math.cos(a) * 180,
                top: 176 + Math.sin(a) * 146,
              }}
            >
              {p}
            </span>
          )
        })}
        <div>
          <small>古い呼び出しの残り</small>
          <b>{left}</b>
          <em>{done ? '完了。ここで止まる' : `${round + 1} 周目`}</em>
        </div>
      </div>
      <ol className='kit-log'>
        {rows.map((n, i) => {
          const kept = n < LEFT[i]
          return (
            <li key={`${i}-${n}`} className={kept ? '' : 'is-thrown'}>
              <span>{i + 1}</span>
              {kept ? `${LEFT[i]} → ${n}　commit` : '進まなかった　捨てる'}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
