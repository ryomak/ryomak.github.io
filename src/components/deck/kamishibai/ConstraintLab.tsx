import { useState } from 'react'
import { useDeckStep } from '../useDeckStep'

const PER_PURCHASE = 5000
const TOTAL = 10000
const TIMES = 3
const ITEMS = [
  { name: '注文 1', shop: 'Merchant A', price: 4000 },
  { name: '注文 2', shop: 'Merchant B', price: 4500 },
  { name: '注文 3', shop: 'Merchant C', price: 3000 },
  { name: '注文 4', shop: 'Merchant A', price: 8000 },
  { name: '注文 5', shop: 'Merchant X', price: 1000 },
  { name: '注文 6', shop: 'Merchant B', price: 500 },
]
const ALLOWED = ['Merchant A', 'Merchant B', 'Merchant C']
const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`

interface Line {
  id: number
  name: string
  ok: boolean
  reason: string
}

/**
 * Why a signature alone can't hold a cumulative budget: the same orders with
 * and without the payment network's record. A model for the talk, after the
 * constraint types of Verifiable Intent v0.1.
 */
export default function ConstraintLab() {
  const { ref } = useDeckStep<HTMLDivElement>()
  const [shared, setShared] = useState(false)
  const [count, setCount] = useState(0)
  const [spent, setSpent] = useState(0)
  const [log, setLog] = useState<Line[]>([])

  const reset = () => {
    setSpent(0)
    setLog([])
    setCount(0)
  }

  const buy = ({ name, shop, price }: (typeof ITEMS)[number]) => {
    let reason = ''
    if (!ALLOWED.includes(shop)) reason = 'allowed_payees にない'
    else if (price > PER_PURCHASE) reason = 'amount_range の上限超え'
    // the two below need to know what happened elsewhere
    else if (shared && count >= TIMES) reason = `${TIMES} 回を使い切った`
    else if (shared && spent + price > TOTAL)
      reason = `budget の残り ${yen(TOTAL - spent)}`
    const ok = reason === ''
    if (ok) {
      setSpent(spent + price)
      setCount(count + 1)
    }
    setLog(current =>
      [
        {
          id: (current[0]?.id ?? 0) + 1,
          name,
          ok,
          reason: reason || yen(price),
        },
        ...current,
      ].slice(0, 4),
    )
  }

  const broken = spent > TOTAL || count > TIMES

  return (
    <div ref={ref} data-interactive className='kami-ledger'>
      <div className='kami-ledger-side'>
        <p className='kami-ledger-rule'>
          <b>L2 の Payment Mandate に入れた制約</b>
          {`1 回 ${yen(PER_PURCHASE)}、累計 ${yen(
            TOTAL,
          )}、${TIMES} 回、相手は A / B / C`}
        </p>
        <div className='kami-ledger-items'>
          {ITEMS.map(item => (
            <button type='button' key={item.name} onClick={() => buy(item)}>
              <span>
                {item.name}
                <small>{item.shop}</small>
              </span>
              <b>{yen(item.price)}</b>
            </button>
          ))}
        </div>
      </div>
      <div className='kami-ledger-side'>
        <div className='kami-ledger-tools'>
          <button
            type='button'
            aria-pressed={shared}
            className='is-switch'
            onClick={() => {
              setShared(!shared)
              reset()
            }}
          >
            決済網の記録 {shared ? 'あり' : 'なし'}
          </button>
          <button type='button' onClick={reset}>
            最初から
          </button>
        </div>
        <div className={`kami-meter${broken ? ' is-over' : ''}`}>
          <i style={{ transform: `scaleX(${Math.min(spent / TOTAL, 1)})` }} />
          <span>
            累計 {yen(spent)} / {yen(TOTAL)}、{count} 回
          </span>
        </div>
        <ul className='kami-ledger-log' aria-live='polite'>
          {log.length === 0 && (
            <li className='is-empty'>注文を押すと、制約に照らして判定します</li>
          )}
          {log.map(line => (
            <li key={line.id} className={line.ok ? 'is-ok' : 'is-ng'}>
              <b>{line.ok ? '適合' : '不適合'}</b>
              {line.name}
              <small>{line.reason}</small>
            </li>
          ))}
        </ul>
        <p className={`kami-ledger-verdict${broken ? ' is-broken' : ''}`}>
          {broken
            ? '署名は正しいまま、本人が決めた範囲を外れた'
            : shared
              ? '累計と回数まで判定できる'
              : '1 件だけで分かる制約しか判定できない'}
        </p>
      </div>
    </div>
  )
}
