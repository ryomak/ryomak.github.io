/**
 * A small model of Noodle's loop, for LoopLab. It follows the rules read from
 * the code at 82d2921: one stage per order at a time, orders side by side up
 * to max_concurrency, merges one at a time, and no automatic retry.
 */
export type Mode = 'auto' | 'supervised'
export type Status =
  | 'pending'
  | 'active'
  | 'review'
  | 'merging'
  | 'done'
  | 'failed'
export interface Stage {
  name: 'execute' | 'quality'
  status: Status
  /** ticks of work left */
  left: number
}
export interface Order {
  id: string
  title: string
  stages: Stage[]
  /** fails at the end of its first stage */
  cursed?: boolean
}
export interface Shop {
  orders: Order[]
  merged: number
  log: string[]
}

const COOK = { execute: 5, quality: 3 }
const TITLES = [
  'ログイン切れを直す',
  '検索を速くする',
  'README を直す',
  '色の設定を足す',
  '古い API を消す',
]
const fresh = (i: number): Order => ({
  id: String(i + 1),
  title: TITLES[i],
  cursed: false,
  stages: (['execute', 'quality'] as const).map(name => ({
    name,
    status: 'pending',
    // orders of different sizes, so that they don't finish together
    left: COOK[name] + (name === 'execute' ? (i * 2) % 5 : 0),
  })),
})

export const open = (): Shop => ({
  orders: TITLES.map((_, i) => fresh(i)),
  merged: 0,
  log: ['orders-next promoted'],
})

const BUSY: Status[] = ['active', 'review', 'merging']
const has = (o: Order, ...s: Status[]) =>
  o.stages.some(x => s.includes(x.status))
/** Reviews that wait for a person also take a place, as in PlanDispatches. */
export const places = (shop: Shop) =>
  shop.orders.filter(o => has(o, ...BUSY)).length

const edit = (
  shop: Shop,
  id: string,
  change: (o: Order) => void,
  line?: string,
): Shop => {
  const orders = shop.orders.map(o => {
    if (o.id !== id) return o
    const copy = { ...o, stages: o.stages.map(s => ({ ...s })) }
    change(copy)
    return copy
  })
  return {
    ...shop,
    orders,
    log: line ? [...shop.log, line].slice(-5) : shop.log,
  }
}

export const approve = (shop: Shop, id: string) =>
  edit(
    shop,
    id,
    o => {
      const stage = o.stages.find(s => s.status === 'review')
      if (stage) stage.status = 'merging'
    },
    `control: merge #${id}`,
  )

export const curse = (shop: Shop) => {
  const next = shop.orders.find(
    o => !o.cursed && ['pending', 'active'].includes(o.stages[0].status),
  )
  return next
    ? edit(shop, next.id, o => {
        o.cursed = true
      })
    : shop
}

/** What a scheduler may do about a failure: order it again under the same id. */
export const reorder = (shop: Shop, id: string) =>
  edit(
    shop,
    id,
    o => Object.assign(o, fresh(Number(id) - 1)),
    `orders-next promoted: #${id}`,
  )

/** One turn of the loop: finish, merge one, then hand out what fits. */
export function turn(shop: Shop, mode: Mode, limit: number): Shop {
  let next = shop
  const merging = next.orders.find(o => has(o, 'merging'))
  if (merging) {
    next = edit(
      next,
      merging.id,
      o => {
        const stage = o.stages.find(s => s.status === 'merging')
        if (stage) stage.status = 'done'
      },
      `cook merged: #${merging.id}`,
    )
    next = { ...next, merged: next.merged + 1 }
  }
  for (const { id, stages, cursed } of next.orders) {
    const cooking = stages.find(s => s.status === 'active')
    if (!cooking) continue
    const done = cooking.left <= 1
    // quality only reads, so there is nothing to merge or to approve
    const after: Status = cursed
      ? 'failed'
      : cooking.name === 'quality'
        ? 'done'
        : mode === 'auto'
          ? 'merging'
          : 'review'
    const line = {
      failed: `stage.failed: #${id}`,
      done: `order.completed: #${id}`,
      merging: `cook queued for merge: #${id}`,
      review: `parked for review: #${id}`,
    }
    next = edit(
      next,
      id,
      o => {
        const stage = o.stages.find(s => s.status === 'active')
        if (!stage) return
        stage.left--
        if (done) stage.status = after
      },
      done ? line[after as keyof typeof line] : undefined,
    )
  }
  for (const o of next.orders) {
    if (places(next) >= limit) break
    if (has(o, 'failed', ...BUSY) || !has(o, 'pending')) continue
    const stage = o.stages.find(s => s.status === 'pending')
    next = edit(
      next,
      o.id,
      x => {
        const first = x.stages.find(s => s.status === 'pending')
        if (first) first.status = 'active'
      },
      `cook dispatched: #${o.id} ${stage?.name}`,
    )
  }
  return next
}

export const closed = (shop: Shop) =>
  shop.orders.every(o => o.stages.every(s => s.status === 'done'))
