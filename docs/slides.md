# スライドの書き方

`src/content/slides/` にファイルを置くと `/slides/<ファイル名>/` になります。

- `.md` … 今までどおりの Markdown スライド
- `.mdx` … Markdown に加えて、クリックでの段階表示、要素のモーフ、React / Svelte 部品が使えます

どちらもフロントマターに `slides: true` を入れ、`---` で 1 枚ずつ区切ります。
動く例は `src/content/slides/interactive-slides.mdx` です。

## 組み込み部品（.mdx、import 不要）

| 部品 | 役割 |
| --- | --- |
| `<Step>` | クリックで現れて残る。場所は最初から確保される |
| `<Frame>` | クリックごとに前の `<Frame>` と入れ替わる |
| `<K k="名前">` | 前後のスライドや `Frame` で同じ `k` を持つ要素が、位置・大きさ・色をつないで動く |
| `<Glyphs k="a" text="x+1">` | 1 文字ずつ `a0`, `a1`, … の `K` に分ける |
| `<Callout text="説明" below>` | 囲んだ要素に吹き出しを付ける |
| `<Full>` | 余白なしの 1280x720 全面を自由に使う |

- `Step` と `Frame` は書いた順に 1 クリックずつ進みます。順番を変えるときは `at={2}` や `at="2-3"`（クリック数）を付けます。
- `K` と `Glyphs` の `from="別の k"` は、新しく出る要素を別の要素の位置から出します。`Glyphs` は配列も受け取ります。
- 中で Markdown を使うときは、タグの前後に空行を入れます。
- 任意の要素に `data-k` / `data-from` / `data-step` / `data-frame` を直接付けても同じです。縦横比が変わる箱は `data-morph="box"` を足します。
- CSS では `.slide[data-current-step="2"]` で段階ごとに見た目を変えられます。

## React 部品を置く

```mdx
import BinarySearch from '@components/deck/demo/BinarySearch.tsx'

<BinarySearch client:load target={23} />
```

クリックに合わせて動かすときは `useDeckStep` を使います。

```tsx
import { useDeckStep } from '@components/deck/useDeckStep'

export default function Demo() {
  const { ref, step, active } = useDeckStep<HTMLDivElement>()
  return <div ref={ref} data-steps={3}>{step} / 3</div>
}
```

- `data-steps={3}` を付けると、3 クリック使ってから次のスライドへ進みます。サーバー側でも描画される必要があるので、`client:only` ではなく `client:load` で置きます。
- `active` は表示中かどうかです。タイマーなどは表示中だけ動かします。
- 触って操作する部品には `data-interactive` を付けます。その中のクリックやスワイプではスライドが進みません。
- 入力欄やスライダーを操作したあとは `Esc` で矢印キーがスライド送りに戻ります。

## 紙芝居テーマ

`theme: kamishibai` にすると、画面全体が切り絵の一枚絵になり、紙を横に引き抜いてめくります。例は `src/content/slides/emv-agentic-commerce.mdx` です。

- 1 枚を `<Full>` で囲み、最初に `<Scene name="night" />` で背景を敷きます。`night` / `forest` / `snow` / `dusk` / `room` / `plain` があり、`moon={[x, y, 半径]}` で月、`ground={y}` で雪の高さ、`calm` で木なしになります。座標は 1280x720 です。
- `<h2>` は右端の縦書きの題です。長い題は `<br />` で 2 行にします。暗い背景では `class="on-dark"` を付けます。
- `<p class="kami-say">` は下の雪に載る語りです。`<small>` を中に入れると注記になります。
- `<Chara who="santa" />` は登場人物（santa, reindeer, owl, bear, snowman, sleigh）で、`left` / `top` / `width` で置きます。
- 出てくる動きは `pop` / `rise` / `drop` / `walk`、ゆれは `bob` / `swing` のクラスで付けます。`kami-row` の子は順番に出ます。
- 最後の紙に `<span data-step="1" data-finale></span>` を置くと、もう 1 クリックで幕が閉じて「おしまい」になります。

## 操作と URL

`#3` は 3 枚目、`#3.2` は 3 枚目を 2 クリック進めた状態です。一覧（O）と印刷（P）では、どのスライドも最後まで進めた状態になります。
