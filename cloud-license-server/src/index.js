/**
 * ExFlow central license server — Cloudflare Worker + D1.
 *
 * Secrets: EXFLOW_ADMIN_SECRET, SESSION_SECRET, NVIDIA_API_KEY
 * Vars:    NIM_ENDPOINT, NIM_MODEL, RESEARCH_DAILY_LIMIT
 */

import { appNotice, botIdentity, handleTelegram } from './telegram.js';

const CODE_ALPHABET = '0123456789ABCDEF';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS },
  });

const text = (body, status = 200, type = 'text/plain; charset=utf-8') =>
  new Response(body, { status, headers: { 'content-type': type, ...CORS } });

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = Array.from(bytes, (byte) => CODE_ALPHABET[byte % 16]);
  return `EXFLOW-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

const normalizeCode = (raw) =>
  String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^EXFLOW/, '')
    .slice(0, 12);

const formatCode = (raw) => {
  const body = normalizeCode(raw);
  const groups = body.match(/.{1,4}/g) ?? [];
  return groups.length === 3 ? `EXFLOW-${groups.join('-')}` : '';
};

const today = () => new Date().toISOString().slice(0, 10);

const PROVIDERS = [
  { id: 'gemini', key: 'GEMINI_API_KEY', endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', models: ['gemini-2.0-flash', 'gemini-1.5-flash'] },
  { id: 'nvidia', key: 'NVIDIA_API_KEY', endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions', models: ['qwen/qwen4-35b-a3b', 'nvidia/nemotron-3.5-lightning-30b-a3b'] },
  { id: 'openrouter', key: 'OPENROUTER_API_KEY', endpoint: 'https://openrouter.ai/api/v1/chat/completions', models: ['meta-llama/llama-3.3-70b-instruct:free', 'deepseek/deepseek-r1:free', 'google/gemma-3-27b-it:free'] },
  { id: 'groq', key: 'GROQ_API_KEY', endpoint: 'https://api.groq.com/openai/v1/chat/completions', models: ['qwen/qwen3.8-27b', 'openai/gpt-oss-20b', 'openai/gpt-oss-120b'] },
];

async function quota(env, token, bucket, limit) {
  const key = `${bucket}:${today()}`;
  const used = await env.DB.prepare('SELECT count FROM rate_limits WHERE session_token = ? AND day = ?').bind(token, key).first();
  return { key, used: used?.count ?? 0, left: Math.max(0, limit - (used?.count ?? 0)) };
}

async function bump(env, token, key) {
  await env.DB.prepare(
    'INSERT INTO rate_limits (session_token, day, count) VALUES (?, ?, 1) ON CONFLICT(session_token, day) DO UPDATE SET count = count + 1',
  ).bind(token, key).run();
}

/** Tries each configured provider in order; a 429/5xx moves to the next key. */
async function agentProxy(request, env) {
  const body = await request.json().catch(() => ({}));
  const token = String(body.session_token ?? '').trim();
  const session = await verifySession(token, env.SESSION_SECRET);
  if (!session) return json({ ok: false, error: 'unauthorized', message: 'Sesi lisensi tidak valid' }, 401);

  const limit = Number(env.AGENT_DAILY_LIMIT || 40);
  const q = await quota(env, token, 'agent', limit);
  if (q.left <= 0) return json({ ok: false, error: 'quota', message: `Kuota agen harian habis (${limit}/hari)` }, 429);

  const messages = Array.isArray(body.messages) && body.messages.length
    ? body.messages
    : [{ role: 'user', content: String(body.prompt ?? '') }];
  const errors = [];
  for (const provider of PROVIDERS) {
    const key = env[provider.key];
    if (!key) continue;
    const models = body.model ? [body.model] : provider.models;
    for (const model of models) {
      try {
        const res = await fetch(provider.endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 2048 }),
        });
        if (!res.ok) {
          errors.push(`${provider.id}/${model}:${res.status}`);
          continue;
        }
        const data = await res.json();
        // Reasoning models put the visible answer in content, or only reasoning when truncated.
        const message = data?.choices?.[0]?.message ?? {};
        const answer = (message.content || message.reasoning_content || '').trim();
        if (!answer) {
          errors.push(`${provider.id}/${model}:empty`);
          continue;
        }
        await bump(env, token, q.key);
        return json({ ok: true, answer, provider: provider.id, model, remaining: q.left - 1 });
      } catch (error) {
        errors.push(`${provider.id}/${model}:network`);
      }
    }
  }
  return json({ ok: false, error: 'no_provider', message: 'Semua provider sedang sibuk', detail: errors }, 503);
}

const slugify = (raw) =>
  String(raw ?? '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) ||
  `site-${Math.random().toString(36).slice(2, 8)}`;

async function publish(request, env) {
  const body = await request.json().catch(() => ({}));
  const token = String(body.session_token ?? '').trim();
  const session = await verifySession(token, env.SESSION_SECRET);
  if (!session) return json({ ok: false, error: 'unauthorized', message: 'Sesi lisensi tidak valid' }, 401);

  const files = body.files && typeof body.files === 'object' ? body.files : {};
  if (!files['index.html']) return json({ ok: false, error: 'empty', message: 'index.html wajib ada' }, 400);

  const total = Object.values(files).reduce((sum, value) => sum + new TextEncoder().encode(String(value)).length, 0);
  if (total > 2 * 1024 * 1024) {
    return json({ ok: false, error: 'too_large', message: `Bundel ${(total / 1048576).toFixed(1)} MB melebihi batas 2 MB` }, 413);
  }

  const slug = `${slugify(body.slug || session.code.replace(/^EXFLOW-/, 'app-'))}-${Math.random().toString(36).slice(2, 6)}`;
  await env.DB.prepare('INSERT INTO sites (slug, owner_code, files, created_at) VALUES (?, ?, ?, ?)')
    .bind(slug, session.code, JSON.stringify(files), Date.now())
    .run();
  return json({ ok: true, slug, url: `${new URL(request.url).origin}/p/${slug}` });
}

async function serveSite(env, slug, path) {
  const row = await env.DB.prepare('SELECT files FROM sites WHERE slug = ?').bind(slug).first();
  if (!row) return text('404 — situs tidak ditemukan', 404, 'text/html; charset=utf-8');
  let files;
  try {
    files = JSON.parse(row.files);
  } catch {
    return text('404 — bundel rusak', 404);
  }
  const wanted = path && path !== '/' ? path.replace(/^\/+/, '') : 'index.html';
  const isAsset = /\.(css|js|mjs|json|svg|png|jpg|jpeg|gif|webp|ico|txt|woff2?|ttf|map)$/i.test(wanted);
  // SPA fallback: unknown extension-less routes render index.html so client routing works.
  const resolved = files[wanted] ? wanted : isAsset ? '' : 'index.html';
  if (!resolved) return text('404 — aset tidak ditemukan', 404, 'text/plain; charset=utf-8');
  const content = files[resolved] ?? '';
  const type = resolved.endsWith('.css') ? 'text/css; charset=utf-8'
    : resolved.endsWith('.js') ? 'application/javascript; charset=utf-8'
    : resolved.endsWith('.json') ? 'application/json; charset=utf-8'
    : resolved.endsWith('.svg') ? 'image/svg+xml'
    : 'text/html; charset=utf-8';
  return text(content, 200, type);
}

async function hmac(payload, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return b64url(String.fromCharCode(...new Uint8Array(sig)));
}

// base64url keeps tokens safe inside query strings (a plain "+" decodes to a space).
const b64url = (raw) => btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (raw) => atob(raw.replace(/-/g, '+').replace(/_/g, '/'));

async function issueSession(code, deviceId, name, secret) {
  const body = b64url(JSON.stringify({ code, device_id: deviceId, name, iat: Date.now() }));
  return `${body}.${await hmac(body, secret)}`;
}

async function verifySession(token, secret) {
  const [body, sig] = String(token ?? '').split('.');
  if (!body || !sig) return null;
  if ((await hmac(body, secret)) !== sig) return null;
  try {
    const payload = JSON.parse(fromB64url(body));
    return payload && payload.code && payload.device_id ? payload : null;
  } catch {
    return null;
  }
}

const adminAuthed = (request, env) => {
  const header = request.headers.get('authorization') ?? '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return Boolean(env.EXFLOW_ADMIN_SECRET) && bearer === env.EXFLOW_ADMIN_SECRET;
};

async function generateCodes(env, count) {
  const rows = [];
  const now = Date.now();
  const wanted = Math.max(1, Math.min(Number(count) || 200, 1000));
  const stmt = env.DB.prepare(
    'INSERT OR IGNORE INTO licenses (code, status, created_at) VALUES (?, ?, ?)',
  );
  const batch = [];
  while (rows.length < wanted) {
    const code = randomCode();
    if (rows.includes(code)) continue;
    rows.push(code);
    batch.push(stmt.bind(code, 'UNUSED', now));
    if (batch.length === 50) {
      await env.DB.batch(batch.splice(0, batch.length));
    }
  }
  if (batch.length) await env.DB.batch(batch);
  return rows;
}

async function activate(request, env) {
  const body = await request.json().catch(() => ({}));
  const code = formatCode(body.code);
  const deviceId = String(body.device_id ?? '').trim();
  const name = String(body.student_name ?? body.name ?? '').trim();
  if (!code) return json({ ok: false, error: 'format', message: 'Format kode: EXFLOW-XXXX-XXXX-XXXX' }, 400);
  if (deviceId.length < 6) return json({ ok: false, error: 'device', message: 'Device ID tidak valid' }, 400);

  const row = await env.DB.prepare('SELECT * FROM licenses WHERE code = ?').bind(code).first();
  if (!row) return json({ ok: false, error: 'unknown', message: 'Kode lisensi tidak dikenal' }, 404);
  if (row.expires_at && Number(row.expires_at) < Date.now()) {
    return json({ ok: false, error: 'expired', message: 'Masa aktif lisensi sudah habis' }, 403);
  }

  if (row.status === 'ACTIVE' && row.device_id && row.device_id !== deviceId) {
    return json({ ok: false, error: 'device_mismatch', message: 'Kode lisensi sudah aktif di perangkat lain' }, 409);
  }

  if (row.status !== 'ACTIVE') {
    await env.DB.prepare(
      "UPDATE licenses SET status = 'ACTIVE', device_id = ?, student_name = ?, activated_at = ? WHERE code = ?",
    )
      .bind(deviceId, name, Date.now(), code)
      .run();
  } else if (name && name !== row.student_name) {
    await env.DB.prepare('UPDATE licenses SET student_name = ? WHERE code = ?').bind(name, code).run();
  }

  const token = await issueSession(code, deviceId, name || row.student_name || '', env.SESSION_SECRET);
  return json({ ok: true, token, session_token: token, code, name: name || row.student_name || '', plan: 'kelas' });
}

async function research(request, env) {
  const body = await request.json().catch(() => ({}));
  const token = String(body.session_token ?? body.license_token ?? '').trim();
  const session = await verifySession(token, env.SESSION_SECRET);
  if (!session) return json({ ok: false, error: 'unauthorized', message: 'Sesi lisensi tidak valid' }, 401);

  const limit = Number(env.RESEARCH_DAILY_LIMIT || 20);
  const day = today();
  const used = await env.DB.prepare('SELECT count FROM rate_limits WHERE session_token = ? AND day = ?')
    .bind(token, day)
    .first();
  if ((used?.count ?? 0) >= limit) {
    return json({ ok: false, error: 'quota', message: `Kuota riset harian habis (${limit}/hari)` }, 429);
  }

  if (!env.NVIDIA_API_KEY) return json({ ok: false, error: 'config', message: 'NVIDIA_API_KEY belum diatur' }, 500);

  const messages = Array.isArray(body.messages) && body.messages.length
    ? body.messages
    : [{ role: 'user', content: String(body.question ?? body.prompt ?? '') }];

  const upstream = await fetch(env.NIM_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.NVIDIA_API_KEY}` },
    body: JSON.stringify({ model: env.NIM_MODEL, messages, temperature: 0.4, max_tokens: 1024 }),
  });

  if (!upstream.ok) {
    const detail = await upstream.text();
    return json({ ok: false, error: 'upstream', status: upstream.status, detail: detail.slice(0, 400) }, 502);
  }

  const data = await upstream.json();
  await env.DB.prepare(
    'INSERT INTO rate_limits (session_token, day, count) VALUES (?, ?, 1) ON CONFLICT(session_token, day) DO UPDATE SET count = count + 1',
  )
    .bind(token, day)
    .run();

  const answer = data?.choices?.[0]?.message?.content ?? '';
  return json({ ok: true, answer, remaining: limit - ((used?.count ?? 0) + 1), model: env.NIM_MODEL });
}

async function list(env) {
  const counts = await env.DB.prepare('SELECT status, COUNT(*) AS n FROM licenses GROUP BY status').all();
  const by = Object.fromEntries((counts.results ?? []).map((row) => [row.status, row.n]));
  const unused = by.UNUSED ?? 0;
  const active = by.ACTIVE ?? 0;
  const students = await env.DB.prepare(
    "SELECT code, student_name, device_id, activated_at FROM licenses WHERE status = 'ACTIVE' ORDER BY activated_at DESC LIMIT 500",
  ).all();
  const stock = await env.DB.prepare(
    'SELECT code, status FROM licenses ORDER BY created_at DESC LIMIT 30',
  ).all();
  return json({
    ok: true,
    total: unused + active,
    unused,
    active,
    students: students.results ?? [],
    stock: stock.results ?? [],
  });
}

async function reset(request, env) {
  const body = await request.json().catch(() => ({}));
  const code = formatCode(body.code);
  const deviceId = String(body.device_id ?? '').trim();
  if (!code && !deviceId) {
    return json({ ok: false, error: 'format', message: 'Isi kode lisensi atau device ID' }, 400);
  }
  const row = code
    ? await env.DB.prepare('SELECT code FROM licenses WHERE code = ?').bind(code).first()
    : await env.DB.prepare('SELECT code FROM licenses WHERE device_id = ? LIMIT 1').bind(deviceId).first();
  if (!row) return json({ ok: false, error: 'unknown', message: 'Kode tidak ditemukan di database' }, 404);
  await env.DB.prepare(
    "UPDATE licenses SET status = 'UNUSED', device_id = NULL, student_name = NULL, activated_at = NULL WHERE code = ?",
  )
    .bind(row.code)
    .run();
  return json({ ok: true, code: row.code, status: 'UNUSED' });
}

const ADMIN_BUILD = '2026-12-24-2';

const ADMIN_HTML = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<title>ExFlow — License Admin</title>
<style>
  :root { color-scheme: dark; --bg:#09090B; --panel:#111114; --line:#27272A; --ink:#F4F4F5; --muted:#A1A1AA; --silver:#71717A; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.5 Inter, system-ui, -apple-system, sans-serif; padding:24px 16px 64px; }
  .wrap { max-width:720px; margin:0 auto; display:grid; gap:18px; }
  h1 { font-size:22px; margin:0; letter-spacing:-0.02em; }
  .sub { color:var(--silver); font-size:11px; letter-spacing:.18em; text-transform:uppercase; }
  .panel { background:var(--panel); border:1px solid var(--line); border-radius:16px; padding:16px; display:grid; gap:12px; }
  label { font-size:11px; letter-spacing:.14em; text-transform:uppercase; color:var(--silver); }
  input { width:100%; background:#0B0B0E; border:1px solid var(--line); border-radius:10px; color:var(--ink); padding:11px 12px; font:inherit; }
  input:focus { outline:none; border-color:#3F3F46; }
  .row { display:flex; gap:10px; flex-wrap:wrap; }
  button { border:0; border-radius:10px; padding:11px 16px; font:600 14px/1 Inter, system-ui, sans-serif; cursor:pointer; }
  .primary { background:#F4F4F5; color:#09090B; }
  .ghost { background:#18181B; color:#E4E4E7; border:1px solid var(--line); }
  .stats { display:flex; gap:10px; }
  .stat { flex:1; background:#0B0B0E; border:1px solid var(--line); border-radius:12px; padding:12px; }
  .stat b { display:block; font-size:24px; }
  .stat span { font-size:11px; color:var(--silver); letter-spacing:.1em; text-transform:uppercase; }
  textarea { width:100%; min-height:220px; background:#0B0B0E; border:1px solid var(--line); border-radius:12px; color:#E4E4E7; padding:12px; font:13px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th, td { text-align:left; padding:8px 6px; border-bottom:1px solid #1C1C1F; }
  th { color:var(--silver); font-weight:500; font-size:11px; letter-spacing:.1em; text-transform:uppercase; }
  .stamp { margin-top:6px; font:11px/1 ui-monospace, SFMono-Regular, Menlo, monospace; color:#52525B; }
  .pill { display:inline-block; padding:2px 8px; border-radius:999px; font-size:11px; letter-spacing:.08em; text-transform:uppercase; }
  .pill.unused { background:#1C1C1F; color:#A1A1AA; }
  .pill.active { background:#F4F4F5; color:#09090B; }
  .msg { font-size:13px; color:#A1A1AA; min-height:18px; }
  .msg.err { color:#F87171; }
</style>
</head>
<body>
<div class="wrap">
  <div>
    <div class="sub">Exelyn Research</div>
    <h1>ExFlow License Admin</h1>
    <div class="stamp">build ${ADMIN_BUILD}</div>
  </div>

  <div class="panel">
    <label for="secret">Admin secret</label>
    <input id="secret" type="password" placeholder="EXFLOW_ADMIN_SECRET" autocomplete="current-password" />
    <div class="row">
      <button class="primary" id="save">Simpan &amp; Muat Statistik</button>
    </div>
    <div class="msg" id="msg"></div>
  </div>

  <div class="panel">
    <div class="stats">
      <div class="stat"><b id="unused">–</b><span>Belum terpakai</span></div>
      <div class="stat"><b id="active">–</b><span>Aktif</span></div>
      <div class="stat"><b id="total">–</b><span>Total kode</span></div>
    </div>
    <div class="row">
      <button class="primary" id="gen">Generate 200 Kode untuk Lynk.id</button>
      <button class="ghost" id="copy">Salin semua</button>
    </div>
    <textarea id="out" readonly placeholder="Kode yang dihasilkan akan muncul di sini…"></textarea>
  </div>

  <div class="panel">
    <label for="reset-code">Reset perangkat siswa</label>
    <input id="reset-code" placeholder="EXFLOW-XXXX-XXXX-XXXX atau device ID" />
    <div class="row"><button class="ghost" id="reset">Reset kode</button></div>
    <div id="students"></div>
  </div>

  <div class="panel">
    <label>Stok kode terbaru</label>
    <div id="stock"></div>
  </div>
</div>
<script>
const key = 'exflow.admin.secret';
const $ = (id) => document.getElementById(id);
const msg = (t, err) => { const el = $('msg'); el.textContent = t; el.className = err ? 'msg err' : 'msg'; };
const secret = () => localStorage.getItem(key) || '';

async function call(path, body) {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: 'Bearer ' + secret(), 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const detail = data.message || (data.error || 'permintaan gagal');
    throw new Error(detail + ' [' + path + ' -> HTTP ' + res.status + ']');
  }
  return data;
}

async function load() {
  try {
    const data = await call('/api/admin/list');
    $('unused').textContent = data.unused;
    $('active').textContent = data.active;
    $('total').textContent = data.total;
    const rows = (data.students || []).map((s) =>
      '<tr><td>' + s.code + '</td><td>' + (s.student_name || '—') + '</td><td>' +
      new Date(s.activated_at).toLocaleDateString('id-ID') + '</td><td><button class="ghost" data-code="' + s.code + '">Reset</button></td></tr>'
    ).join('');
    $('students').innerHTML = rows
      ? '<table><thead><tr><th>Kode</th><th>Siswa</th><th>Aktif</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>'
      : '<div class="msg">Belum ada siswa aktif.</div>';
    $('students').querySelectorAll('button[data-code]').forEach((btn) => {
      btn.onclick = async () => {
        try { await call('/api/admin/reset', { code: btn.dataset.code }); msg('Kode ' + btn.dataset.code + ' direset'); await load(); }
        catch (err) { msg(err.message, true); }
      };
    });
    const stock = (data.stock || []).map((s) =>
      '<tr><td>' + s.code + '</td><td><span class="pill ' + (s.status === 'ACTIVE' ? 'active' : 'unused') + '">' + s.status + '</span></td></tr>'
    ).join('');
    $('stock').innerHTML = stock
      ? '<table><thead><tr><th>Kode</th><th>Status</th></tr></thead><tbody>' + stock + '</tbody></table>'
      : '<div class="msg">Belum ada kode. Tekan Generate.</div>';
    msg('Terhubung · ' + data.unused + ' belum terpakai · ' + data.active + ' aktif · ' + data.total + ' total.');
    return data;
  } catch (err) { msg(err.message, true); return null; }
}

$('save').onclick = () => {
  localStorage.setItem(key, $('secret').value.trim());
  load();
};
$('gen').onclick = async () => {
  try {
    const before = Number($('unused').textContent) || 0;
    const made = await call('/api/admin/generate', { count: 200 });
    $('out').value = made.codes.join('\\n');
    const after = await load();
    if (after) {
      const added = after.unused - before;
      msg(made.codes.length + ' kode dibuat · stok naik ' + (added >= 0 ? '+' : '') + added + ' · ' +
        after.unused + ' belum terpakai · ' + after.total + ' total.');
    } else {
      msg(made.codes.length + ' kode dibuat, tetapi statistik gagal dimuat.', true);
    }
  } catch (err) { msg(err.message, true); }
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('out').value); msg('Disalin ke clipboard.'); }
  catch { $('out').select(); document.execCommand('copy'); msg('Disalin.'); }
};
$('reset').onclick = async () => {
  const value = $('reset-code').value.trim();
  if (!value) { msg('Isi kode lisensi atau device ID dulu.', true); return; }
  try {
    const data = await call('/api/admin/reset', { code: value, device_id: value });
    msg('Kode ' + data.code + ' direset ke UNUSED.');
    await load();
  } catch (err) { msg(err.message, true); }
};
if (secret()) { $('secret').value = secret(); load(); }
</script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (pathname === '/admin' || pathname === '/admin/') {
      return new Response(ADMIN_HTML, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store, must-revalidate' },
      });
    }
    if (pathname === '/' || pathname === '/health') {
      return json({ ok: true, service: 'exflow-license', version: 1 });
    }

    if (pathname === '/api/license/activate' && request.method === 'POST') {
      return activate(request, env);
    }
    if (pathname === '/api/license/check' && request.method === 'GET') {
      const session = await verifySession(url.searchParams.get('token'), env.SESSION_SECRET);
      if (!session) return json({ ok: false, valid: false }, 401);
      const row = await env.DB.prepare('SELECT status, expires_at FROM licenses WHERE code = ?').bind(session.code).first();
      if (!row || row.status !== 'ACTIVE') return json({ ok: false, valid: false, reason: 'revoked' }, 401);
      if (row.expires_at && Number(row.expires_at) < Date.now()) {
        return json({ ok: false, valid: false, reason: 'expired' }, 401);
      }
      return json({ ok: true, valid: true, code: session.code, name: session.name, expires_at: row.expires_at ?? null });
    }
    if (pathname === '/api/research' && request.method === 'POST') {
      return research(request, env);
    }
    if (pathname === '/api/agent/proxy' && request.method === 'POST') {
      return agentProxy(request, env);
    }
    if (pathname === '/api/app/notice' && request.method === 'GET') {
      return appNotice(env);
    }
    if (pathname === '/api/bot/whoami' && request.method === 'GET') {
      return botIdentity(request, env);
    }
    if (pathname === '/api/telegram/webhook' && request.method === 'POST') {
      return handleTelegram(request, env);
    }
    if (pathname === '/api/publish' && request.method === 'POST') {
      return publish(request, env);
    }
    if (pathname.startsWith('/p/') && request.method === 'GET') {
      const rest = pathname.slice(3);
      const slash = rest.indexOf('/');
      return serveSite(env, slash === -1 ? rest : rest.slice(0, slash), slash === -1 ? '' : rest.slice(slash));
    }

    if (pathname.startsWith('/api/admin/')) {
      if (!adminAuthed(request, env)) {
        return json({ ok: false, error: 'unauthorized', message: 'Admin secret salah' }, 401);
      }
      if (pathname === '/api/admin/generate' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const codes = await generateCodes(env, body.count ?? 200);
        return json({ ok: true, count: codes.length, codes });
      }
      if (pathname === '/api/admin/reset' && request.method === 'POST') return reset(request, env);
      if (pathname === '/api/admin/list' && request.method === 'GET') return list(env);
    }

    return json({ ok: false, error: 'not_found' }, 404);
  },
};
