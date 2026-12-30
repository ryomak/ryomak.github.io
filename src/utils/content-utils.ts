import I18nKey from '@i18n/i18nKey'
import { i18n } from '@i18n/translation'
import { getCollection, getEntry, CollectionEntry } from 'astro:content'

export async function getSortedPosts(category?: string) {
  let allBlogPosts = await getCollection('posts', ({ data }) => {
    const isDraftDisplay = import.meta.env.PROD ? data.draft !== true : true
    const isCategoryOK = category ? data.category === category : true
    return isDraftDisplay && isCategoryOK
  })

  // Worksが指定された場合はfeedを取得しない
  if (category !== 'Works') {
    const feedItems = await getCollection('feed', ({ data }) => {
      return true
    })

    allBlogPosts = [...allBlogPosts, ...feedItems]
  }

  const sorted = allBlogPosts.sort((a, b) => {
    const dateA = new Date(a.data.published)
    const dateB = new Date(b.data.published)
    return dateA > dateB ? -1 : 1
  })

  // External articles have no page here, so prev/next skips over them.
  const ownPosts = sorted.filter(post => !post.data.external)
  for (let i = 1; i < ownPosts.length; i++) {
    ownPosts[i].data.nextSlug = ownPosts[i - 1].slug
    ownPosts[i].data.nextTitle = ownPosts[i - 1].data.title
  }
  for (let i = 0; i < ownPosts.length - 1; i++) {
    ownPosts[i].data.prevSlug = ownPosts[i + 1].slug
    ownPosts[i].data.prevTitle = ownPosts[i + 1].data.title
  }

  return sorted
}

export type Tag = {
  name: string
  count: number
}

export async function getTagList(): Promise<Tag[]> {
  let allBlogPosts = await getCollection('posts', ({ data }) => {
    return import.meta.env.PROD ? data.draft !== true : true
  })

  const feedItems = await getCollection('feed', ({ data }) => {
    return true
  })

  allBlogPosts = [...allBlogPosts, ...feedItems]

  const countMap: { [key: string]: number } = {}
  allBlogPosts.map(post => {
    post.data.tags.map((tag: string) => {
      if (!countMap[tag]) countMap[tag] = 0
      countMap[tag]++
    })
  })

  // sort tags
  const keys: string[] = Object.keys(countMap).sort((a, b) => {
    return a.toLowerCase().localeCompare(b.toLowerCase())
  })

  return keys.map(key => ({ name: key, count: countMap[key] }))
}

export type Category = {
  name: string
  count: number
}

export async function getCategoryList(): Promise<Category[]> {
  let allBlogPosts = await getCollection('posts', ({ data }) => {
    return import.meta.env.PROD ? data.draft !== true : true
  })

  const feedItems = await getCollection('feed', ({ data }) => {
    return true
  })

  allBlogPosts = [...allBlogPosts, ...feedItems]

  const count: { [key: string]: number } = {}
  allBlogPosts.map(post => {
    if (!post.data.category) {
      const ucKey = i18n(I18nKey.uncategorized)
      count[ucKey] = count[ucKey] ? count[ucKey] + 1 : 1
      return
    }
    count[post.data.category] = count[post.data.category]
      ? count[post.data.category] + 1
      : 1
  })

  const lst = Object.keys(count).sort((a, b) => {
    return a.toLowerCase().localeCompare(b.toLowerCase())
  })

  const ret: Category[] = []
  for (const c of lst) {
    ret.push({ name: c, count: count[c] })
  }
  return ret
}
