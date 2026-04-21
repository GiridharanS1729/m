# Static Harbor Worker

Cloudflare Workers backend for the Static Harbor dashboard. It uses Hono, Cloudflare KV for static files, Cloudflare D1 for metadata/analytics, and JWT admin authentication.

## What This Worker Does

- Authenticates the admin with `POST /api/auth/login`.
- Stores static site files in KV under versioned keys.
- Stores site, deployment, file, and analytics metadata in D1.
- Serves live sites from `/:slug`.
- Serves optional version previews from `/:slug/_versions/vN`.
- Provides protected APIs for sites, uploads, editor saves, publish, rollback, downloads, and analytics.

## Cloudflare Resources Used

Current bindings in [wrangler.toml](./wrangler.toml):

```toml
name = "api"
main = "src/index.js"
compatibility_date = "2025-05-08"

[[kv_namespaces]]
binding = "STATIC_SITES"
id = "21fc0d56d70e405588e1552c93526f53"

[[d1_databases]]
binding = "DB"
database_name = "api-db"
database_id = "c605e26d-0f72-4c77-9970-0c712c18cd4f"
```

Runtime secrets:

```txt
JWT_SECRET
ADMIN_USER
ADMIN_PASS
```

The code only reads secrets from `c.env`. Do not use `process.env` in Workers code.

## Cloudflare Dashboard Setup

Use the dashboard for production resources if you prefer UI setup.

1. Go to Cloudflare Dashboard.
2. Open **Workers & Pages**.
3. Create or open the Worker named `api`.
4. Open **Settings**.
5. Open **Bindings** or **Variables and Secrets**, depending on the dashboard layout.
6. Add a KV namespace binding:
   - Binding name: `STATIC_SITES`
   - Namespace: your static sites KV namespace
7. Add a D1 database binding:
   - Binding name: `DB`
   - Database: `api-db`
8. Add production secrets:
   - `JWT_SECRET`
   - `ADMIN_USER`
   - `ADMIN_PASS`
9. Deploy the Worker from the terminal with `npm run deploy`.

If you create KV/D1 in the dashboard, copy their IDs into `wrangler.toml`.

## Terminal Setup

Run commands from this folder:

```bash
cd worker
```

Install dependencies:

```bash
npm install
```

Login to Cloudflare:

```bash
npx wrangler login
```

Check who is logged in:

```bash
npx wrangler whoami
```

## Create Cloudflare Resources From Terminal

Create a KV namespace:

```bash
npx wrangler kv namespace create STATIC_SITES
```

Copy the returned `id` into `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "STATIC_SITES"
id = "paste-id-here"
```

Create a D1 database:

```bash
npx wrangler d1 create api-db
```

Copy the returned `database_id` into `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "api-db"
database_id = "paste-database-id-here"
```

## Local Development Environment

Create `worker/.dev.vars`:

```bash
cat > .dev.vars <<'EOF'
JWT_SECRET=change-this-local-secret
ADMIN_USER=admin
ADMIN_PASS=change-this-local-password
EOF
```

Do not commit `.dev.vars`.

Run the Worker locally:

```bash
npm run dev
```

The local Worker usually runs at:

```txt
http://localhost:8787
```

Test local login:

```bash
curl -i -X POST http://localhost:8787/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"change-this-local-password"}'
```

Use the returned token:

```bash
TOKEN="paste-token-here"

curl -i http://localhost:8787/api/sites \
  -H "Authorization: Bearer $TOKEN"
```

## Production Secrets

Set secrets in Cloudflare with Wrangler:

```bash
npx wrangler secret put JWT_SECRET
npx wrangler secret put ADMIN_USER
npx wrangler secret put ADMIN_PASS
```

You will be prompted to paste each value.

Important: `wrangler secret put` updates the Worker secret in Cloudflare. Keep production values out of `.env`, `.dev.vars`, git, and logs.

## Deploy

Dry run before deploying:

```bash
npm run dry-run
```

Deploy to Cloudflare:

```bash
npm run deploy
```

Equivalent raw Wrangler command:

```bash
npx wrangler deploy
```

Production URL:

```txt
https://api.giridharans1729.workers.dev
```

## Useful Wrangler Commands

Show Worker deployments:

```bash
npx wrangler deployments list
```

Tail production logs:

```bash
npx wrangler tail
```

List D1 databases:

```bash
npx wrangler d1 list
```

Run a D1 query remotely:

```bash
npx wrangler d1 execute api-db --remote --command "SELECT slug, active_version FROM sites;"
```

Run a D1 query locally:

```bash
npx wrangler d1 execute api-db --local --command "SELECT name FROM sqlite_master WHERE type='table';"
```

List KV namespaces:

```bash
npx wrangler kv namespace list
```

List KV keys for a site:

```bash
npx wrangler kv key list --binding STATIC_SITES --prefix "sites:my-site:" --remote
```

Read a KV value:

```bash
npx wrangler kv key get "sites:my-site:v1:index.html" --binding STATIC_SITES --remote
```

Delete a KV key:

```bash
npx wrangler kv key delete "sites:my-site:v1:index.html" --binding STATIC_SITES --remote
```

## API Quick Reference

Public:

```txt
POST /api/auth/login
GET  /:slug
GET  /:slug/path/to/file.css
GET  /:slug/_versions/v1
```

Protected:

```txt
GET    /api/auth/me
GET    /api/sites
GET    /api/sites/:slug
DELETE /api/sites/:slug
POST   /api/sites/:slug/upload
GET    /api/sites/:slug/files
GET    /api/sites/:slug/file?path=index.html
PUT    /api/sites/:slug/file
DELETE /api/sites/:slug/file?path=index.html
POST   /api/sites/:slug/publish
POST   /api/sites/:slug/rollback
GET    /api/sites/:slug/versions
GET    /api/sites/:slug/download
GET    /api/analytics
```

Protected requests must include:

```txt
Authorization: Bearer <jwt-token>
```

## Upload And Version Model

Upload creates a deployment version immediately.

Single-file uploads:

- A single `.html` or `.htm` file can have any filename and is published as `index.html`.
- A single `.jsx` file can have any filename and is wrapped into a generated `index.html`.
- Single JSX uploads should define an `App` component, export a default component, or render to `#root`.
- JSX uploads are intended for simple one-file React demos. External package imports are not bundled; use React hooks from `react` only.

Editor Save:

- Saves file content as a draft in KV.
- Does not change the public site.
- Does not create a deployment version.

Editor Publish:

- Copies the current live version.
- Applies draft edits.
- Creates a new deployment version.
- Updates `sites.active_version`.
- Clears drafts.

Rollback or Deploy selected version:

- Updates `sites.active_version`.
- The normal public URL continues to be `/:slug`.
- No version is added to the normal URL.

Preview older versions:

```txt
/:slug/_versions/v1
/:slug/_versions/v2/path/to/file.css
```

## D1 Tables

Tables are created automatically at runtime by `ensureSchema()`:

```txt
sites
deployments
files
analytics_events
```

This project currently does not use D1 migrations. The Worker creates missing tables and analytics columns automatically.

## Troubleshooting

### Login returns 500

Check secrets:

```bash
npx wrangler secret put JWT_SECRET
npx wrangler secret put ADMIN_USER
npx wrangler secret put ADMIN_PASS
```

For local dev, check `.dev.vars` exists in the `worker/` folder.

### Protected API returns 401

Make sure the request has:

```txt
Authorization: Bearer <token>
```

Log in again and use a fresh token.

### JWT says algorithm required

This project signs and verifies with `HS256` explicitly:

```js
sign(payload, c.env.JWT_SECRET, "HS256")
verify(token, c.env.JWT_SECRET, "HS256")
```

### D1 or KV binding missing

Check `wrangler.toml` binding names:

```txt
STATIC_SITES
DB
```

These names must match the code exactly.

### Analytics is empty

Analytics only records public hosted-site requests:

```txt
/:slug
/:slug/some-page.html
```

Dashboard API calls do not count as site visits.

### Version preview does not work

Check that the deployment exists:

```bash
npx wrangler d1 execute api-db --remote --command "SELECT version FROM deployments WHERE site_slug='my-site';"
```

Preview URL format:

```txt
https://api.giridharans1729.workers.dev/my-site/_versions/v1
```

## Official Docs

- Cloudflare Wrangler commands: https://developers.cloudflare.com/workers/wrangler/commands/
- Cloudflare Workers deploy commands: https://developers.cloudflare.com/workers/wrangler/commands/workers/
- Cloudflare Workers secrets: https://developers.cloudflare.com/workers/configuration/secrets/
- Cloudflare KV with Wrangler: https://developers.cloudflare.com/workers/wrangler/commands/kv/
- Cloudflare KV getting started: https://developers.cloudflare.com/kv/get-started/
- Cloudflare D1 getting started: https://developers.cloudflare.com/d1/get-started/
- Cloudflare D1 local development: https://developers.cloudflare.com/d1/build-with-d1/local-development/
