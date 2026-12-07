/**
 * GET /api/search?word=…
 *
 * Full-text-ish search over published materials, songs, videos and wording lists
 * (title, song text, topic/category titles, keywords).
 *
 * The response keeps the Strapi 4 shape (`{ id, attributes }`) the website was built for;
 * the website also understands the flat Strapi 5 shape.
 */

import { isSimilar } from '../../../helper/parse-strings'

type Titled = { title?: string | null }
type SearchEntry = {
  id: number
  documentId: string
  title?: string | null
  text?: string | null
  cover?: unknown
  downloads?: unknown[] | null
  words?: unknown
  keywords?: Titled[] | null
  categories?: { topic?: Titled | null; category?: Titled | null }[] | null
}

const basePopulate = {
  keywords: { fields: ['title'] },
  categories: { populate: { topic: { fields: ['title'] }, category: { fields: ['title'] } } }
}

const matches = (entry: SearchEntry, word: string, { searchText = false } = {}) =>
  isSimilar(entry.title, word) ||
  (searchText && isSimilar(entry.text, word)) ||
  (entry.categories ?? []).some(
    (c) => isSimilar(c.topic?.title, word) || isSimilar(c.category?.title, word)
  ) ||
  (entry.keywords ?? []).some((k) => isSimilar(k.title, word))

/** Strapi 4 response shape for media/relations, as returned by this endpoint before. */
const withV4Media = (entry: SearchEntry) => ({
  id: entry.id,
  attributes: {
    ...entry,
    cover: { data: entry.cover ? { attributes: entry.cover } : null },
    downloads: entry.downloads
      ? entry.downloads.map((d) => ({ data: { attributes: d } }))
      : { data: null }
  }
})

const find = async (uid: string, populate: Record<string, unknown>) =>
  (await strapi.documents(uid as never).findMany({
    status: 'published',
    populate
  } as never)) as unknown as SearchEntry[]

export default {
  findAll: async (ctx) => {
    const word = String(ctx.query.word ?? '')
      .trim()
      .toLowerCase()
    if (!word) {
      ctx.body = { materials: [], songs: [], videos: [], wordingLists: [] }
      return
    }

    try {
      const [materials, songs, videos, wordingLists] = await Promise.all([
        find('api::material.material', { ...basePopulate, cover: true, downloads: true }),
        find('api::song.song', { ...basePopulate, cover: true, downloads: true }),
        find('api::video.video', basePopulate),
        find('api::wording-list.wording-list', { ...basePopulate, words: true, cover: true })
      ])

      ctx.body = {
        materials: materials.filter((m) => matches(m, word)).map(withV4Media),
        songs: songs.filter((s) => matches(s, word, { searchText: true })).map(withV4Media),
        videos: videos
          .filter((v) => matches(v, word))
          .map((v) => ({ id: v.id, attributes: { ...v } })),
        wordingLists: wordingLists.filter((w) => matches(w, word)).map(withV4Media)
      }
    } catch (err) {
      strapi.log.error('[search] failed', err)
      ctx.internalServerError('Search failed')
    }
  }
}
