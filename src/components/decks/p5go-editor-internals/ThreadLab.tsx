import { useEffect, useRef, useState } from 'react'
import { useDeckStep } from '@deck/useDeckStep'
import Koma from '@deck/themes/shinshun/Koma'

const HEAVY_MS = 1500
const SPAN_MS = 6000
const spin = (ms: number) => {
  const end = performance.now() + ms
  while (performance.now() < end);
}

/** Really blocks the page, or a worker, while a top spins on the page's own frames. */
export default function ThreadLab() {
  const { ref, active } = useDeckStep<HTMLDivElement>()
  const disc = useRef<SVGGElement>(null)
  const chart = useRef<HTMLCanvasElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(
    'どちらかを押すと、1.5 秒かかる計算を本当に始めます。',
  )

  useEffect(() => {
    const ctx = chart.current?.getContext('2d')
    if (!active || !ctx) return
    const { width, height } = ctx.canvas
    const frames: number[] = []
    let id = requestAnimationFrame(function draw(now) {
      id = requestAnimationFrame(draw)
      frames.push(now)
      while (frames[0] < now - SPAN_MS) frames.shift()
      disc.current?.setAttribute('transform', `rotate(${(now * 0.72) % 360})`)
      ctx.clearRect(0, 0, width, height)
      const x = (t: number) => width - ((now - t) / SPAN_MS) * width
      frames.forEach((t, i) => {
        const gap = i > 0 ? t - frames[i - 1] : 0
        if (gap > 300) {
          ctx.fillStyle = '#d93a2b'
          ctx.fillRect(x(frames[i - 1]), 0, x(t) - x(frames[i - 1]), height)
          ctx.fillStyle = '#fff'
          ctx.font = '800 26px "M PLUS Rounded 1c"'
          ctx.textAlign = 'center'
          ctx.fillText(
            `${(gap / 1000).toFixed(1)} 秒 停止`,
            (x(t) + x(frames[i - 1])) / 2,
            height / 2 + 9,
          )
        } else if (i % 3 === 0) {
          ctx.fillStyle = '#0b6b55'
          ctx.fillRect(x(t), 12, 3, height - 24)
        }
      })
    })
    return () => cancelAnimationFrame(id)
  }, [active])

  const onPage = () => {
    setBusy(true)
    setResult('ページで計算中。独楽も、ボタンも、スライド送りも止まります。')
    // let the message be painted before the page stops
    setTimeout(() => {
      spin(HEAVY_MS)
      setBusy(false)
      setResult('計算の間、画面は 1 回も描き直されませんでした。')
    }, 120)
  }
  const onWorker = () => {
    setBusy(true)
    setResult('Worker で計算中。独楽は回り続けます。')
    const url = URL.createObjectURL(
      new Blob([
        `const end = performance.now() + ${HEAVY_MS}; while (performance.now() < end); postMessage(0)`,
      ]),
    )
    const worker = new Worker(url)
    worker.onmessage = () => {
      worker.terminate()
      URL.revokeObjectURL(url)
      setBusy(false)
      setResult('同じ長さの計算をしても、画面は動き続けました。')
    }
  }

  return (
    <div ref={ref} data-interactive className='shin-lab'>
      <Koma ref={disc} />
      <div>
        <div className='shin-lab-tools'>
          <button
            type='button'
            disabled={busy}
            className='is-page'
            onClick={onPage}
          >
            ページで計算する
          </button>
          <button
            type='button'
            disabled={busy}
            className='is-worker'
            onClick={onWorker}
          >
            Worker で計算する
          </button>
        </div>
        <canvas ref={chart} width={1560} height={150}>
          画面を描き直した時刻のグラフ
        </canvas>
        <p className='shin-lab-axis'>
          <span>6 秒前</span>
          <span>緑の線が、画面を描き直した瞬間</span>
          <span>今</span>
        </p>
        <p className='shin-lab-say' aria-live='polite'>
          {result}
        </p>
      </div>
    </div>
  )
}
