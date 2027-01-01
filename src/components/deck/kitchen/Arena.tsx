import { useDeckStep } from '../useDeckStep'
import Icon from './Icon'

const SAYS = [
  [
    'Frame：同じ注文書を用意する',
    '採点基準も 3〜6 個決めます。ただし、料理人には見せません。',
  ],
  [
    'Fan out：3 人が同時に、別々の場所で作る',
    '作業フォルダ（worktree）を分けるので、互いの皿には触れません。',
  ],
  [
    'Cross-judge：別の会社のモデルが採点する',
    '自分と同じ会社のモデルは、同じ見落としをしやすいからです。',
  ],
  [
    'Pick：土台にする 1 皿を選ぶ',
    '料理長も全部に目を通します。審査員と意見が割れたら、両方の理由を読みます。',
  ],
  [
    'Graft：負けた皿から、よい所だけ移す',
    '1 皿につき 1 つか 2 つ。貼り付けるのではなく、なじむように作り直します。',
  ],
  [
    'Verify：できた 1 皿を、味見する',
    '勝った皿だからといって、確認は省きません。',
  ],
]
const COOKS = [
  {
    name: 'Fable 5.2',
    score: [3, 2, 3],
    food: ['#d8402b', '#f4c44e', '#9fb0aa'],
  },
  {
    name: 'Opus 5.5',
    score: [3, 3, 3],
    food: ['#f4c44e', '#e2ab4f', '#9fb0aa'],
  },
  {
    name: 'Gemini 4 Neon',
    score: [2, 3, 2],
    food: ['#9fb0aa', '#f4c44e', '#3f9a6b'],
  },
]

/** The arena skill: three cooks, one order, one plate in the end. */
export default function Arena() {
  const { ref, step } = useDeckStep<HTMLDivElement>()
  const now = Math.min(step, SAYS.length - 1)
  return (
    <div
      ref={ref}
      data-steps={SAYS.length - 1}
      data-station={now === 5 ? 4 : 3}
    >
      <div className={`kit-arena is-s${now}`}>
        {COOKS.map((c, i) => (
          <div key={c.name} className={`kit-lane ${i === 1 ? 'is-base' : ''}`}>
            <b>
              <Icon name='cook' />
              {c.name}
            </b>
            <svg viewBox='0 0 300 130' aria-hidden='true'>
              <ellipse cx='150' cy='86' rx='128' ry='34' fill='#8fa0a2' />
              <ellipse cx='150' cy='79' rx='128' ry='34' fill='#fdfffc' />
              <g className='kit-food'>
                <path d='M66 78Q66 40 98 40Q130 40 130 78Z' fill={c.food[0]} />
                <path
                  d='M136 80L142 28L154 28L152 80ZM158 80L170 24L181 27L174 80Z'
                  fill={c.food[1]}
                />
                <circle cx='206' cy='62' r='22' fill={c.food[2]} />
              </g>
              {i === 1 && (
                <g className='kit-graft'>
                  <path d='M66 78Q66 40 98 40Q130 40 130 78Z' fill='#d8402b' />
                  <circle cx='206' cy='62' r='22' fill='#3f9a6b' />
                </g>
              )}
            </svg>
            <span className='kit-score'>
              {c.score.map((n, j) => (
                <i key={`${c.name}${j}`}>{'●'.repeat(n) + '○'.repeat(3 - n)}</i>
              ))}
            </span>
            {i === 1 && <em className='kit-seal'>確認済み</em>}
          </div>
        ))}
      </div>
      <div className='kit-say' aria-live='polite'>
        <p key={now}>
          <b>{SAYS[now][0]}</b>
          <span>{SAYS[now][1]}</span>
        </p>
        <i>
          {now + 1} / {SAYS.length}
        </i>
      </div>
    </div>
  )
}
