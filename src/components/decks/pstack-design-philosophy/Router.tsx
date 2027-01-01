import { useState } from 'react'

interface Order {
  order: string
  playbook: string
  file: string
  why: string
  steps: string[]
}

/** Press an order, and the playbook it is matched to opens. */
export default function Router({ orders }: { orders: Order[] }) {
  const [at, setAt] = useState(0)
  const now = orders[at]
  return (
    <div className='kit-router' data-interactive>
      <div className='kit-orders'>
        {orders.map((o, i) => (
          <button
            key={o.file}
            type='button'
            aria-pressed={i === at}
            onClick={() => setAt(i)}
          >
            {o.order}
          </button>
        ))}
      </div>
      <div className='kit-open' key={at} aria-live='polite'>
        <b>{now.playbook}</b>
        <code>{now.file}</code>
        <p>{now.why}</p>
        <ol>
          {now.steps.map(s => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
    </div>
  )
}
