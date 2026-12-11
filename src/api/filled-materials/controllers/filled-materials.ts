/**
 * GET /api/filled-materials
 *
 * Navigation tree for the website: every topic → category → subcategory combination that
 * is used by at least one published material, wording list, song, video or audio image,
 * plus the dictionary topic ("Słowničk").
 *
 * Each node contains the numeric `id` of the published entry and the `documentId`.
 * Note: in Strapi 5 the numeric id of a draft & publish entry changes every time it is
 * published again – the `documentId` is stable.
 */

type Node = { id: number; documentId: string; title: string }
type TopicNode = Node & { sortingKey: number | null; color: string | null }
type CategoryPath = { topic?: TopicNode | null; category?: Node | null; sub_category?: Node | null }
type Entry = { categories?: CategoryPath[] | null }

/** Dictionary topic: shown in the menu even though it has no category paths. */
const SLOWNIK_TOPIC_ID = 54
const SLOWNIK_TOPIC_TITLE = 'SŁOWNIČK'

const CONTENT_TYPES = [
  'api::material.material',
  'api::wording-list.wording-list',
  'api::song.song',
  'api::video.video',
  'api::audio-image.audio-image'
] as const

const categoryPathPopulate = {
  categories: {
    populate: {
      topic: { fields: ['title', 'sortingKey', 'color'] },
      category: { fields: ['title'] },
      sub_category: { fields: ['title'] }
    }
  }
}

const toTopic = (topic: TopicNode) => ({
  id: topic.id,
  documentId: topic.documentId,
  title: topic.title,
  sortingKey: topic.sortingKey,
  color: topic.color
})

export default {
  topics: async (ctx) => {
    try {
      const results = await Promise.all(
        CONTENT_TYPES.map((uid) =>
          strapi.documents(uid).findMany({
            status: 'published',
            fields: ['id'],
            populate: categoryPathPopulate
          } as never)
        )
      )
      const entries = results.flat() as unknown as Entry[]

      // topicId → { topic, categories: categoryId → { category, subCategories: id → node } }
      const topics = new Map<
        number,
        { topic: TopicNode; categories: Map<number, { category: Node; subCategories: Map<number, Node> }> }
      >()

      for (const entry of entries) {
        for (const path of entry.categories ?? []) {
          if (!path.topic || !path.category) continue

          if (!topics.has(path.topic.id)) {
            topics.set(path.topic.id, { topic: path.topic, categories: new Map() })
          }
          const topicNode = topics.get(path.topic.id)!

          if (!topicNode.categories.has(path.category.id)) {
            topicNode.categories.set(path.category.id, {
              category: path.category,
              subCategories: new Map()
            })
          }
          if (path.sub_category) {
            topicNode.categories
              .get(path.category.id)!
              .subCategories.set(path.sub_category.id, path.sub_category)
          }
        }
      }

      const result = [...topics.values()].map(({ topic, categories }) => ({
        ...toTopic(topic),
        categories: [...categories.values()].map(({ category, subCategories }) => ({
          id: category.id,
          documentId: category.documentId,
          title: category.title,
          subCategories: [...subCategories.values()].map((sub) => ({
            id: sub.id,
            documentId: sub.documentId,
            title: sub.title
          }))
        }))
      }))

      const slownikTopic = (await strapi.documents('api::topic.topic').findFirst({
        status: 'published',
        filters: { $or: [{ id: SLOWNIK_TOPIC_ID }, { title: { $eqi: SLOWNIK_TOPIC_TITLE } }] },
        fields: ['title', 'sortingKey', 'color']
      } as never)) as unknown as TopicNode | null

      if (slownikTopic && !topics.has(slownikTopic.id)) {
        result.push({ ...toTopic(slownikTopic), categories: [] })
      }

      ctx.body = { topics: result }
    } catch (err) {
      strapi.log.error('[filled-materials] failed to build the menu', err)
      ctx.internalServerError('Could not load the menu')
    }
  }
}
