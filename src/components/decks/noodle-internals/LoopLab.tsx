import { useEffect, useState } from 'react'
import { useDeckStep } from '@deck/useDeckStep'
import {
  type Mode,
  type Order,
  approve,
  closed,
  curse,
  open,
  places,
  reorder,
  turn,
} from './shop'

const SAY = {
  pending: '待ち',
  active: '作業中',
  review: '人の確認待ち',
  merging: 'マージ待ち',
  done: '済み',
  failed: '失敗',
}
const TOTAL = { execute: 9, quality: 3 }

/** Noodle's loop to play with: change the mode and the number of cooks while it turns. */
export default function LoopLab() {
  const { ref, active } = useDeckStep<HTMLDivElement>()
  const [shop, setShop] = useState(open)
  const [mode, setMode] = useState<Mode>('auto')
  const [limit, setLimit] = useState(2)
  const [running, setRunning] = useState(false)
  const over = closed(shop)

  useEffect(() => {
    if (!active || !running || over) return
    const id = setInterval(() => setShop(s => turn(s, mode, limit)), 620)
    return () => clearInterval(id)
  }, [active, running, over, mode, limit])

  const full = places(shop) >= limit
  const reviews = shop.orders.filter(o =>
    o.stages.some(s => s.status === 'review'),
  ).length
  const act = (o: Order) => {
    if (o.stages.some(s => s.status === 'review'))
      return (
        <button type='button' onClick={() => setShop(s => approve(s, o.id))}>
          マージする
        </button>
      )
    if (o.stages.some(s => s.status === 'failed'))
      return (
        <button type='button' onClick={() => setShop(s => reorder(s, o.id))}>
          再実行する
        </button>
      )
    return null
  }

  return (
    <div ref={ref} data-interactive className='ramen-lab'>
      <div className='ramen-lab-tools'>
        <button
          type='button'
          className='is-main'
          onClick={() => {
            if (over) setShop(open())
            setRunning(over || !running)
          }}
        >
          {over ? 'もう一度' : running ? '止める' : 'noodle start'}
        </button>
        <fieldset>
          <legend>mode</legend>
          {(['auto', 'supervised'] as const).map(m => (
            <label key={m}>
              <input
                type='radio'
                name='ramen-mode'
                checked={mode === m}
                onChange={() => setMode(m)}
              />
              <span>{m}</span>
            </label>
          ))}
        </fieldset>
        <label className='ramen-lab-limit'>
          max_concurrency <b>{limit}</b>
          <input
            type='range'
            min={1}
            max={4}
            value={limit}
            onChange={e => setLimit(Number(e.target.value))}
          />
        </label>
        <button type='button' disabled={over} onClick={() => setShop(curse)}>
          次の order を失敗させる
        </button>
      </div>
      <div className='ramen-lab-orders'>
        {shop.orders.map(o => (
          <div key={o.id} className={o.cursed ? 'is-cursed' : ''}>
            <b>#{o.id}</b>
            <span>{o.title}</span>
            {o.stages.map(s => (
              <div key={s.name} className={`ramen-chip is-${s.status}`}>
                <i
                  style={{
                    scale: `${
                      s.status === 'pending'
                        ? 0
                        : s.status === 'active'
                          ? Math.max(0.08, 1 - s.left / TOTAL[s.name])
                          : 1
                    } 1`,
                  }}
                />
                <code>{s.name}</code>
                <em>{SAY[s.status]}</em>
              </div>
            ))}
            {act(o)}
          </div>
        ))}
      </div>
      <div className='ramen-lab-foot'>
        <p aria-live='polite'>
          {over
            ? '全部の order が終わりました。'
            : mode === 'supervised' && full && reviews === places(shop)
              ? '同時実行の枠が、全部確認待ちで埋まりました。人がマージするまで、次の stage は始まりません。'
              : `使っている枠は ${places(shop)} / ${limit}。main へのマージは ${
                  shop.merged
                }。`}
        </p>
        <ol>
          {shop.log.slice(-3).map((l, i) => (
            <li key={`${i}${l}`}>{l}</li>
          ))}
        </ol>
      </div>
    </div>
  )
}
