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

## Phase 2 — Room storage & realtime (v1, host engine)

- [ ] `std.db` store at `.exflow/rooms.db` with the five collections
- [ ] `POST /api/rooms` create room from the active project + invite code
- [ ] `POST /api/rooms/join` by invite code, `GET /api/rooms/:id` snapshot
- [ ] `GET /ws/room/:id` WebSocket: `message.new`, `message.delta`,
      `message.done`, `member.join`, `member.leave`, `typing`, `presence`
- [ ] Role gate on every room endpoint (`viewer` is read-only)
- [ ] Engine host mode: bind a LAN address, show the join URL in the UI

## Phase 3 — Runner, queue & file locks

- [ ] `@model` mention parser and per-message model id
- [ ] Queue row per agent run, one active run per room
- [ ] File lock acquire/release with 2-minute lease and reclaim on expiry
- [ ] Stream thinking + tool calls into the message document
- [ ] Cancel a run from any member with `member` role or higher

## Phase 4 — Three-pane UI

- [ ] Left: members with presence, agent activity, file tree, `docs/` links
- [ ] Center: room header with invite button, human/agent bubbles,
      collapsible thinking, tool-call list, composer with model picker and
      `/prd` `/tasks` shortcuts
- [ ] Right: tabs for live preview, code viewer with lock badges, task board
- [ ] Responsive: three columns on desktop, tabs on mobile
- [ ] Viewer state disables the composer with an explicit reason

## Phase 5 — Verification

- [ ] `npm run build` and `npx tsc -b` clean
- [ ] Two-device join test over LAN with a real agent run
- [ ] Concurrent write test: second agent waits for the lock
- [ ] Viewer API test: agent trigger rejected with `403`
