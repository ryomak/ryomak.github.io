# スライドの書き方

`src/content/slides/` にファイルを置くと `/slides/<ファイル名>/` になります。

- `.md` … 今までどおりの Markdown スライド
- `.mdx` … Markdown に加えて、クリックでの段階表示、要素のモーフ、React / Svelte 部品が使えます

どちらもフロントマターに `slides: true` を入れ、`---` で 1 枚ずつ区切ります。
動く例は `src/content/slides/p5go-editor-internals.mdx` です。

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
import ThreadLab from '@components/deck/shinshun/ThreadLab.tsx'

<ThreadLab client:load />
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

`theme: kamishibai` にすると、電飾と常緑の葉で縁取った切り絵の紙面になり、紙を横に引き抜いてめくります。例は `src/content/slides/emv-agentic-commerce.mdx` です。

- 本文は `<Sheet title="題" sec="出典">` で囲みます。中は Markdown の表や箇条書きをそのまま書けます。`tone` は帯の色（green / navy / red / brown）、`dark` は図に向く夜の紙です。使える高さは 460px ほどです。
- 中で使うクラスは、横並びの `kami-cols`（列数は `--n`）、紙片の `kami-paper`、結論の帯 `key`、注記の `note`、行を詰める `kami-tight` です。
- `<Lanes lanes={[…]} steps={[{ lane: 0, text: '…', at: 1 }]} />` は処理の流れの図です。`at` は現れるクリック数です。
- `<Phone screens={[…]} />` は、スマホの画面と、その説明を並べた図です。1 クリックで 1 画面進みます。書ける項目は `Phone.astro` の `Screen` にあります。
- 表紙は `<Full class="kami-cover">` に `<Scene moon={[x, y, 半径]} />` を敷きます。

## 正月テーマ

`theme: shinshun` にすると、富士山と海の上にすごろくのマスが並び、スライドが進むほど日が昇ります。例は `src/content/slides/p5go-editor-internals.mdx` です。

- 本文は `<Paper title="題" at={3} tag="工夫 1" sec="補足">` で囲みます。`at` は光らせるマスの番号で、0 が Run、6 が描くです。`at={[3, 4]}` のように複数も書けます。マスの名前は `ShinshunStage.astro` にあります。
- 中で使うクラスは、横並びの `shin-cols`（列数は `--n`）、色つきの箱の `shin-card`、結論の帯 `key`、注記の `note` です。
- `<Flow client:load … />` は、箱の間を荷物が 1 クリックに 1 回ずつ移る図です。`steps` の `to` が行き先、`out` は消す箱、`add` はそこから現れる箱です。箱の位置は幅 1128px の板の上の座標です。
- `<Time rows={[…]} />` は、待ち時間の前後を比べる帯です。
- コマンドの結果は `shin-terms` の中に `shin-term` を並べます。成功した行には `is-ok` を付けます。
- `<Movie src poster label />` は音のない録画です。そのスライドが出るたびに、最初から流れます。
- 景色を見せるスライドは `<Full class="shin-open">` を使います。日が昇った後半では `is-dark` を足して、文字を濃くします。

## ラーメン店テーマ

`theme: ramen` にすると、タイルの壁と赤いカウンターの店になり、スライドが進むほど右上のどんぶりに具が増えます。例は `src/content/slides/noodle-internals.mdx` です。

店の見た目は飾りだけに使い、文字には料理や店のたとえを入れません。

- 本文は `<Board title="題" at={3} src="loop/loop.go#L363">` で囲みます。`at` は赤くする上の札の番号（0 が状況収集、5 がマージ）、`src` は poteto/noodle のファイルで、右上のリンクになります。
- `<Strand client:load … />` は、箱の間の麺を伝票が 1 クリックに 1 本ずつ滑る図です。`steps` の `to` が行き先、`strip` は赤くする札、`jump` は麺をたどらずに移る段です。箱の位置は、幅 1128px の板の上の座標です。
- 色は担当を表します。`is-go`（緑、Go）、`is-llm`（黄、LLM）、`is-human`（赤、人）、`is-git`（灰、ファイルと Git）です。
- 中で使うクラスは、横並びの `ramen-cols`（列数は `--n`、幅を変えるなら `--cols`）、箱の `ramen-card`、コードの横の説明の `ramen-notes`、結論の帯 `key`、注記の `note`、行を詰める `ramen-tight` です。
- `<LoopLab client:load />` は、Noodle のループのシミュレーターです。決まりは `shop.ts` にあります。
- 表紙と章の扉は、`<Full class="ramen-open">` に `<Bowl full />` を置きます。
- 縦に持ったスマホでは、画面と同じ縦長の台になり、列は 1 列に、`<Strand />` は上から下に並び替わります。文字の折り返しが増えるので、スライドを足したら縦でも確かめてください。3 列の表に `ramen-stack` を付けると 1 行が 2 段に、4 列なら `ramen-dense` で文字が詰まります。

## 厨房テーマ

`theme: kitchen` にすると、タイル張りの厨房に、伝票がつるされた見た目になります。厨房は飾りだけで、文章は技術用語で書きます。例は `src/content/slides/pstack-design-philosophy.mdx` です。

- 本文は `<Slip title="題" at={3} sec="出典">` で囲みます。`at` は下ろす札の番号で、0 が prompt、5 が PR です。`at={[3, 4]}` のように複数も書けます。`night` を付けると、壁が夜の色になります。
- 中で使うクラスは、横並びの `kit-cols`（列数は `--n`）、色つきの箱の `kit-card`（`is-potato` / `is-leaf` / `is-tomato`）、箇条書きの `kit-list`、結論の帯 `key`、注記の `note`、行を詰める `kit-tight` です。
- `<Pass client:load … />` は、人や物の間を皿が 1 クリックに 1 回ずつ渡っていく図です。位置は幅 1128px の板の上の座標です。`icon` の名前は `Icon.tsx` にあります。`zones` で、メインエージェントの範囲とサブエージェントの範囲を色分けします。
- 左上の札は、今どちらが動いているかを示します。赤がメイン、緑がサブエージェントです。`<Slip who="sub">` や、1 クリックごとの `who={['sub', 'main']}` で指定します。`Pass` は `zones`、`Recipe` は手順の `who` から自動で決まります。指定がなければ札は出ません。
- `<Recipe client:load … />` は、左の TODO に印が付き、右にその手順の中身が出る図です。
- 章の扉は `<Full class="kit-open-slide">` に `<Chef hold="pan" />` を置きます。`hold` は `pan` / `recipe` / `spoon` / `lamp` です。

- スマホの縦画面では、幅 720px で画面と同じ縦横比のステージになり、列は 1 列に、`Pass` の図は縦向きに変わります。文字の大きさは、伝票がちょうど埋まるように自動で決まります。

## スマホの縦画面

テーマの CSS で、縦画面だけステージの大きさを変えられます。`--deck-tall` は画面の高さ÷幅で、`deck.ts` が入れます。指定しないテーマは、1280x720 のまま画面の中央に出ます。

```css
@media screen and (max-width: 768px) and (orientation: portrait) {
  .deck-theme-x .deck-stage {
    --deck-w: 720px;
    --deck-h: calc(720px * var(--deck-tall, 1.9));
  }
}
```

## 操作と URL

`#3` は 3 枚目、`#3.2` は 3 枚目を 2 クリック進めた状態です。一覧（O）と印刷（P）では、どのスライドも最後まで進めた状態になります。

## 崩れの自動チェック

```sh
npx astro build && yarn check-slides
yarn check-slides noodle-internals   # 1 つだけ
yarn check-slides --shots            # 全部の枚の画像も撮る
```

全部のスライドを PC（1280x720）とスマホ（390x844）の大きさで開き、クリックも最後まで進めて、次のものを探します。PR でも走ります。

- スライドの外に出た文字、途中で切れた文字、箱からはみ出した文字、重なった文字。見つかると失敗し、画像が `slides-check/` に残ります（PR では Actions の Artifacts）。
- 下が 4 割より多く空いたスライド。こちらは知らせるだけで、失敗にはしません。

`#9.6` は、9 枚目を 6 クリック進めた状態です。URL の後ろに付けると、その場面が開きます。飾りの文字には `aria-hidden="true"` を付けると、調べる対象から外れます。
