/**
 * Moves elements that exist both before and after a click.
 *
 * Elements are matched by `data-k`; `data-from="key"` makes a new element start
 * where another one was. Everything else that is new fades in.
 */
const DURATION = 420
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

interface Snapshot {
  rect: DOMRect
  color: string
  backgroundColor: string
  el: HTMLElement
}
export type Snapshots = Map<string, Snapshot>

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
let running: Animation[] = []

function play(
  el: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  running.push(el.animate(keyframes, { fill: 'backwards', ...options }))
}

/** Ends animations still running from the previous click. */
export function settle() {
  for (const animation of running) animation.cancel()
  running = []
}

export function snapshot(slide: HTMLElement): Snapshots {
  const found: Snapshots = new Map()
  if (reducedMotion.matches) return found
  for (const el of slide.querySelectorAll<HTMLElement>('[data-k]')) {
    const rect = el.getBoundingClientRect()
    const { color, backgroundColor, visibility } = getComputedStyle(el)
    // an element in a hidden frame or step isn't there as far as the audience knows
    if ((rect.width === 0 && rect.height === 0) || visibility === 'hidden')
      continue
    found.set(el.dataset.k as string, { rect, color, backgroundColor, el })
  }
  return found
}

const sourceOf = (el: HTMLElement, before: Snapshots) =>
  before.get(el.dataset.k ?? '') ?? before.get(el.dataset.from ?? '')

export function sharesKeys(slide: HTMLElement, before: Snapshots) {
  return Array.from(slide.querySelectorAll<HTMLElement>('[data-k]')).some(el =>
    sourceOf(el, before),
  )
}

function move(el: HTMLElement, source: Snapshot, scale: number) {
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  const { color, backgroundColor } = getComputedStyle(el)
  const x = (source.rect.left - rect.left) / scale
  const y = (source.rect.top - rect.top) / scale
  // text keeps its proportions; only boxes may stretch
  const sy = source.rect.height / rect.height
  const sx = el.dataset.morph === 'box' ? source.rect.width / rect.width : sy
  play(
    el,
    [
      {
        transformOrigin: '0 0',
        transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})`,
        color: source.color,
        backgroundColor: source.backgroundColor,
      },
      { transformOrigin: '0 0', transform: 'none', color, backgroundColor },
    ],
    { duration: DURATION, easing: EASE, delay: Number(el.dataset.delay ?? 0) },
  )
}

function fadeIn(el: HTMLElement) {
  play(el, [{ opacity: 0 }, { opacity: 1 }], {
    duration: 240,
    delay: 110 + Number(el.dataset.delay ?? 0),
    easing: 'ease-out',
  })
}

/** A keyed element carries its children along, so the walk stops there. */
function enter(root: HTMLElement, before: Snapshots, scale: number) {
  const source = sourceOf(root, before)
  // <astro-island> has no box of its own, so there is nothing to animate on it
  const isWrapper = root.localName === 'astro-island'
  if (source) move(root, source, scale)
  else if (
    isWrapper ||
    (root.dataset.k === undefined && root.querySelector('[data-k]'))
  ) {
    for (const child of root.children)
      enter(child as HTMLElement, before, scale)
  } else fadeIn(root)
}

/** From one slide to another. */
export function morphSlides(
  from: HTMLElement,
  to: HTMLElement,
  before: Snapshots,
  scale: number,
) {
  for (const child of to.children) enter(child as HTMLElement, before, scale)
  // the old slide fades out on top, minus whatever has moved to the new one
  play(
    from,
    [
      { opacity: 1, visibility: 'visible' },
      { opacity: 0, visibility: 'visible' },
    ],
    { duration: 150 },
  )
  const moved = new Set(
    Array.from(
      to.querySelectorAll<HTMLElement>('[data-k]'),
      el => el.dataset.k,
    ),
  )
  for (const [key, { el }] of before) {
    if (moved.has(key))
      play(el, [{ opacity: 0 }, { opacity: 0 }], { duration: 150 })
  }
}

/** From one step to the next within a slide. */
export function morphStep(
  slide: HTMLElement,
  appeared: HTMLElement[],
  before: Snapshots,
  scale: number,
) {
  if (reducedMotion.matches) return
  const isNew = (el: Element) => appeared.some(root => root.contains(el))
  for (const root of appeared) {
    // a part nested in another new part is covered by the outer one
    if (!appeared.some(other => other !== root && other.contains(root)))
      enter(root, before, scale)
  }
  // what stayed on screen may have been pushed around by what appeared
  for (const source of before.values()) {
    const { el, rect } = source
    if (isNew(el) || el.parentElement?.closest('[data-k]')) continue
    const now = el.getBoundingClientRect()
    if (now.width === 0) continue
    if (Math.abs(now.left - rect.left) + Math.abs(now.top - rect.top) > 1) {
      move(el, source, scale)
    }
  }
}
