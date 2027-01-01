/**
 * Keeps what stands around the slides in step with them: the track along the
 * top, the tags that say who is working, the text size on an upright phone, and
 * whatever a theme's Stage.astro asks for with onDeckState().
 */
export interface DeckState {
  slide: HTMLElement
  index: number
  total: number
  /** stops of the track that the slide is about */
  at: number[]
  /** the stop that a diagram has reached, if it says so */
  now?: number
}
type Listener = (state: DeckState) => void

export const UPRIGHT =
  'screen and (max-width: 768px) and (orientation: portrait)'
const listeners = new Set<Listener>()
let state: DeckState | undefined

/** Calls `listener` now and each time the slide or its step changes. */
export function onDeckState(listener: Listener) {
  listeners.add(listener)
  if (state) listener(state)
}

/** On an upright phone, makes the text as large as its page allows. */
function fit(slide: HTMLElement, upright: boolean) {
  const body = slide.querySelector<HTMLElement>('.deck-page-body')
  const box = body?.querySelector<HTMLElement>('.deck-fit')
  if (!body || !box) return
  box.style.zoom = ''
  if (!upright) return
  const wide = [
    ...box.querySelectorAll<HTMLElement>('.deck-board, table, pre'),
  ]
  const fits = (zoom: number) => {
    box.style.zoom = String(zoom)
    // scrollWidth would also count what is still sliding in
    return (
      box.getBoundingClientRect().height <=
        body.getBoundingClientRect().height &&
      wide.every(e => e.offsetWidth <= (e.parentElement?.clientWidth ?? 0) + 1)
    )
  }
  let low = 0.5
  let high = Number(getComputedStyle(box).getPropertyValue('--fit-max')) || 1.5
  if (fits(high)) return
  for (let i = 0; i < 6; i++) {
    const middle = (low + high) / 2
    if (fits(middle)) low = middle
    else high = middle
  }
  fits(low)
}

export function watchStage(stage: HTMLElement, slides: HTMLElement[]) {
  const track = stage.querySelector<HTMLElement>('.deck-track')
  const stops = track ? Array.from(track.children) : []
  const actors = Array.from(
    stage.querySelectorAll<HTMLElement>('[data-actor]'),
  )
  const upright = window.matchMedia(UPRIGHT)
  const numbers = (value = '') =>
    value.split(',').filter(Boolean).map(Number)

  const update = () => {
    const index = Math.max(
      slides.findIndex(s => s.classList.contains('is-current')),
      0,
    )
    const slide = slides[index]
    const data = (name: string) =>
      slide.querySelector<HTMLElement>(`[data-${name}]`)?.getAttribute(`data-${name}`) ?? undefined

    const at = numbers(data('at'))
    const now = numbers(data('now'))[0]
    const lit = now === undefined ? at : [now]
    // the track and the like belong to pages, not to covers
    stage.classList.toggle('is-cover', !slide.querySelector('.deck-page'))
    stops.forEach((stop, i) => {
      stop.classList.toggle('is-part', at.includes(i))
      stop.classList.toggle('is-lit', lit.includes(i))
    })

    // one entry per step; the last one stays for the steps that follow
    const who = data('who')?.split('|') ?? []
    const step = Number(slide.dataset.currentStep ?? 0)
    const acting = who[Math.min(step, who.length - 1)] ?? ''
    stage.dataset.acting = acting
    for (const a of actors)
      a.classList.toggle(
        'is-acting',
        acting.split(',').includes(a.dataset.actor ?? ''),
      )

    document.body.classList.toggle('is-dark-page', data('dark') !== undefined)
    if (upright.matches) fit(slide, true)
    state = { slide, index, total: slides.length, at, now }
    for (const listener of listeners) listener(state)
  }
  const fitAll = () => {
    for (const slide of slides) fit(slide, upright.matches)
  }

  // the event doesn't bubble, and components on the slide hear it first
  stage.addEventListener('deck:change', () => requestAnimationFrame(update), true)
  // opened at a later step, a component catches up only once it has hydrated
  new MutationObserver(update).observe(stage, {
    subtree: true,
    attributeFilter: ['data-now', 'data-who', 'data-turned'],
  })
  window.addEventListener('resize', () => requestAnimationFrame(update))
  upright.addEventListener('change', fitAll)
  document.fonts.ready.then(update)
  requestAnimationFrame(update)
  return { fitAll }
}
