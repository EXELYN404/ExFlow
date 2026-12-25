# ExFlow — Product Requirements

ExFlow is an Android "vibe coding workspace": a Tauri v2 Rust host, a
Vite/React/Tailwind UI in the WebView, and a Lyn engine sidecar on
`127.0.0.1:12001` that runs agents and writes project files.

## 1. Model Registry & Selector (shipped)

### Goal
Every agent run can pick its own model, and every free option is visible first.

### Requirements
- FR-M1: The engine exposes `GET /api/models` with a curated registry. Each
  entry carries `id`, `name`, `provider`, `model`, `base`, `is_free`,
  `badge` (`FREE` | `PRO`), and `description`.
- FR-M2: The response groups models as `FREE MODELS` first, then
  `PRO / PAID MODELS`, and repeats a flat `models` array for compatibility.
- FR-M3: `POST /api/models/preferred` stores the user's `preferred_model`.
  The UI keeps the same value in `localStorage` so it survives an offline engine.
- FR-M4: `POST /api/agents/:agent/model` pins a model per agent. The engine
  stores the provider and base URL for that route and returns a warning when
  the matching account is not connected.
- FR-M5: The agent WebSocket accepts `model` on every run, so one session can
  switch models without touching the saved default.
- FR-M6: The selector shows a green `FREE` badge on free entries and a
  divider before paid entries.

### Free entries (current)
`Auto Free` (ExFlow free chain), `Pollinations OpenAI`, `DeepSeek V4.1 Flash`
and `DeepSeek V4 Flash` (free with a managed ExFlow account), `Grok Code` and
`Big Pickle` (OpenCode Zen free tier, frequently rate limited).

### Paid entries (current)
`Claude Sonnet 4.5`, `GPT-5` (ExFlow LLM proxy), `OpenRouter Auto`,
`Gemini 2.0 Flash`.

## 2. Collaborative Rooms (specified, not built)

### Problem
ExFlow is single-player: one device, one workspace, one agent. Teams cannot
watch an agent work together or split work across models.

### Roles
- `owner` — creates the room, can remove members and close the room.
- `member` — sends messages, triggers agents, edits files.
- `viewer` — read-only: sees chat, stream and files, cannot trigger agents
  or write files. Enforced by the engine, not only by the UI.

### Dual-mode chat
- `human` message: team discussion, broadcast to everyone, never reaches a model.
- `agent` message: triggered by `@model` mention or the per-message model
  picker. The runner receives the chat context plus `docs/PRD.md` and
  `docs/TASKS.md` from the room's project.

### Per-message model
Each member picks a model per message. A `member` can send with a free model
while another member uses a paid one in the same room. The agent bubble shows
the model name, the `FREE` badge when applicable, `Triggered by <user>`, a
collapsible thinking block, and the tool-call log.

### Conflict protection
Two agents must never write the same file at the same time.
- `agent_execution_queue` serialises runs per room.
- `workspace_file_locks` holds a per-file lease with `expires_at` = now + 2
  minutes. A runner waits for a free lease, takes it, writes, then releases it.
  An expired lease is reclaimable so a crashed runner cannot wedge a file.

### Architecture decision (v1)
Rooms run on the **owner's engine in host mode**: the engine binds a LAN
address, other devices open the room by invite code, and the shared workspace
is the host's project folder. Storage is the Lyn embedded store (`std.db`), so
there is no cloud dependency and no mock data. Accounts are display names
scoped to a room.

A cloud variant (Supabase Postgres + Realtime + RLS, hosted workspace) is
documented in `docs/DATABASE_SCHEMA.md` as v2. It is required only for rooms
that span networks, and it needs a hosted workspace because file locks and
the live preview must point at one filesystem.

### Non-goals for v1
- No cloud accounts, no billing, no cross-network rooms.
- No per-file CRDT merge; last writer wins under a lock.
- No voice or video.

### Success metrics
- Two devices join one room in under 30 seconds with a code.
- A viewer can never trigger a run (verified against the API, not the UI).
- Two agents writing the same file never interleave; the second waits or
  reports a lock timeout.
- Model choice per message is visible in the bubble and matches the run log.
