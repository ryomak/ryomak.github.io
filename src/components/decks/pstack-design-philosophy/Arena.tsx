import { useDeckStep } from '@deck/useDeckStep'
import Icon from '@deck/themes/kitchen/Icon'

const SAYS = [
  [
    'Frame：全員に渡す prompt を 1 つ作る',
    '採点基準も 3〜6 個決めます。ただし、候補を作る側には見せません。',
  ],
  [
    'Fan out：3 つのモデルが、同時に別々の場所で作る',
    '作業フォルダ（git worktree）を分けるので、互いのファイルには触れません。',
  ],
  [
    'Cross-judge：別の会社のモデルが採点する',
    '審査役には、メインエージェントと同じ会社のモデルを使いません。',
  ],
  [
    'Pick：土台にする候補を 1 つ選ぶ',
    'メインも全候補を読みます。審査役と意見が割れたら、両方の理由を確かめます。',
  ],
  [
    'Graft：ほかの候補から、よい部分だけ取り込む',
    '1 候補につき 1 つか 2 つ。貼り付けるのではなく、土台の設計に合わせて書き直します。',
  ],
  [
    'Verify：統合したものを、動かして確かめる',
    '採点が高かったことは、正しく動く証拠にはなりません。',
  ],
]
const CRITERIA = ['API の形', 'エラー処理', 'テスト']
const CANDIDATES = [
  { name: 'Fable 5.2', score: [3, 2, 2] },
  { name: 'Opus 5.5', score: [2, 3, 2] },
  { name: 'Gemini 4 Neon', score: [1, 2, 3] },
]
const BASE = 1

/** The arena skill: three candidates, one brief, one artifact in the end. */
export default function Arena() {
  const { ref, step } = useDeckStep<HTMLDivElement>()
  const now = Math.min(step, SAYS.length - 1)
  return (
    <div
      ref={ref}
      data-steps={SAYS.length - 1}
      data-who='main|sub|sub|main|main|main'
      data-now={now === 0 ? 0 : now === 1 ? 3 : 4}
    >
      <div className={`kit-arena is-s${now}`}>
        {CANDIDATES.map((c, i) => (
          <div
            key={c.name}
            className={`kit-lane ${i === BASE ? 'is-base' : ''}`}
          >
            <b>
              <Icon name='agent' />
              {c.name}
            </b>
            <code>worktree/candidate-{i + 1}</code>
            <ul>
              {CRITERIA.map((name, j) => {
                // the base takes each part that another candidate did better
                const from = CANDIDATES.findIndex(
                  o => o.score[j] > CANDIDATES[BASE].score[j],
                )
                const grafted = i === BASE && from >= 0 && now >= 4
                return (
                  <li
                    key={name}
                    className={[
                      grafted && 'is-graft',
                      from === i && now >= 4 && 'is-given',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <span>{name}</span>
                    {grafted ? (
                      <em>{CANDIDATES[from].name} から</em>
                    ) : (
                      <i>
                        {'●'.repeat(c.score[j]) + '○'.repeat(3 - c.score[j])}
                      </i>
                    )}
                  </li>
                )
              })}
            </ul>
            {i === BASE && <strong className='kit-seal'>検証済み</strong>}
          </div>
        ))}
      </div>
      <div className='deck-say' aria-live='polite'>
        <p key={now}>
          <b>{SAYS[now][0]}</b>
          <span>{SAYS[now][1]}</span>
        </p>
        <small>
          {now + 1} / {SAYS.length}
        </small>
      </div>
    </div>
  )
}
