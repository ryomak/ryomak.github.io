import { getCollection } from 'astro:content'
import { profileConfig, siteConfig } from '@/config'
import { type OgCard, getOgImage } from '@components/OgImage'
import { DEFAULT_POST_EMOJI, DEFAULT_SLIDE_EMOJI } from '@constants/constants'
import { JADE_TILE } from '@utils/emoji-utils'
import { OG_DEFAULT_KEY, ogKey, ogSections } from '@utils/og-utils'
import type { APIContext } from 'astro'
import { arts, getArtWasmName } from '../../../art/data/data'

const isVisible = ({ data }: { data: { draft?: boolean } }) =>
  import.meta.env.DEV || !data.draft

const formatDate = (date: Date) => date.toISOString().slice(0, 10)

export async function getStaticPaths() {
  const posts = await getCollection('posts', isVisible)
  const slides = await getCollection('slides', isVisible)

  const cards: [key: string, card: OgCard][] = [
    [
      OG_DEFAULT_KEY,
      {
        title: siteConfig.title,
        description: profileConfig.bio,
        emoji: '👋',
        backdrop: JADE_TILE,
      },
    ],
    ...Object.entries(ogSections).map(([name, card]): [string, OgCard] => [
      ogKey.section(name),
      { ...card, backdrop: JADE_TILE },
    ]),
    ...posts.map(({ slug, data }): [string, OgCard] => [
      ogKey.post(slug),
      {
        title: data.title,
        description: data.description,
        emoji: data.emoji ?? DEFAULT_POST_EMOJI,
        label: data.category ?? 'Blog',
        meta: formatDate(data.published),
      },
    ]),
    ...slides.map(({ slug, data }): [string, OgCard] => [
      ogKey.slide(slug),
      {
        title: data.title,
        description: data.description,
        emoji: data.emoji ?? DEFAULT_SLIDE_EMOJI,
        label: 'Slides',
        meta: formatDate(data.published),
      },
    ]),
    ...arts.map((art): [string, OgCard] => [
      ogKey.art(getArtWasmName(art)),
      {
        title: art.name,
        emoji: '🎨',
        label: 'Art',
        meta: art.at,
        artwork: `art/${art.language}/${art.name}/art.gif`,
      },
    ]),
  ]

  return cards.map(([slug, card]) => ({ params: { slug }, props: { card } }))
}

export async function GET({ props }: APIContext<{ card: OgCard }>) {
  return new Response(await getOgImage(props.card), {
    headers: { 'content-type': 'image/png' },
  })
}
