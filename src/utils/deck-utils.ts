import { DEFAULT_SLIDE_EMOJI } from '@constants/constants'
import { getCollection } from 'astro:content'

/** One row of a slide list: a deck on this site, or a talk hosted elsewhere. */
export type DeckEntry = {
  href: string
  emoji: string
  title: string
  published: Date
  description?: string
  event?: string
  /** theme of a deck on this site, or where an external deck is hosted */
  label: string
  draft: boolean
  external: boolean
}

/** Decks in src/content/slides and talks in src/content/talks, newest first. */
export async function getSortedDecks({
  includeDrafts = false,
} = {}): Promise<DeckEntry[]> {
  const slides = await getCollection(
    'slides',
    ({ data }) => includeDrafts || !data.draft,
  )
  const talks = await getCollection('talks')

  return [
    ...slides.map(({ slug, data }) => ({
      href: `/slides/${slug}/`,
      emoji: data.emoji ?? DEFAULT_SLIDE_EMOJI,
      title: data.title,
      published: data.published,
      description: data.description,
      event: data.event,
      label: data.theme,
      draft: data.draft ?? false,
      external: false,
    })),
    ...talks.map(({ data }) => ({
      href: data.link,
      emoji: data.emoji ?? DEFAULT_SLIDE_EMOJI,
      title: data.title,
      published: data.published,
      description: data.description,
      event: data.event,
      label: 'Speaker Deck',
      draft: false,
      external: true,
    })),
  ].sort((a, b) => b.published.valueOf() - a.published.valueOf())
}
