# ExFlow — Tasks

Status legend: `[x]` shipped and verified, `[ ]` not started.

## Phase 0 — Model registry & selector

- [x] Curated registry in the engine with `id`, `name`, `provider`, `model`,
      `base`, `is_free`, `badge`, `description`
- [x] `GET /api/models` returns `FREE MODELS` first, then `PRO / PAID MODELS`
- [x] `POST /api/models/preferred` persists `preferred_model`
- [x] `POST /api/agents/:agent/model` pins a model per agent
- [x] Agent WebSocket accepts a per-run `model` override
- [x] `ModelSelector` sheet with green `FREE` badges and a paid divider
- [x] `ModelPill` in the agent composer, choice restored from `localStorage`
- [x] Verified: `free-auto` run over `/ws/agent` answered `done`

## Phase 1 — Specification

- [x] `docs/PRD.md` — model registry, room roles, dual-mode chat, conflict rules
- [x] `docs/DATABASE_SCHEMA.md` — v1 embedded store, v2 Postgres + RLS
- [x] `docs/TASKS.md` — this file

## Phase 2 — Room storage & sync (v1, host engine)

- [x] `std.db` store at `<app data>/rooms.db` with the five collections
- [x] `POST /api/rooms` create room from the active project + invite code
- [x] `POST /api/rooms/join` by invite code, `GET /api/rooms/:id` snapshot
- [x] Role gate on every room endpoint (`viewer` is read-only, `403` verified)
- [x] Presence via `last_seen_at` (15 s window) instead of a socket
- [x] 1.2 s polling sync (no WebSocket hub yet; see "Realtime upgrade")
- [x] Engine serves the UI at `/app/index.html` so remote members use one origin
- [x] Public invite URL from `EXFLOW_PUBLIC_URL` (Cloudflare quick tunnel)

### Realtime upgrade (not done)
A `/ws/room/:id` broadcast hub would cut latency below 1.2 s. Polling was chosen
because the engine has no cross-connection registry yet.

## Phase 3 — Runner, queue & file locks

- [x] Per-message model id, label, and FREE flag stored on the message
- [x] Queue row per run, one active run per room (`409 busy` verified)
- [x] File lock acquire/release, 2-minute lease, expired leases reclaimed
- [x] Thinking + tool calls written into the message document per round
- [ ] Cancel a running agent from the UI
- [ ] `@model` mention parser in the composer

## Phase 4 — Three-pane UI

- [x] Left: members with presence, role controls (owner), invite code + link,
      file-lock list, leave button
- [x] Center: room header, human/agent bubbles with model + FREE badge,
      trigger attribution, collapsible thinking, tool-call list
- [x] Composer: Agen/Diskusi toggle, model picker, agent chips, Enter to send
- [x] Right: live preview pane with reload
- [x] Responsive: three columns on desktop, Chat/Tim/Preview tabs on mobile
- [x] Viewer state disables the composer with an explicit reason
- [ ] Code viewer with syntax highlighting and lock badges
- [ ] Task board panel (`docs/TASKS.md` rendered)

## Phase 5 — Verification

- [x] `npm run build` and `npx tsc -b` clean
- [x] Two-user join over the public tunnel (Ana owner, Budi + Citra members)
- [x] Agent run triggered from the room UI answered on the host engine
- [x] Concurrent runs: second request `409 busy`, first completes `200`
- [x] Viewer API test: agent trigger rejected with `403`
- [ ] Two physical devices on one Wi-Fi with the APK build
- [ ] File-lock contention test with two agents writing one file
