/**
 * Clicks inside one slide.
 *
 *   data-step   hidden until its click, then stays (its space is reserved)
 *   data-frame  laid out only during its own clicks, replacing the previous one
 *   data-steps  a component that needs this many clicks for itself
 *
 * A value is a click number ("2") or a range ("2-3"); an empty one follows on
 * from the element before it.
 */
interface Part {
  el: HTMLElement
  from: number
  to: number
}

export interface SlideSteps {
  /** clicks spent on this slide before the deck moves on */
  last: number
  readonly current: number
  /** Shows the state after `step` clicks. Returns the parts that just appeared. */
  set(step: number): HTMLElement[]
}

export function createSlideSteps(slide: HTMLElement): SlideSteps {
  const parts: Part[] = []
  const lastFrame = new Map<Element | null, Part>()
  let cursor = 0
  let last = 0

  for (const el of slide.querySelectorAll<HTMLElement>(
    '[data-step], [data-frame], [data-steps]',
  )) {
    if (el.dataset.steps !== undefined)
      last = Math.max(last, Number(el.dataset.steps) || 0)

    const isFrame = el.dataset.frame !== undefined
    const value = isFrame ? el.dataset.frame : el.dataset.step
    if (value === undefined) continue

    const [, start, dash, end] = value.match(/^(\d+)(-)?(\d+)?$/) ?? []
    const previous = isFrame ? lastFrame.get(el.parentElement) : undefined
    const from = start
      ? Number(start)
      : isFrame && !previous
        ? cursor
        : cursor + 1
    // a frame is replaced by the next one, so until then it has no end
    const to = end
      ? Number(end)
      : start && !dash && isFrame
        ? from
        : Number.POSITIVE_INFINITY
    const part = { el, from, to }

    if (previous && previous.to === Number.POSITIVE_INFINITY)
      previous.to = from - 1
    if (isFrame) lastFrame.set(el.parentElement, part)
    parts.push(part)
    cursor = Math.max(cursor, from)
    last = Math.max(last, from, end ? to : 0)
  }

  let current = 0
  const set = (step: number) => {
    current = Math.min(Math.max(step, 0), last)
    slide.dataset.currentStep = String(current)
    const appeared: HTMLElement[] = []
    for (const { el, from, to } of parts) {
      const visible = current >= from && current <= to
      if (visible && el.classList.contains('is-off')) appeared.push(el)
      el.classList.toggle('is-off', !visible)
    }
    return appeared
  }
  set(0)

  return {
    last,
    get current() {
      return current
    },
    set,
  }
}
