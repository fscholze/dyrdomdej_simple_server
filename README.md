# dyrdomdej.de – API (Strapi 5)

Headless CMS for [dyrdomdej.de](https://dyrdomdej.de). The website (`../webapp`) reads
the content through the REST API (`https://data-v2-new.dyrdomdej.de/api/...`).

## Requirements

- Node.js 22–24 (`.nvmrc`: 24, production runs 24.x)
- PostgreSQL

## Setup

```bash
nvm use            # Node 24
npm ci
cp .env.example .env   # fill in DATABASE_URL and the secrets
npm run develop        # admin panel: http://localhost:1337/admin
```

| Command           | Description                                |
| ----------------- | ------------------------------------------ |
| `npm run develop` | Development with auto reload               |
| `npm run build`   | Build the admin panel + compile TypeScript |
| `npm run start`   | Start the built app (production)           |

## Custom endpoints

- `GET /api/filled-materials` – navigation tree (topics → categories → subcategories) of
  all published content, public. Every node has `id` and `documentId`.
- `GET /api/search?word=…` – search over materials, songs, videos and wording lists
  (needs an API token with `search.findAll`).

Note: in Strapi 5 the numeric `id` of a draft & publish entry changes every time it is
published again; the `documentId` is stable. The website handles both.

## Upgrade Strapi 4 → 5 (one-time, on the production server)

Strapi 5 **migrates the database on its first start, irreversibly** (new `document_id`
columns, a draft copy of every published entry, …). A Strapi 4 instance can't use the
database afterwards.

1. **Backup** the database and the uploads (and keep them):
   ```bash
   pg_dump -Fc "$DATABASE_URL" -f dyrdomdej-before-strapi5.dump
   tar czf uploads-before-strapi5.tgz public/uploads
   ```
2. Node.js 24 on the server (`node --version`), pm2 running.
3. `.env`: add `ENCRYPTION_KEY` and `TRANSFER_TOKEN_SALT` (new random values), check
   `WEBSITE_URL` (with `NODE_ENV=production` the settings from
   `config/env/production/` are used). The other secrets stay the same – otherwise
   existing API tokens and logins become invalid.
4. Deploy: `git pull`, `npm ci`, `NODE_ENV=production npm run build`,
   `npm run pm2:restart:app` (this is what the GitHub workflow does on every push to
   `main`). The first start runs the migration – watch the log (`pm2 logs`).
5. Check: admin login, a few entries incl. the CKEditor fields, Settings → API Tokens
   (the website token must still work), Users & Permissions → Public role
   (`filled-materials` is public), `GET /api/filled-materials`, the website.

Rollback: stop pm2, restore the dump (`pg_restore --clean -d "$DATABASE_URL" …`), check
out the last Strapi 4 commit, `npm ci && npm run build`, restart.

The website (`../webapp`) understands Strapi 4 and Strapi 5 responses, so there is no
required order – deploying the website first is the safer option.
