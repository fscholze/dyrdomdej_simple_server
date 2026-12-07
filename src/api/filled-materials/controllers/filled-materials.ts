import _ from 'lodash'

const addIdToArray = (id: any, collection: any[]) => {
  return _.uniq([...collection, id])
}

const WIMMELBILD_ID = 999
const SLOWNIK_TOPIC_ID = 54

export default {
  topics: async (ctx, next) => {
    try {
      const materials = await strapi.documents('api::material.material').findMany({
        filters: {
          $and: [
            // {
            //   isLive: {$eq: true},
            // },
            // {
            //   topics:  {$gt:0}
            // },
          ]
        },
        populate: 'categories.topic,categories.category,categories.sub_category'
      })

      const wordingLists = await strapi.documents('api::wording-list.wording-list').findMany({
        filters: {
          $and: [
            // {
            //   isLive: {$eq: true},
            // },
            // {
            //   topics:  {$gt:0}
            // },
          ]
        },
        populate: 'categories.topic,categories.category,categories.sub_category'
      })

      const songs = await strapi.documents('api::song.song').findMany({
        filters: {
          $and: [
            // {
            //   isLive: {$eq: true},
            // },
            // {
            //   topics:  {$gt:0}
            // },
          ]
        },
        populate: 'categories.topic,categories.category,categories.sub_category'
      })

      const videos = await strapi.documents('api::video.video').findMany({
        filters: {
          $and: [
            // {
            //   isLive: {$eq: true},
            // },
            // {
            //   topics:  {$gt:0}
            // },
          ]
        },
        populate: 'categories.topic,categories.category,categories.sub_category'
      })

      const audioImages = await strapi.documents('api::audio-image.audio-image').findMany({
        populate: 'categories.topic,categories.category,categories.sub_category'
      })

      const mappedTopics = new Map()
      const collectionTopics = new Map()
      const collectionCategories = new Map()
      const collectionSubCategories = new Map()

      const collection = [...materials, ...wordingLists, ...songs, ...videos, ...audioImages]

      await collection.forEach((material) => {
        const categories = material.categories
        //      |-cat1
        //        |-cat2
        //          |-cat3
        categories.forEach((item) => {
          if (item.topic && item.category) {
            const topicId = item.topic.id
            const categoryId = item.category.id
            const subCategoryId = item.sub_category?.id || null

            collectionTopics.set(topicId, item.topic)
            collectionCategories.set(categoryId, item.category)
            collectionSubCategories.set(subCategoryId, item.sub_category)

            if (mappedTopics.has(topicId)) {
              const oldTopicMap = mappedTopics.get(topicId)
              if (oldTopicMap.has(categoryId)) {
                const oldCategoryArray = oldTopicMap.get(categoryId)
                const newCategoryArray = subCategoryId
                  ? addIdToArray(subCategoryId, oldCategoryArray)
                  : oldCategoryArray
                oldTopicMap.set(categoryId, newCategoryArray)
              } else {
                oldTopicMap.set(categoryId, subCategoryId ? [subCategoryId] : [])
              }
              mappedTopics.set(topicId, oldTopicMap)
            } else {
              const newCatSubMap = new Map()
              newCatSubMap.set(categoryId, subCategoryId ? [subCategoryId] : [])
              mappedTopics.set(topicId, newCatSubMap)
            }
          }
        })
      })

      const slownikTopic = await strapi.documents('api::topic.topic').findFirst({
        filters: { id: SLOWNIK_TOPIC_ID }
      })

      const jsonResult = []
      mappedTopics.forEach((value, key) => {
        const mappedTopic = {}
        mappedTopic['id'] = key
        mappedTopic['title'] = collectionTopics.get(key).title
        mappedTopic['sortingKey'] = collectionTopics.get(key).sortingKey
        mappedTopic['color'] = collectionTopics.get(key).color

        const mappedCategories = []
        value.forEach((subValue, subKey) => {
          const mappedCategory = {}
          mappedCategory['id'] = subKey
          mappedCategory['title'] = collectionCategories.get(subKey).title
          mappedCategory['subCategories'] = subValue.map((subCategoryId) => {
            return {
              id: subCategoryId,
              title: collectionSubCategories.get(subCategoryId).title
            }
          })
          mappedCategories.push(mappedCategory)
        })
        mappedTopic['categories'] = mappedCategories
        jsonResult.push(mappedTopic)
      })
      const result = {
        topics: [...jsonResult]
      }

      if (slownikTopic)
        result.topics.push({
          id: slownikTopic.id,
          title: slownikTopic.title,
          sortingKey: slownikTopic.sortingKey,
          color: slownikTopic.color,
          categories: []
        })

      ctx.body = result
    } catch (err) {
      ctx.body = err
    }
  }
}
