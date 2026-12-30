/** OGP images are generated at build time by src/pages/og/[...slug].png.ts. */
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

/** Image for any page that has neither its own card nor a section card. */
export const OG_DEFAULT_KEY = 'none'

/** Top-level pages; their sub pages (pagination, tags...) share the card. */
export const ogSections: Record<
  string,
  { title: string; description: string; emoji: string }
> = {
  archive: { title: 'Logs', description: '投稿の一覧', emoji: '🗓️' },
  blog: { title: 'Blog', description: '技術記事・日々の記録', emoji: '📝' },
  art: {
    title: 'Art',
    description: 'Go で描くクリエイティブコーディング',
    emoji: '🎨',
  },
  slides: { title: 'Slides', description: '登壇資料とスライド', emoji: '🖥️' },
  'portfolio-3d': {
    title: '3D Portfolio',
    description: 'Backend Engineer Portfolio',
    emoji: '🏙️',
  },
}

export const ogKey = {
  post: (slug: string) => slug,
  slide: (slug: string) => `slides/${slug}`,
  art: (id: string) => `art/${id}`,
  section: (name: string) => `pages/${name}`,
}

/** Maps a page's pathname to the image generated for it. */
export function getOgImagePath(pathname: string): string {
  const [section, ...rest] = decodeURIComponent(pathname)
    .split('/')
    .filter(Boolean)

  let key = OG_DEFAULT_KEY
  if (section === 'posts' && rest.length > 0) {
    key = ogKey.post(rest.join('/'))
  } else if (section === 'slides' && rest.length > 0) {
    key = ogKey.slide(rest.join('/'))
  } else if (section === 'art' && rest[0] === 'detail') {
    key = ogKey.art(rest.slice(1).join('/'))
  } else if (section && section in ogSections) {
    key = ogKey.section(section)
  }
  return `/og/${key}.png`
}
