// トップの3Dメニュー。行き先は常に <a> が持ち、3Dはそれを選ぶための見た目を担う。
// WebGL が使えないときは、同じ <a> がタイルとして残る。
import type { MenuItemId } from '@components/home/menu/items'
import type { MenuScene } from '@components/home/menu/scene'

function start(): () => void {
  const root = document.querySelector<HTMLElement>('[data-menu]')
  const canvas = root?.querySelector<HTMLCanvasElement>('[data-menu-canvas]')
  const toggle = root?.querySelector<HTMLButtonElement>('[data-menu-toggle]')
  if (!root || !canvas || !toggle) return () => {}

  const links = new Map<string, HTMLAnchorElement>()
  for (const a of root.querySelectorAll<HTMLAnchorElement>('[data-menu-item]'))
    links.set(a.dataset.menuItem as string, a)

  const abort = new AbortController()
  const { signal } = abort
  let scene: MenuScene | undefined
  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let inView = true
  let raf = 0
  let last = 0

  const stop = () => {
    abort.abort()
    cancelAnimationFrame(raf)
    resizeObserver.disconnect()
    viewObserver.disconnect()
    scene?.dispose()
    scene = undefined
  }
  const fallback = (error?: unknown) => {
    if (error) console.warn('[menu] 3Dを表示できないため一覧で表示:', error)
    stop()
    root.dataset.state = 'static'
    for (const a of links.values()) a.style.transform = ''
  }

  const frame = (now: number) => {
    raf = 0
    if (!scene || !inView || document.hidden) return
    const dt = paused ? 0 : last ? (now - last) / 1000 : 1 / 60
    last = now
    try {
      scene.render(dt)
    } catch (error) {
      fallback(error)
      return
    }
    if (!paused) raf = requestAnimationFrame(frame)
  }
  /** 止めている間は、変化があったときだけ1枚描く */
  const draw = () => {
    if (raf) return
    last = 0
    raf = requestAnimationFrame(frame)
  }

  const resize = () => {
    scene?.resize(
      canvas.clientWidth,
      canvas.clientHeight,
      window.devicePixelRatio || 1,
    )
    draw()
  }
  const resizeObserver = new ResizeObserver(resize)
  const viewObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    if (inView) draw()
  })

  let current: string | undefined
  const highlight = (id: string | undefined) => {
    if (id === current) return
    if (current) links.get(current)?.classList.remove('is-active')
    current = id
    if (id) links.get(id)?.classList.add('is-active')
    scene?.setHovered(id as MenuItemId | undefined)
    draw()
  }
  const showToggle = () => {
    toggle.textContent = paused ? '動かす' : '動きを止める'
  }

  const listen = () => {
    canvas.addEventListener(
      'pointermove',
      event => {
        if (!scene || event.pointerType === 'touch') return
        const hit = scene.pick(event.offsetX, event.offsetY)
        canvas.style.cursor = hit ? 'pointer' : ''
        highlight(hit === 'dog' ? undefined : hit)
        scene.setTilt(
          (event.offsetX / canvas.clientWidth) * 2 - 1,
          (event.offsetY / canvas.clientHeight) * 2 - 1,
        )
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerleave',
      () => {
        highlight(undefined)
        scene?.setTilt(0, 0)
      },
      { signal },
    )
    canvas.addEventListener(
      'click',
      event => {
        const hit = scene?.pick(event.offsetX, event.offsetY)
        if (hit === 'dog') scene?.hopDog()
        else if (hit)
          // 修飾キーを渡し、Cmd+クリックなどで新しいタブに開けるようにする
          links.get(hit)?.dispatchEvent(
            new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              view: window,
              metaKey: event.metaKey,
              ctrlKey: event.ctrlKey,
              shiftKey: event.shiftKey,
            }),
          )
      },
      { signal },
    )
    for (const [id, a] of links) {
      a.addEventListener('pointerenter', () => highlight(id), { signal })
      a.addEventListener('pointerleave', () => highlight(undefined), { signal })
      a.addEventListener('focus', () => highlight(id), { signal })
      a.addEventListener('blur', () => highlight(undefined), { signal })
    }
    toggle.addEventListener(
      'click',
      () => {
        paused = !paused
        showToggle()
        draw()
      },
      { signal },
    )
    document.addEventListener('visibilitychange', draw, { signal })
    canvas.addEventListener('webglcontextlost', () => fallback(), { signal })
  }

  root.dataset.state = 'loading'
  import('@components/home/menu/scene')
    .then(({ createMenuScene }) => {
      if (signal.aborted) return
      scene = createMenuScene(
        canvas,
        labels => {
          for (const { id, x, y } of labels) {
            const a = links.get(id)
            if (a)
              a.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(
                1,
              )}px) translate(-50%, 0)`
          }
        },
        draw,
      )
      listen()
      showToggle()
      resize()
      resizeObserver.observe(canvas)
      viewObserver.observe(canvas)
      root.dataset.state = 'ready'
    })
    .catch(error => {
      if (!signal.aborted) fallback(error)
    })

  return stop
}

let cleanup: (() => void) | undefined
function teardown() {
  cleanup?.()
  cleanup = undefined
}
function boot() {
  teardown()
  cleanup = start()
}
boot()

type Swup = { hooks?: { on(event: string, fn: () => void): void } }
const getSwup = () => (window as unknown as { swup?: Swup }).swup
const bindSwup = () => {
  // 遷移の演出が終わって中身が入れ替わる直前に片付ける
  getSwup()?.hooks?.on('content:replace', boot)
}
if (getSwup()?.hooks) bindSwup()
else document.addEventListener('swup:enable', bindSwup)
