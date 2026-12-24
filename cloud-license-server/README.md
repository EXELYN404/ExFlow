# ExFlow License Server (Cloudflare Workers + D1)

Central license authority for the ExFlow APK. Free tier: 100k requests/day,
D1 with 5 GB storage and 5M row reads/day.

## Deploy in 6 steps

```bash
cd cloud-license-server
npm install
npx wrangler login

# 1. create the database, then paste the printed database_id into wrangler.toml
npx wrangler d1 create exflow-license

# 2. create the tables
npx wrangler d1 execute exflow-license --remote --file=./schema.sql

# 3. secrets (never commit these)
npx wrangler secret put EXFLOW_ADMIN_SECRET   # password for /admin
npx wrangler secret put SESSION_SECRET        # signs session tokens, any long random string
npx wrangler secret put NVIDIA_API_KEY        # used by /api/research and the pool
npx wrangler secret put GEMINI_API_KEY        # pool provider 1
npx wrangler secret put OPENROUTER_API_KEY    # pool provider 3
npx wrangler secret put GROQ_API_KEY          # pool provider 4

# 4. ship it
npx wrangler deploy
```

Open `https://exflow-license.<subdomain>.workers.dev/admin`, paste the admin
secret, then press **Generate 200 Kode untuk Lynk.id**.

The page is served with `cache-control: no-store` and prints its build stamp, so a
stale copy is obvious. After every action it re-reads `/api/admin/list`, which is
the only source of truth for the counters.

## Point the app at it

```bash
VITE_LICENSE_SERVER_URL=https://exflow-license.<subdomain>.workers.dev
```

Rebuild the APK after setting it. When the variable is empty the app falls back
to the local Lyn engine, so development keeps working without the cloud.

## Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/admin/generate` | `Bearer EXFLOW_ADMIN_SECRET` | `{count}` new `EXFLOW-XXXX-XXXX-XXXX` codes, status `UNUSED` |
| POST | `/api/admin/reset` | `Bearer EXFLOW_ADMIN_SECRET` | `{code}` or `{device_id}`; clears the device and returns the code to `UNUSED` |
| GET | `/api/admin/list` | `Bearer EXFLOW_ADMIN_SECRET` | `total`, `unused`, `active`, activated students, and the 30 newest codes |
| POST | `/api/license/activate` | public | binds a code to one device, returns `session_token` |
| GET | `/api/license/check?token=` | public | validates a stored session token |
| POST | `/api/research` | `session_token` body | NVIDIA NIM proxy, 20 messages/day per token |
| POST | `/api/agent/proxy` | `session_token` body | managed free pool (Gemini → NVIDIA → OpenRouter → Groq), 40/day |
| POST | `/api/publish` | `session_token` body | stores `{files}` and returns `https://…/p/<slug>` |
| GET | `/p/<slug>` | public | serves the published static bundle |
| GET | `/admin` | secret in the page | browser console for codes and resets |

## Local development

```bash
npx wrangler d1 execute exflow-license --local --file=./schema.sql
printf 'EXFLOW_ADMIN_SECRET=local-admin-secret\nSESSION_SECRET=local-session-secret\n' > .dev.vars
npx wrangler dev --local --port 8787
```

`.dev.vars` and `node_modules/` stay out of git.
