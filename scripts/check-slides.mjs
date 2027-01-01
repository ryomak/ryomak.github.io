/**
 * Opens every slide of every deck in dist/ at a PC and a phone size, clicks
 * through all of its steps, and reports text that is cut off, runs out of its
 * box or lies on other text. See "崩れの自動チェック" in docs/slides.md.
 *
 *   npx astro build && yarn check-slides [deck ...] [--shots]
 *
 * Pictures of the slides with a problem go to slides-check/; --shots takes all.
 */
import { createReadStream, existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import puppeteer from 'puppeteer'

const DIST = 'dist'
const OUT = 'slides-check'
const VIEWPORTS = {
  pc: { width: 1280, height: 720 },
  phone: { width: 390, height: 844, isMobile: true, hasTouch: true },
}
const TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.mp4': 'video/mp4',
}

/** Percent of a finished slide that may be empty at the bottom before it is mentioned. */
const MAX_BLANK = 40
/** Text on a <Page> that is smaller than this on a phone is a problem, in CSS pixels. */
const MIN_TEXT = 8

const args = process.argv.slice(2)
const allShots = args.includes('--shots')
const wanted = args.filter(a => !a.startsWith('--'))
const decks = readdirSync(join(DIST, 'slides'), { withFileTypes: true })
  .filter(d => d.isDirectory() && (wanted.length === 0 || wanted.includes(d.name)))
  .map(d => d.name)
if (decks.length === 0) throw new Error(`no such deck in ${DIST}/slides`)

const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
  let file = join(DIST, path)
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`

/** Runs in the page: shows one state of a slide and lists what is wrong with it. */
async function inspect(slideNo, step, phone) {
  const frame = () => new Promise(done => requestAnimationFrame(done))
  const slide = document.querySelectorAll('.slide')[slideNo - 1]
  location.hash = `#${slideNo}.${step}`
  // the hash event, the component's render, and the state after its animation
  for (let i = 0; i < 4; i++) await frame()
  for (const a of document.getAnimations()) {
    if (a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY) a.finish()
  }
  await frame()

  const canvas = document.querySelector('[data-deck-stage]')
  const stage = canvas.getBoundingClientRect()
  // the stage is drawn at another size than it is laid out at
  const scale = stage.width / canvas.offsetWidth
  const TOLERANCE = 3 * scale
  const problems = []
  const texts = []
  let smallest = { size: 999 }

  const isBox = style =>
    style.backgroundImage !== 'none' ||
    !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor) ||
    Number.parseFloat(style.borderTopWidth) > 0
  const outside = (r, box) =>
    Math.max(box.left - r.left, r.right - box.right, box.top - r.top, r.bottom - box.bottom)

  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.data.trim()
    const el = node.parentElement
    if (!text || el.closest('[aria-hidden="true"], script, style, svg')) continue
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    // a line's rectangle is taller than its letters, so keep only their height
    const letters = Number.parseFloat(getComputedStyle(el).fontSize) * scale * 0.8
    const rects = [...range.getClientRects()]
      .filter(r => r.width > 1 && r.height > 1)
      .map(({ left, right, top, bottom }) => {
        const trim = Math.max((bottom - top - letters) / 2, 0)
        return { left, right, top: top + trim, bottom: bottom - trim }
      })
    if (rects.length === 0) continue

    const label = text.slice(0, 30)
    const size = Number.parseFloat(getComputedStyle(el).fontSize) * scale * (el.currentCSSZoom ?? 1)
    if (size < smallest.size && el.closest('.deck-page')) smallest = { size, label }
    const worst = box => Math.max(...rects.map(r => outside(r, box)))
    let problem = ''
    let reachable = phone && /auto|scroll/.test(getComputedStyle(slide).overflowY)
    for (let box = el; box !== slide && !problem; box = box.parentElement) {
      const style = getComputedStyle(box)
      if (style.display === 'inline') continue
      // a reader can scroll on a phone, but not while watching a talk
      if (phone && /auto|scroll/.test(style.overflowX + style.overflowY)) {
        reachable = true
        break
      }
      const out = worst(box.getBoundingClientRect())
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
        if (out > TOLERANCE) problem = 'cut off'
      } else if (isBox(style) && out > TOLERANCE) problem = 'out of its box'
      if (style.position === 'absolute' && isBox(style)) break
    }
    if (!problem && !reachable && worst(stage) > TOLERANCE) problem = 'off the slide'
    if (problem) problems.push(`${problem}: ${label}`)
    texts.push({ el, label, rects })
  }

  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const [a, b] = [texts[i], texts[j]]
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue
      const hit = a.rects.some(r =>
        b.rects.some(s => {
          const w = Math.min(r.right, s.right) - Math.max(r.left, s.left)
          const h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)
          return w > TOLERANCE && h > TOLERANCE
        }),
      )
      if (hit) problems.push(`on top of each other: ${a.label} / ${b.label}`)
    }
  }
  const pictures = [...slide.querySelectorAll('img, svg, video, canvas')].map(el => el.getBoundingClientRect())
  const content = [...texts.flatMap(t => t.rects), ...pictures]
  const above = Math.min(...content.map(r => r.top)) - stage.top
  const below = stage.bottom - Math.max(...content.map(r => r.bottom))
  // a few lines in the middle of a slide are meant to have room around them
  const blank = above < stage.height / 4 ? Math.round((100 * below) / stage.height) : 0
  return { step: Number(slide.dataset.currentStep), problems, blank, smallest }
}

async function check(browser, deck, size) {
  const phone = size === 'phone'
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  await page.setViewport(VIEWPORTS[size])
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(`${origin}/slides/${deck}/`, { waitUntil: 'load' })
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'), { timeout: 20000 })
  await page.evaluate(() => document.fonts.ready.then(() => {}))

  const found = []
  const slides = await page.$$eval('.slide', all => all.length)
  for (let no = 1; no <= slides; no++) {
    // asking for too many clicks stops at the last one
    const end = await page.evaluate(inspect, no, 999, phone)
    if (size === 'pc' && end.blank > MAX_BLANK) notes.push(`${deck} #${no} bottom ${end.blank}% is empty`)
    const states = [end]
    for (let step = end.step - 1; step >= 0; step--) states.push(await page.evaluate(inspect, no, step, phone))
    const seen = new Set()
    for (const { step, problems, smallest } of states) {
      if (phone && smallest.size < MIN_TEXT)
        problems.push(`too small to read, ${smallest.size.toFixed(1)}px: ${smallest.label}`)
      const fresh = problems.filter(p => !seen.has(p))
      for (const p of fresh) {
        seen.add(p)
        found.push(`${deck} #${no}.${step} (${size}) ${p}`)
      }
      if (fresh.length > 0 || (allShots && step === end.step)) {
        await page.evaluate(inspect, no, step, phone)
        await page.screenshot({ path: join(OUT, `${deck}-${String(no).padStart(2, '0')}.${step}-${size}.png`) })
      }
    }
  }
  await context.close()
  return { found, slides }
}

rmSync(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })
const browser = await puppeteer.launch({ args: ['--no-sandbox'] })
const jobs = decks.flatMap(deck => Object.keys(VIEWPORTS).map(size => [deck, size]))
const found = []
const notes = []
try {
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const result = await check(browser, ...job)
        console.log(`${job.join(' ')}: ${result.slides} slides, ${result.found.length} problems`)
        found.push(...result.found)
      }
    }),
  )
} finally {
  await browser.close()
  server.close()
}
if (notes.length > 0) console.log(`\nNot an error, but worth a look:\n${notes.sort().join('\n')}`)
if (found.length > 0) {
  console.error(`\n${found.sort().join('\n')}\n\nPictures are in ${OUT}/`)
  process.exitCode = 1
}
