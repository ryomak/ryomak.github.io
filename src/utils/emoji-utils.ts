import { readFile } from 'node:fs/promises'
import path from 'node:path'

/** Flat pastel colors behind emoji. Also exposed as --tile-1 to --tile-6. */
export const TILE_COLORS = [
  '#fff1a8',
  '#bfeadb',
  '#d3e8f8',
  '#fbdcdc',
  '#ffe0c2',
  '#e5dcf5',
]

/** Jade, the site's main color; used for cards that aren't one article. */
export const JADE_TILE = TILE_COLORS[1]

/** The same emoji always gets the same color. */
export function getTileColor(emoji: string): string {
  return TILE_COLORS[(emoji.codePointAt(0) ?? 0) % TILE_COLORS.length]
}

/**
 * Twemoji drawing of an emoji, so it looks the same on every device.
 * Undefined when Twemoji has no drawing for it. Build time only.
 */
export async function getEmojiSvg(emoji: string): Promise<string | undefined> {
  // Twemoji file names drop the variation selector unless it is part of a
  // ZWJ sequence.
  const text = emoji.includes('\u200d') ? emoji : emoji.replace(/\ufe0f/g, '')
  const name = [...text].map(c => c.codePointAt(0)?.toString(16)).join('-')
  const file = path.join(
    process.cwd(),
    'node_modules/@twemoji/svg',
    `${name}.svg`,
  )
  return readFile(file, 'utf8').catch(() => undefined)
}
