import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { siteConfig } from '@/config'
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from '@utils/og-utils'
import satori from 'satori'
import sharp from 'sharp'

export interface OgCard {
  title: string
  description?: string
  /** Small label above the title, e.g. "Blog" */
  label?: string
  /** Shown bottom right, e.g. the publish date */
  meta?: string
  /** Slide theme name; everything else uses the site palette */
  theme?: string
  /** Artwork shown on the right half (path under public/) */
  artwork?: string
}

interface Palette {
  bg: string
  ink: string
  muted: string
  accent: string
  wash: string
}

const sitePalette: Palette = {
  bg: '#100f0e',
  ink: '#ece7dc',
  muted: '#8a857a',
  accent: '#ece7dc',
  wash: 'rgba(236, 231, 220, 0.09)',
}

/** Mirrors the .deck-theme-* variables in src/styles/slides.css */
const deckPalettes: Record<string, Palette> = {
  midnight: {
    ...sitePalette,
    accent: '#7fe6ff',
    wash: 'rgba(127, 230, 255, 0.16)',
  },
  paper: {
    bg: '#f7f3ea',
    ink: '#1f2524',
    muted: '#64706c',
    accent: '#0f8b8d',
    wash: 'rgba(15, 139, 141, 0.16)',
  },
  studio: {
    bg: '#111318',
    ink: '#f0f3f6',
    muted: '#9aa3ad',
    accent: '#ff4d8d',
    wash: 'rgba(255, 77, 141, 0.18)',
  },
  terminal: {
    bg: '#050806',
    ink: '#d8ffe2',
    muted: '#6f947a',
    accent: '#33ff77',
    wash: 'rgba(51, 255, 119, 0.15)',
  },
  sunset: {
    bg: '#241a20',
    ink: '#fff1e8',
    muted: '#c6a8a1',
    accent: '#ff8f70',
    wash: 'rgba(255, 143, 112, 0.18)',
  },
}

const fromRoot = (...parts: string[]) => path.join(process.cwd(), ...parts)

const loadFont = (subset: string) =>
  readFile(
    fromRoot(
      'node_modules/@fontsource/noto-sans-jp/files',
      `noto-sans-jp-${subset}-700-normal.woff`,
    ),
  )

// Read once per build: the Japanese font alone is 1.6 MB.
const assets = Promise.all([
  loadFont('latin'),
  loadFont('japanese'),
  readFile(fromRoot('public/favicon/favicon.png')),
])

const toDataUrl = (png: Buffer) =>
  `data:image/png;base64,${png.toString('base64')}`

/** Last frame of the preview GIF: the first is often still blank. */
async function loadArtwork(publicPath: string): Promise<string> {
  const file = fromRoot('public', publicPath)
  const { pages = 1 } = await sharp(file).metadata()
  const png = await sharp(file, { page: pages - 1 })
    .resize(OG_IMAGE_HEIGHT, OG_IMAGE_HEIGHT, { fit: 'cover' })
    .png()
    .toBuffer()
  return toDataUrl(png)
}

function titleSize(title: string, narrow: boolean): number {
  if (narrow) return title.length > 12 ? 52 : 64
  if (title.length <= 16) return 84
  if (title.length <= 36) return 66
  return 54
}

export async function getOgImage(card: OgCard): Promise<Buffer> {
  const [latin, japanese, avatar] = await assets
  const artwork = card.artwork ? await loadArtwork(card.artwork) : undefined
  const palette = (card.theme && deckPalettes[card.theme]) || sitePalette

  const svg = await satori(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        backgroundColor: palette.bg,
        backgroundImage: `radial-gradient(circle at 85% 10%, ${palette.wash}, transparent 55%)`,
        color: palette.ink,
        fontFamily: 'Latin, Japanese',
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px 56px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', height: 36 }}>
          <div
            style={{ width: 40, height: 4, backgroundColor: palette.accent }}
          />
          <div style={{ marginLeft: 20, fontSize: 26, color: palette.accent }}>
            {card.label ?? ''}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'block',
              fontSize: titleSize(card.title, Boolean(artwork)),
              lineHeight: 1.35,
              lineClamp: 3,
              textWrap: 'balance',
              wordBreak: 'break-word',
            }}
          >
            {card.title}
          </div>
          <div
            style={{
              display: 'block',
              marginTop: 20,
              fontSize: 28,
              lineHeight: 1.6,
              lineClamp: 2,
              color: palette.muted,
            }}
          >
            {card.description ?? ''}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <img
              alt=''
              src={toDataUrl(avatar)}
              width={60}
              height={60}
              style={{ borderRadius: 30 }}
            />
            <div style={{ marginLeft: 20, fontSize: 32 }}>
              {siteConfig.title}
            </div>
          </div>
          <div style={{ fontSize: 26, color: palette.muted }}>
            {card.meta ?? ''}
          </div>
        </div>
      </div>
      {artwork && (
        <img
          alt=''
          src={artwork}
          width={OG_IMAGE_HEIGHT}
          height={OG_IMAGE_HEIGHT}
        />
      )}
    </div>,
    {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      fonts: [
        { name: 'Latin', data: latin, weight: 700, style: 'normal' },
        { name: 'Japanese', data: japanese, weight: 700, style: 'normal' },
      ],
    },
  )

  return sharp(Buffer.from(svg)).png().toBuffer()
}
