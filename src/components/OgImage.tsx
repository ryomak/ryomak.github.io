import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { siteConfig } from '@/config'
import { getEmojiSvg, getTileColor } from '@utils/emoji-utils'
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from '@utils/og-utils'
import satori from 'satori'
import sharp from 'sharp'

export interface OgCard {
  title: string
  description?: string
  /** Drawn large above the title */
  emoji: string
  /** Defaults to the emoji's pastel color */
  backdrop?: string
  /** Small label in the top right corner, e.g. "Blog" */
  label?: string
  /** Shown bottom right, e.g. the publish date */
  meta?: string
  /** Artwork shown on the right half (path under public/) */
  artwork?: string
}

/** Same colors as the site, see src/layouts/MainGridLayout.astro */
const colors = {
  panel: '#fffdf6',
  jade: '#007a63',
  ink: '#3b3a36',
  muted: '#716e64',
}

const MARGIN = 36
const PANEL_HEIGHT = OG_IMAGE_HEIGHT - MARGIN * 2

const fromRoot = (...parts: string[]) => path.join(process.cwd(), ...parts)

const loadFont = (subset: string) =>
  readFile(
    fromRoot(
      'node_modules/@fontsource/m-plus-rounded-1c/files',
      `m-plus-rounded-1c-${subset}-700-normal.woff`,
    ),
  )

// Read once per build: the Japanese font alone is 1.4 MB.
const assets = Promise.all([
  loadFont('latin'),
  loadFont('japanese'),
  readFile(fromRoot('public/favicon/favicon.png')),
])

const toDataUrl = (data: Buffer, type = 'png') =>
  `data:image/${type};base64,${data.toString('base64')}`

/** Last frame of the preview GIF: the first is often still blank. */
async function loadArtwork(publicPath: string): Promise<string> {
  const file = fromRoot('public', publicPath)
  const { pages = 1 } = await sharp(file).metadata()
  const png = await sharp(file, { page: pages - 1 })
    .resize(PANEL_HEIGHT, PANEL_HEIGHT, { fit: 'cover' })
    .png()
    .toBuffer()
  return toDataUrl(png)
}

function titleSize(title: string, narrow: boolean): number {
  if (narrow) return title.length > 12 ? 46 : 56
  if (title.length <= 16) return 72
  if (title.length <= 36) return 58
  return 48
}

export async function getOgImage(card: OgCard): Promise<Buffer> {
  const [latin, japanese, avatar] = await assets
  const artwork = card.artwork ? await loadArtwork(card.artwork) : undefined
  const emojiSvg = await getEmojiSvg(card.emoji)

  const svg = await satori(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        padding: MARGIN,
        backgroundColor: card.backdrop ?? getTileColor(card.emoji),
        color: colors.ink,
        fontFamily: 'Latin, Japanese',
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          backgroundColor: colors.panel,
          borderRadius: 40,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '48px 56px 44px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              height: 104,
            }}
          >
            {emojiSvg ? (
              <img
                alt=''
                src={toDataUrl(Buffer.from(emojiSvg), 'svg+xml')}
                width={104}
                height={104}
              />
            ) : (
              <div />
            )}
            {card.label ? (
              <div
                style={{
                  padding: '8px 26px 10px',
                  borderRadius: 999,
                  backgroundColor: colors.jade,
                  color: colors.panel,
                  fontSize: 26,
                }}
              >
                {card.label}
              </div>
            ) : (
              <div />
            )}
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
                marginTop: 12,
                fontSize: 26,
                lineHeight: 1.5,
                lineClamp: 1,
                color: colors.muted,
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
              <div style={{ marginLeft: 18, fontSize: 30 }}>
                {siteConfig.title}
              </div>
            </div>
            <div style={{ fontSize: 26, color: colors.muted }}>
              {card.meta ?? ''}
            </div>
          </div>
        </div>
        {artwork && (
          <img
            alt=''
            src={artwork}
            width={PANEL_HEIGHT}
            height={PANEL_HEIGHT}
          />
        )}
      </div>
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
