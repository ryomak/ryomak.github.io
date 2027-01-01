/**
 * Every folder in themes/ is a theme; there is no list to keep.
 *
 *   theme.css       its look, under .deck-theme-<folder>
 *   Stage.astro     scenery around the slides (optional)
 *   Backdrop.astro  what fills the window behind the stage (optional)
 *   Others.astro    parts for its slides. One with the name of a shared part,
 *                   such as Flow.astro, takes its place.
 */
import type { AstroComponentFactory } from 'astro/runtime/server/index.js'

type Part = { default: AstroComponentFactory }
import.meta.glob('./themes/*/theme.css', { eager: true })
const shared = import.meta.glob<Part>('./parts/*.astro', { eager: true })
const themed = import.meta.glob<Part>('./themes/*/[A-Z]*.{astro,tsx}', {
  eager: true,
})
const folders = Object.keys(import.meta.glob('./themes/*/theme.css')).map(
  path => path.split('/')[2],
)
const nameOf = (path: string) =>
  path.split('/').pop()?.replace(/\.\w+$/, '') ?? ''

/** The look used when a deck names no theme; it lives in styles/deck.css. */
export const DEFAULT_THEME = 'midnight'

export function loadTheme(name: string) {
  if (name !== DEFAULT_THEME && !folders.includes(name))
    throw new Error(
      `No slide theme "${name}". There are: ${[DEFAULT_THEME, ...folders].join(', ')}`,
    )
  const pick = (files: Record<string, Part>, folder: string) =>
    Object.entries(files)
      .filter(([path]) => path.startsWith(folder))
      .map(([path, part]) => [nameOf(path), part.default])
  const { Stage, Backdrop, ...own } = Object.fromEntries(
    pick(themed, `./themes/${name}/`),
  ) as Record<string, AstroComponentFactory>
  return {
    Stage,
    Backdrop,
    parts: { ...Object.fromEntries(pick(shared, './parts/')), ...own },
  }
}
