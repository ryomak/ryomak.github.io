# スライドの書き方

`src/content/slides/` にファイルを置くと `/slides/<ファイル名>/` になります。

- `.md` … 今までどおりの Markdown スライド
- `.mdx` … Markdown に加えて、クリックでの段階表示、要素のモーフ、React / Svelte 部品が使えます

どちらもフロントマターに `slides: true` を入れ、`---` で 1 枚ずつ区切ります。
動く例は `src/content/slides/p5go-editor-internals.mdx` です。

## 1 枚を書く

`.mdx` では、次の部品を import なしで使えます。**どのテーマでも書き方は同じ**なので、`theme` を 1 行変えれば見た目だけが変わります。

```mdx
---
title: 資料の題
theme: kitchen
track: [受付, 処理, 出荷]
slides: true
---

<Cover>
  <h1>題</h1>
  <p>副題</p>
</Cover>

---

<Page title="題" at={1}>
  <Cols>
    <Card title="前" tone="red"><p>…</p></Card>
    <Card title="後" tone="green" step={1}><p>…</p></Card>
  </Cols>
  <Key step={2}>結論を 1 文で。</Key>
</Page>
```

| 部品 | 役割 | 主な指定 |
| --- | --- | --- |
| `<Page>` | 本文の 1 枚 | `title`、`at`（上の道しるべの番号。0 から。`{[3, 4]}` も可）、`sec`（出典の文字）、`src`（`source` からのパス。リンクになる）、`tag`（題の前の札）、`who`、`dark` |
| `<Cover>` | 表紙と章の扉。景色を見せる | `dark`。中の `<p>` の高さは `style="--top: 458px"` |
| `<Cols>` | 横並び | `n={3}`、`widths="620px 1fr"`、`step` |
| `<Card>` | 箱 | `title`、`tone`、`step` |
| `<Key>` | 結論の帯 | `step` |
| `<Note>` | 小さな注記 | `step` |
| `<Flow>` | 箱の間を荷物が 1 クリックに 1 回ずつ移る図 | 下の「流れの図」 |

- `tone` は `yellow` / `green` / `red` / `blue` / `gray` です。意味は資料ごとに決めます。
- `step={2}` は 2 クリック目で現れます。
- 表と箇条書きは Markdown か HTML でそのまま書けます。
- 詰めたいときは `class` を足します。`tight`（表）、`small`（列の中の文字）、`dense` と `wrap`（コード）、`notes`（コードの横の説明）、`stack`（3 列の表を、スマホの縦で 1 行 2 段にする）です。

フロントマターには、上の道しるべの名前 `track` と、`src` の前に付く URL の `source` を書けます。どちらも省けます。紙芝居テーマには道しるべが出ません。

### 流れの図

```mdx
<Flow height={280}
  nodes={[
    { id: 'you', x: 20, y: 86, w: 236, title: 'あなた', text: '頼む', tone: 'yellow' },
    { id: 'ai', x: 304, y: 86, w: 236, title: 'AI', text: '書く', tone: 'green' },
  ]}
  links={[['you', 'ai']]}
  steps={[
    { to: 'you', packet: 'prompt', title: '頼む', text: '説明' },
    { to: 'ai', packet: '差分', title: '書く', text: '説明', at: 1 },
  ]} />
```

- 位置は、幅 1128px の板の上の座標です。スマホの縦では、上から下へ自動で並び替わります。
- `steps` の `to` が行き先です。`at` は道しるべの番号、`jump` は線をたどらずに移る段、`add` はそこから現れる箱、`out` は消す箱です。
- `zones` で背景を分けます。`who: 'main'` と `who: 'sub'` は、メインエージェントとサブエージェントの範囲です。今どちらが動いているかの札も自動で出ます。図のないスライドでは、`<Page who="sub">` や `who={['sub', 'main']}`（1 クリックごと）で出せます。
- 全部の項目は `src/deck/parts/Flow.tsx` にあります。

## 段階表示とモーフの部品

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

## その資料だけの部品

`src/components/decks/<資料のファイル名>/` に置き、MDX の先頭で import します。同じフォルダの `deck.css` は自動で読み込まれます。共通部品と違い、ここだけは import が要ります。

```mdx
import ThreadLab from '@components/decks/p5go-editor-internals/ThreadLab.tsx'

<ThreadLab client:load />
```

クリックに合わせて動かすときは `useDeckStep` を使います。

```tsx
import { useDeckStep } from '@deck/useDeckStep'

export default function Demo() {
  const { ref, step, active } = useDeckStep<HTMLDivElement>()
  return <div ref={ref} data-steps={3}>{step} / 3</div>
}
```

- `data-steps={3}` を付けると、3 クリック使ってから次のスライドへ進みます。サーバー側でも描画される必要があるので、`client:only` ではなく `client:load` で置きます。
- `active` は表示中かどうかです。タイマーなどは表示中だけ動かします。
- 触って操作する部品には `data-interactive` を付けます。その中のクリックやスワイプではスライドが進みません。
- 入力欄やスライダーを操作したあとは `Esc` で矢印キーがスライド送りに戻ります。

## テーマ

| `theme` | 見た目 | 例 | そのテーマだけの部品 |
| --- | --- | --- | --- |
| `paper` / `studio` / `midnight` / `terminal` / `sunset` | 配色だけ | | |
| `kitchen` | 厨房。伝票がつるされる | `pstack-design-philosophy` | `<Chef hold="pan" />`（`recipe` / `spoon` / `lamp`）、`Flow` の `icon`（名前は `Icon.tsx`） |
| `ramen` | ラーメン店。どんぶりの具が増える | `noodle-internals` | `<Bowl full />` |
| `shinshun` | 正月のすごろく。日が昇る | `p5go-editor-internals` | `<Koma />`、`<Kite text="Go" />`、`Flow` の `icon`（`picture` / `sunrise`） |
| `kamishibai` | 切り絵の紙芝居 | `emv-agentic-commerce` | `<Page>` の `tone`（帯の色。`green` / `navy` / `red` / `brown`）、`<Scene moon={[x, y, 半径]} />` |

テーマは見た目だけに使い、文章にはテーマのたとえを入れません。

### テーマを足す

`src/deck/themes/<名前>/` を作ると、`theme: <名前>` で使えます。登録は要りません。

| ファイル | 役割 |
| --- | --- |
| `theme.css`（必須） | `.deck-theme-<名前>` に色と寸法の変数を書く。変数の一覧は `src/deck/styles/parts.css` の先頭 |
| `Stage.astro` | スライドの後ろの景色。全部のスライドで共通 |
| `Backdrop.astro` | スライドの外側の飾り |
| `Page.astro` や `Flow.astro` など | 共通部品と同じ名前で置くと、そのテーマでは置き換わる |
| ほかの大文字で始まる `.astro` / `.tsx` | そのテーマの MDX で、import なしで使える |

景色をスライドに合わせて動かすときは、`src/deck/client/stage.ts` の `onDeckState` を使います。

## スマホの縦画面

`<Page>` のある資料は、どのテーマでも、縦画面では幅 720px で画面と同じ縦横比の台になります。列は 1 列に、`Flow` は上から下になり、文字は紙面が埋まる大きさに自動で決まります。その資料だけの部品は、`deck.css` に縦画面の並べ方を書いてください。

## フォルダの分け方と使い回し

| 場所 | 中身 |
| --- | --- |
| `src/content/slides/` | 資料の文章 |
| `src/components/decks/<資料>/` | その資料だけの部品と CSS |
| `src/deck/` | スライドの本体。共通部品、テーマ、操作 |
| `src/pages/slides/[slug].astro` | このサイトとのつなぎ。資料を読み、OGP などの `<head>` を渡す |

`src/deck/` は、サイトのほかのファイルを読みません。別の Astro サイトで使うときは、次のようにします。

1. `src/deck/` を写し、使わないテーマのフォルダを消す。
2. `astro.config.mjs` の `remarkSlides` と、`tsconfig.json` の `@deck/*`、`src/env.d.ts` の `App.Locals` を写す。
3. ページで `<Deck {title} {theme} {track} {source} {Content} home="/">` を描く。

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
- スマホの縦で、`<Page>` の中の 8px より小さい文字。これも失敗になります。
- 下が 4 割より多く空いたスライド。こちらは知らせるだけで、失敗にはしません。

`#9.6` は、9 枚目を 6 クリック進めた状態です。URL の後ろに付けると、その場面が開きます。飾りの文字には `aria-hidden="true"` を付けると、調べる対象から外れます。
