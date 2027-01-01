import { useState } from 'react'
import { useDeckStep } from '@deck/useDeckStep'
import Koma from '@deck/themes/shinshun/Koma'

const EDITOR = 'https://p5go-editor.ryomak.jp/'

/** The real editor in its embed view. Loaded on request: it downloads a compiler. */
export default function LiveSketch({ hash }: { hash: string }) {
  const { ref } = useDeckStep<HTMLDivElement>()
  const [open, setOpen] = useState(false)
  return (
    <div ref={ref} data-interactive className='shin-live'>
      {open ? (
        <iframe
          src={`${EDITOR}?embed=1${hash}`}
          title='p5go Editor で初日の出を描く'
        />
      ) : (
        <button type='button' onClick={() => setOpen(true)}>
          <Koma />
          <b>ここで本当にビルドする</b>
          <small>最初の 1 回は、約 26 MB をダウンロードします</small>
        </button>
      )}
      <a href={`${EDITOR}${hash}`} target='_blank' rel='noreferrer'>
        エディタで開いて、コードを書き換える
      </a>
    </div>
  )
}
