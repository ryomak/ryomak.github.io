// トップの3Dメニューの行き先。モデルの形は models.ts の MODELS に同じ id で定義する。
export type MenuItemId = 'blog' | 'slides' | 'art' | 'logs' | 'github'

export type MenuItem = {
  id: MenuItemId
  label: string
  /** 3Dを表示できないときのタイルに出す説明 */
  note: string
  href: string
  external?: boolean
}

export const menuItems: MenuItem[] = [
  { id: 'blog', label: 'Blog', note: '技術記事と日々の記録', href: '/blog/' },
  { id: 'slides', label: 'Slides', note: '発表や勉強の資料', href: '/slides/' },
  { id: 'art', label: 'Art', note: 'コードで描いた絵', href: '/art/' },
  { id: 'logs', label: 'Logs', note: 'すべての記事の一覧', href: '/archive/' },
  {
    id: 'github',
    label: 'GitHub',
    note: '公開しているコード',
    href: 'https://github.com/ryomak',
    external: true,
  },
]
