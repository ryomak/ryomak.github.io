import { useDeckStep } from '../useDeckStep'
import Icon, { type IconName } from './Icon'

interface Step {
  /** the line of the to-do list; the first step may have none */
  todo?: string
  station: number
  who: { icon: IconName; name: string }[]
  title: string
  text: string
  /** what this step leaves behind */
  proof: string
  label: string
  ok?: boolean
}

/** A playbook being cooked: the to-do list on the left, the work on the right. */
export default function Recipe({
  name,
  steps,
}: { name: string; steps: Step[] }) {
  const { ref, step } = useDeckStep<HTMLDivElement>()
  const index = Math.min(step, steps.length - 1)
  const now = steps[index]
  return (
    <div
      ref={ref}
      className='kit-recipe'
      data-steps={steps.length - 1}
      data-station={now.station}
    >
      <div className='kit-todo'>
        <b>{name}</b>
        <ol>
          {steps.map(
            (s, i) =>
              s.todo && (
                <li
                  key={s.todo}
                  className={[
                    i === index && 'is-now',
                    (i < index || (i === steps.length - 1 && i === index)) &&
                      'is-done',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <svg viewBox='0 0 28 28' aria-hidden='true'>
                    <rect x='2' y='2' width='24' height='24' rx='6' />
                    <path d='M7 14L12 20L21 8' />
                  </svg>
                  {s.todo}
                </li>
              ),
          )}
        </ol>
      </div>
      <div className='kit-work' key={index} aria-live='polite'>
        <div className='kit-who'>
          {now.who.map(w => (
            <span key={w.name}>
              <Icon name={w.icon} />
              {w.name}
            </span>
          ))}
        </div>
        <h3>{now.title}</h3>
        <p>{now.text}</p>
        <figure className={now.ok ? 'is-ok' : ''}>
          <figcaption>{now.label}</figcaption>
          <pre>{now.proof}</pre>
        </figure>
      </div>
    </div>
  )
}
