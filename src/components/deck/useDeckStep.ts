import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * Lets a React component follow the deck's clicks.
 *
 * Attach `ref` to the component's root. To make the slide wait for the
 * component, also put `data-steps={n}` there: the deck then spends n clicks on
 * the slide before moving on.
 *
 *   step    clicks spent on this slide so far (0 when it first appears)
 *   active  whether this slide is the one being shown
 */
export function useDeckStep<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [state, setState] = useState({ step: 0, active: false })

  useEffect(() => {
    const slide = ref.current?.closest<HTMLElement>('.slide')
    if (!slide) return
    // the component may hydrate after the deck has already moved
    const sync = () =>
      setState({
        step: Number(slide.dataset.currentStep ?? 0),
        active: slide.classList.contains('is-current'),
      })
    sync()
    // printing takes its picture right after the event, before React would render
    const onChange = () => flushSync(sync)
    slide.addEventListener('deck:change', onChange)
    return () => slide.removeEventListener('deck:change', onChange)
  }, [])

  return { ref, ...state }
}
