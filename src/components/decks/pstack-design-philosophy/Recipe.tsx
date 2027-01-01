import { useDeckStep } from '@deck/useDeckStep'
import Icon from '@deck/themes/kitchen/Icon'

const NAMES = { main: 'メイン', sub: 'サブ' }

interface Step {
  /** the line of the to-do list; the first step may have none */
  todo?: string
  at: number
  who: 'main' | 'sub'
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
      data-now={now.at}
      data-who={steps.map(s => s.who).join('|')}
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
                  <i className={`kit-actor is-${s.who}`}>{NAMES[s.who]}</i>
                </li>
              ),
          )}
        </ol>
      </div>
      <div className={`kit-work is-${now.who}`} key={index} aria-live='polite'>
        <div className='kit-who'>
          <Icon name={now.who === 'main' ? 'parent' : 'agent'} />
          {now.who === 'main'
            ? 'メインエージェントがやる'
            : 'サブエージェントがやる'}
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
