import { useState } from 'react'
import { useDeckStep } from '../useDeckStep'

const PER_PURCHASE = 5000
const TOTAL = 10000
const ITEMS = [
  { icon: '🧱', name: 'つみき', shop: 'もみの木トイ', price: 4000 },
  { icon: '🎵', name: 'オルゴール', shop: 'こぐま商店', price: 4500 },
  { icon: '📚', name: 'えほん', shop: 'ゆきの本屋', price: 3000 },
  { icon: '🤖', name: '巨大ロボ', shop: 'もみの木トイ', price: 8000 },
  { icon: '🧦', name: 'なぞの靴下', shop: 'きつね屋', price: 1000 },
]
const ALLOWED = ['もみの木トイ', 'こぐま商店', 'ゆきの本屋']
const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`

interface Line {
  id: number
  name: string
  ok: boolean
  reason: string
}

/**
 * Why a signature alone can't hold a cumulative budget: the same purchases with
 * and without state shared between the shops. A model for the talk, not an API
 * from the draft (which defines none).
 */
export default function OtsukaiLedger() {
  const { ref } = useDeckStep<HTMLDivElement>()
  const [shared, setShared] = useState(false)
  const [revoked, setRevoked] = useState(false)
  const [spent, setSpent] = useState(0)
  const [log, setLog] = useState<Line[]>([])

  const reset = () => {
    setSpent(0)
    setLog([])
    setRevoked(false)
  }

  const buy = ({ name, shop, price }: (typeof ITEMS)[number]) => {
    let reason = ''
    if (!ALLOWED.includes(shop)) reason = '許可した店ではない'
    else if (price > PER_PURCHASE) reason = '1回の上限をこえる'
    // the two below need to know what happened elsewhere
    else if (shared && revoked) reason = '取り消し済み'
    else if (shared && spent + price > TOTAL)
      reason = `残り ${yen(TOTAL - spent)}`
    const ok = reason === ''
    if (ok) setSpent(spent + price)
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

  const over = spent > TOTAL
  const broken = over || (revoked && !shared && log[0]?.ok)

  return (
    <div ref={ref} data-interactive className='kami-ledger'>
      <div className='kami-ledger-side'>
        <p className='kami-ledger-rule'>
          <b>サンタが署名した約束</b>
          1回 {yen(PER_PURCHASE)} / 合計 {yen(TOTAL)} / 許可した3店だけ
        </p>
        <div className='kami-ledger-items'>
          {ITEMS.map(item => (
            <button type='button' key={item.name} onClick={() => buy(item)}>
              <i>{item.icon}</i>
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
            共有の台帳 {shared ? 'あり' : 'なし'}
          </button>
          <button
            type='button'
            disabled={revoked}
            onClick={() => setRevoked(true)}
          >
            {revoked ? '取り消した' : '約束を取り消す'}
          </button>
          <button type='button' onClick={reset}>
            最初から
          </button>
        </div>
        <div className={`kami-meter${over ? ' is-over' : ''}`}>
          <i style={{ transform: `scaleX(${Math.min(spent / TOTAL, 1)})` }} />
          <span>
            つかった合計 {yen(spent)} / {yen(TOTAL)}
          </span>
        </div>
        <ul className='kami-ledger-log' aria-live='polite'>
          {log.length === 0 && (
            <li className='is-empty'>品物を押して、おつかいを頼む</li>
          )}
          {log.map(line => (
            <li key={line.id} className={line.ok ? 'is-ok' : 'is-ng'}>
              <b>{line.ok ? '買えた' : 'とめた'}</b>
              {line.name}
              <small>{line.reason}</small>
            </li>
          ))}
        </ul>
        <p className={`kami-ledger-verdict${broken ? ' is-broken' : ''}`}>
          {broken
            ? 'どの店でも署名は正しいのに、約束は破れた'
            : shared
              ? '合計と取り消しを、どの店からも確かめられる'
              : '各店が見られるのは、署名された約束と自分の注文だけ'}
        </p>
      </div>
    </div>
  )
}
