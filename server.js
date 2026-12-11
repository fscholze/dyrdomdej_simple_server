// Starts the compiled Strapi app (run `npm run build` first). Used e.g. by pm2 (app.json).
const { createStrapi } = require('@strapi/strapi')

createStrapi({ distDir: './dist' }).start()
