# ExFlow — Data Schema

Two storage targets share one logical model: **v1** runs on the owner's engine
(Lyn embedded store), **v2** runs on Supabase Postgres for cross-network rooms.
The document shapes are identical; only the storage engine and the access
enforcement differ.

## 1. Logical entities

| Entity | Purpose |
| --- | --- |
| `rooms` | one collaborative room bound to a project |
| `room_members` | membership, role, per-member model preference |
| `room_messages` | human discussion and agent output (with thinking + tools) |
| `agent_execution_queue` | serialised agent runs per room |
| `workspace_file_locks` | per-file write leases with expiry |

## 2. v1 — Lyn embedded store (`std.db`)

The engine opens `.exflow/rooms.db`. Tables are collections of JSON documents
keyed by `id`. There is no SQL and no migration tool; the engine validates
documents on write.

### `rooms`
```json
{ "id": "rm_ab12cd", "project_id": "toko-sepatu-584747", "name": "Toko Sepatu",
  "invite_code": "K7QF2A", "created_by": "u_ana", "is_public": false,
  "created_at": 1766570000000 }
```

### `room_members`
```json
{ "id": "rm_ab12cd:u_ana", "room_id": "rm_ab12cd", "user_id": "u_ana",
  "name": "Ana", "role": "owner", "preferred_model": "free-auto",
  "joined_at": 1766570000000, "last_seen_at": 1766570030000 }
```

### `room_messages`
```json
{ "id": "msg_9f31", "room_id": "rm_ab12cd", "sender_type": "agent",
  "user_id": "u_budi", "user_name": "Budi", "agent_model": "openhands-deepseek-v41",
  "model_label": "DeepSeek V4.1 Flash", "is_free_model": true,
  "content": "Saya rapikan struktur folder…", "thinking_log": "…",
  "tool_calls": [{ "name": "write", "path": "src/app.js", "ok": true }],
  "status": "done", "created_at": 1766570042000 }
```

`status` is one of `queued`, `streaming`, `done`, `error`, `cancelled`.
`tool_calls` is capped at 40 entries per message.

### `agent_execution_queue`
```json
{ "id": "run_71ba", "room_id": "rm_ab12cd", "message_id": "msg_9f31",
  "triggered_by": "u_budi", "model_id": "openhands-deepseek-v41",
  "status": "running", "created_at": 1766570040000, "started_at": 1766570040500 }
```

### `workspace_file_locks`
```json
{ "id": "toko-sepatu-584747:src/app.js", "project_id": "toko-sepatu-584747",
  "file_path": "src/app.js", "locked_by_agent": "openhands",
  "locked_by_user": "u_budi", "expires_at": 1766570160000 }
```

## 3. v1 access rules (engine-enforced)

Every room request carries `room_id` + `user_id`. The engine resolves the
member row first and rejects the request when the member is missing.

| Action | owner | member | viewer |
| --- | --- | --- | --- |
| read chat / files / preview | yes | yes | yes |
| send `human` message | yes | yes | no |
| trigger agent | yes | yes | no |
| write project file | yes | yes | no |
| invite / remove member | yes | no | no |
| close room | yes | no | no |

Realtime transport: one WebSocket per member at `/ws/room/:id`. Events are
`message.new`, `message.delta`, `message.done`, `member.join`, `member.leave`,
`typing`, `lock.acquire`, `lock.release`, `presence`.

## 4. v2 — Supabase Postgres

```sql
create table rooms (
  id uuid primary key default gen_random_uuid(),
  project_id text not null,
  name text not null,
  invite_code text not null unique,
  created_by uuid not null references auth.users (id),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table room_members (
  room_id uuid not null references rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'member', 'viewer')),
  preferred_model text,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms (id) on delete cascade,
  sender_type text not null check (sender_type in ('human', 'agent', 'system')),
  user_id uuid references auth.users (id),
  agent_model text,
  model_label text,
  is_free_model boolean not null default false,
  content text not null default '',
  thinking_log text,
  tool_calls jsonb not null default '[]'::jsonb,
  status text not null default 'queued'
    check (status in ('queued', 'streaming', 'done', 'error', 'cancelled')),
  created_at timestamptz not null default now()
);

create table agent_execution_queue (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms (id) on delete cascade,
  message_id uuid not null references room_messages (id) on delete cascade,
  triggered_by uuid not null references auth.users (id),
  model_id text not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'done', 'error', 'cancelled')),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table workspace_file_locks (
  project_id text not null,
  file_path text not null,
  locked_by_agent text not null,
  locked_by_user uuid not null references auth.users (id),
  expires_at timestamptz not null,
  primary key (project_id, file_path)
);

create index room_messages_room_created on room_messages (room_id, created_at desc);
create index agent_queue_room_status on agent_execution_queue (room_id, status);
create index file_locks_expiry on workspace_file_locks (expires_at);
```

### RLS policies (summary)

```sql
alter table rooms enable row level security;
alter table room_members enable row level security;
alter table room_messages enable row level security;
alter table agent_execution_queue enable row level security;
alter table workspace_file_locks enable row level security;

create policy room_read on rooms for select
  using (exists (select 1 from room_members m
                 where m.room_id = rooms.id and m.user_id = auth.uid()));

create policy member_read on room_members for select
  using (exists (select 1 from room_members m
                 where m.room_id = room_members.room_id and m.user_id = auth.uid()));

create policy message_read on room_messages for select
  using (exists (select 1 from room_members m
                 where m.room_id = room_messages.room_id and m.user_id = auth.uid()));

create policy message_write on room_messages for insert
  with check (exists (select 1 from room_members m
                      where m.room_id = room_messages.room_id
                        and m.user_id = auth.uid()
                        and m.role in ('owner', 'member')));

create policy lock_write on workspace_file_locks for all
  using (exists (select 1 from room_members m
                 where m.room_id = rooms_for_project(project_id) and m.user_id = auth.uid()
                   and m.role in ('owner', 'member')));
```

Realtime: publish `room_messages`, `room_members`, `workspace_file_locks` and
broadcast typing/presence on channel `room:<id>`.

## 5. Invariants

- One active room per project per host engine.
- `room_members` never holds two rows for the same `(room_id, user_id)`.
- A message with `status = 'streaming'` must have a queue row in `running`.
- A lock row disappears or is ignored once `expires_at < now`.
- The agent never reads another room's project folder.
