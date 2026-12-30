import { useEffect, useRef, useState } from 'react'
import { useDeckStep } from '../useDeckStep'
import './demo.css'

const LOG_SIZE = 24

/** A live token bucket: the audience can ask "what if" and see it happen. */
export default function TokenBucket() {
  const { ref, active } = useDeckStep<HTMLDivElement>()
  const [capacity, setCapacity] = useState(8)
  const [rate, setRate] = useState(2)
  const [tokens, setTokens] = useState(8)
  const [log, setLog] = useState<{ id: number; ok: boolean }[]>([])
  const nextId = useRef(0)

  useEffect(() => {
    // nothing runs while another slide is on screen
    if (!active) return
    let last = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      const elapsed = (now - last) / 1000
      last = now
      setTokens(current => Math.min(capacity, current + rate * elapsed))
    }, 50)
    return () => window.clearInterval(timer)
  }, [active, capacity, rate])

  const send = (count: number) => {
    const allowed = Math.min(count, Math.floor(tokens))
    const results = Array.from({ length: count }, (_, i) => ({
      id: nextId.current++,
      ok: i < allowed,
    }))
    setTokens(tokens - allowed)
    setLog(current => [...current, ...results].slice(-LOG_SIZE))
  }

  return (
    <div ref={ref} data-interactive className='demo-bucket'>
      <div className='demo-controls'>
        <label>
          容量 <output>{capacity}</output>
          <input
            type='range'
            min={1}
            max={16}
            value={capacity}
            onChange={e => setCapacity(Number(e.target.value))}
          />
        </label>
        <label>
          補充 <output>{rate} 個/秒</output>
          <input
            type='range'
            min={0}
            max={10}
            value={rate}
            onChange={e => setRate(Number(e.target.value))}
          />
        </label>
        <div className='demo-buttons'>
          <button type='button' onClick={() => send(1)}>
            1 リクエスト
          </button>
          <button type='button' onClick={() => send(5)}>
            5 連続
          </button>
        </div>
      </div>
      <div>
        <div className='demo-tokens' aria-label='残りトークン'>
          {Array.from({ length: capacity }, (_, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: slots have no identity
              key={i}
              className={i < Math.floor(tokens) ? 'is-full' : ''}
            />
          ))}
        </div>
        <div className='demo-log' aria-label='結果'>
          {log.map(({ id, ok }) => (
            <span key={id} className={ok ? 'is-ok' : ''}>
              {ok ? '200' : '429'}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
