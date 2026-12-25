/**
 * Telegram admin bot for the ExFlow license worker.
 *
 * Secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT, TELEGRAM_ADMIN_PIN,
 *          TELEGRAM_WEBHOOK_SECRET, GITHUB_ADMIN_TOKEN
 * Vars:    EXFLOW_REPO (owner/name), EXFLOW_WORKFLOW (workflow file)
 */

const API = (env) => `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;

const esc = (raw) =>
  String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const fmtDate = (ms) => {
  if (!ms) return '—';
  return new Date(Number(ms)).toISOString().slice(0, 16).replace('T', ' ');
};

const day = () => new Date().toISOString().slice(0, 10);

async function tg(env, method, payload) {
  const res = await fetch(`${API(env)}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json().catch(() => ({ ok: false }));
}

const send = (env, chatId, html, keyboard) =>
  tg(env, 'sendMessage', {
    chat_id: chatId,
    text: html,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });

const edit = (env, chatId, messageId, html) =>
  tg(env, 'editMessageText', { chat_id: chatId, message_id: messageId, text: html, parse_mode: 'HTML' });

const answer = (env, id, text) => tg(env, 'answerCallbackQuery', { callback_query_id: id, text });

const admins = (env) =>
  String(env.TELEGRAM_ADMIN_CHAT ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

const isAdmin = (env, chatId) => admins(env).includes(String(chatId));

async function audit(env, chatId, action, detail) {
  await env.DB.prepare('INSERT INTO admin_audit (chat_id, action, detail, created_at) VALUES (?, ?, ?, ?)')
    .bind(String(chatId), action, String(detail ?? '').slice(0, 400), Date.now())
    .run()
    .catch(() => {});
}

async function flag(env, key) {
  const row = await env.DB.prepare('SELECT value FROM app_flags WHERE key = ?').bind(key).first().catch(() => null);
  return row?.value ?? '';
}

async function setFlag(env, key, value) {
  await env.DB.prepare(
    'INSERT INTO app_flags (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
  )
    .bind(key, String(value ?? ''), Date.now())
    .run();
}

const pinOk = (env, pin) => Boolean(env.TELEGRAM_ADMIN_PIN) && String(pin ?? '').trim() === String(env.TELEGRAM_ADMIN_PIN);

const NEED_PIN = 'Perintah ini butuh PIN admin di akhir pesan. Contoh: <code>/cabut EXFLOW-XXXX-XXXX-XXXX 123456</code>';

const HELP = [
  '<b>ExFlow admin</b>',
  '',
  '<b>Pantau</b>',
  '/status — ringkasan lisensi, perawatan, pemakaian hari ini',
  '/lisensi [aktif|kosong|semua] — daftar kode',
  '/cari &lt;kata&gt; — cari kode atau nama',
  '/info &lt;kode&gt; — detail satu lisensi',
  '/kuota — pemakaian harian per sesi',
  '/log — 10 aksi admin terakhir',
  '',
  '<b>Kelola</b>',
  '/perpanjang &lt;kode&gt; &lt;hari&gt; &lt;pin&gt; — tambah masa aktif',
  '/cabut &lt;kode&gt; &lt;pin&gt; — lepas perangkat, kode jadi kosong',
  '/kunci on|off &lt;pin&gt; — mode perawatan aplikasi',
  '/siarkan &lt;teks&gt; — pengumuman di dalam aplikasi',
  '/siarkan off — hapus pengumuman',
  '',
  '<b>Rilis</b>',
  '/rilis — rilis terakhir di GitHub',
  '/rilis baru &lt;versi&gt; [catatan] &lt;pin&gt; — naikkan versi, picu build APK',
  '',
  '/whoami — id chat ini',
].join('\n');

async function status(env) {
  const counts = await env.DB.prepare('SELECT status, COUNT(*) AS n FROM licenses GROUP BY status').all();
  const by = Object.fromEntries((counts.results ?? []).map((row) => [row.status, row.n]));
  const usage = await env.DB.prepare('SELECT COALESCE(SUM(count), 0) AS n, COUNT(*) AS s FROM rate_limits WHERE day = ?')
    .bind(day())
    .first()
    .catch(() => ({ n: 0, s: 0 }));
  const maintenance = (await flag(env, 'maintenance')) === 'on';
  const notice = await flag(env, 'notice');
  return [
    '<b>Status ExFlow</b>',
    `Lisensi aktif: <b>${by.ACTIVE ?? 0}</b>`,
    `Belum dipakai: <b>${by.UNUSED ?? 0}</b>`,
    `Total: ${(by.ACTIVE ?? 0) + (by.UNUSED ?? 0)}`,
    '',
    `Perawatan: <b>${maintenance ? 'AKTIF' : 'mati'}</b>`,
    `Pengumuman: ${notice ? esc(notice.slice(0, 120)) : '—'}`,
    `Pemakaian hari ini: ${usage?.n ?? 0} panggilan dari ${usage?.s ?? 0} sesi`,
  ].join('\n');
}

async function listLicenses(env, filter) {
  const status = filter === 'aktif' ? 'ACTIVE' : filter === 'kosong' ? 'UNUSED' : '';
  const rows = status
    ? await env.DB.prepare('SELECT * FROM licenses WHERE status = ? ORDER BY created_at DESC LIMIT 25').bind(status).all()
    : await env.DB.prepare('SELECT * FROM licenses ORDER BY created_at DESC LIMIT 25').all();
  const items = rows.results ?? [];
  if (!items.length) return 'Belum ada lisensi pada filter itu.';
  const lines = items.map((row) => {
    const who = row.student_name ? ` · ${esc(row.student_name)}` : '';
    const exp = row.expires_at ? ` · s/d ${fmtDate(row.expires_at)}` : '';
    return `<code>${row.code}</code> ${row.status}${who}${exp}`;
  });
  return [`<b>Lisensi (${items.length})</b>`, ...lines].join('\n');
}

async function findLicense(env, needle) {
  const raw = String(needle ?? '').trim();
  if (!raw) return null;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^EXFLOW/, '');
  const formatted = code.length === 12 ? `EXFLOW-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}` : raw;
  const byCode = await env.DB.prepare('SELECT * FROM licenses WHERE code = ?').bind(formatted).first();
  if (byCode) return byCode;
  return env.DB.prepare('SELECT * FROM licenses WHERE student_name LIKE ? ORDER BY created_at DESC LIMIT 1')
    .bind(`%${raw}%`)
    .first();
}

async function search(env, needle) {
  const like = `%${String(needle ?? '').trim()}%`;
  const rows = await env.DB.prepare(
    'SELECT * FROM licenses WHERE code LIKE ? OR student_name LIKE ? OR device_id LIKE ? ORDER BY created_at DESC LIMIT 15',
  )
    .bind(like, like, like)
    .all();
  const items = rows.results ?? [];
  if (!items.length) return 'Tidak ada yang cocok.';
  return [
    `<b>Hasil "${esc(needle)}"</b>`,
    ...items.map((row) => `<code>${row.code}</code> ${row.status}${row.student_name ? ` · ${esc(row.student_name)}` : ''}`),
  ].join('\n');
}

async function info(env, needle) {
  const row = await findLicense(env, needle);
  if (!row) return 'Kode tidak ditemukan.';
  return [
    `<b>${row.code}</b>`,
    `Status: ${row.status}`,
    `Nama: ${esc(row.student_name ?? '—')}`,
    `Perangkat: <code>${esc(row.device_id ?? '—')}</code>`,
    `Aktif: ${fmtDate(row.activated_at)}`,
    `Kedaluwarsa: ${row.expires_at ? fmtDate(row.expires_at) : 'tanpa batas'}`,
    `Dibuat: ${fmtDate(row.created_at)}`,
  ].join('\n');
}

async function extend(env, needle, days) {
  const row = await findLicense(env, needle);
  if (!row) return { ok: false, message: 'Kode tidak ditemukan.' };
  const span = Math.max(1, Math.min(Number(days) || 30, 3650)) * 86400000;
  const base = Math.max(Number(row.expires_at || 0), Date.now());
  const next = base + span;
  await env.DB.prepare('UPDATE licenses SET expires_at = ? WHERE code = ?').bind(next, row.code).run();
  return { ok: true, message: `<b>${row.code}</b> aktif sampai ${fmtDate(next)}.` };
}

async function revoke(env, needle) {
  const row = await findLicense(env, needle);
  if (!row) return { ok: false, message: 'Kode tidak ditemukan.' };
  await env.DB.prepare(
    "UPDATE licenses SET status = 'UNUSED', device_id = NULL, student_name = NULL, activated_at = NULL WHERE code = ?",
  )
    .bind(row.code)
    .run();
  return { ok: true, message: `<b>${row.code}</b> dilepas. Kode bisa dipakai di perangkat lain.` };
}

async function quota(env) {
  const rows = await env.DB.prepare(
    'SELECT session_token, count FROM rate_limits WHERE day = ? ORDER BY count DESC LIMIT 15',
  )
    .bind(day())
    .all();
  const items = rows.results ?? [];
  if (!items.length) return 'Belum ada pemakaian hari ini.';
  return [
    `<b>Pemakaian ${day()}</b>`,
    ...items.map((row) => `${esc(String(row.session_token).slice(0, 10))}… ${row.count}`),
  ].join('\n');
}

async function recentLog(env) {
  const rows = await env.DB.prepare('SELECT * FROM admin_audit ORDER BY created_at DESC LIMIT 10').all().catch(() => null);
  const items = rows?.results ?? [];
  if (!items.length) return 'Belum ada aksi tercatat.';
  return [
    '<b>Aksi terakhir</b>',
    ...items.map((row) => `${fmtDate(row.created_at)} · ${esc(row.action)} · ${esc(String(row.detail).slice(0, 60))}`),
  ].join('\n');
}

const ghHeaders = (env) => ({
  authorization: `Bearer ${env.GITHUB_ADMIN_TOKEN}`,
  accept: 'application/vnd.github+json',
  'user-agent': 'ExFlow-Admin-Bot',
  'content-type': 'application/json',
});

async function latestRelease(env) {
  const repo = env.EXFLOW_REPO || 'EXELYN404/ExFlow';
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: ghHeaders(env) });
  if (!res.ok) return `Tidak bisa membaca rilis (${res.status}).`;
  const data = await res.json();
  const apk = (data.assets ?? []).find((asset) => String(asset.name).endsWith('.apk'));
  return [
    `<b>Rilis ${esc(data.tag_name)}</b>`,
    esc(data.name ?? ''),
    `APK: ${apk ? `${esc(apk.name)} · ${(apk.size / 1048576).toFixed(1)} MB · ${apk.download_count} unduhan` : 'belum ada'}`,
    `Diterbitkan: ${fmtDate(new Date(data.published_at).getTime())}`,
  ].join('\n');
}

async function bumpFile(env, path, update, message) {
  const repo = env.EXFLOW_REPO || 'EXELYN404/ExFlow';
  const base = `https://api.github.com/repos/${repo}/contents/${path}`;
  const head = await fetch(`${base}?ref=master`, { headers: ghHeaders(env) });
  if (!head.ok) return { ok: false, message: `Gagal membaca ${path} (${head.status})` };
  const meta = await head.json();
  const content = atob(meta.content.replace(/\n/g, ''));
  const next = update(content);
  if (next === content) return { ok: true, changed: false };
  const put = await fetch(base, {
    method: 'PUT',
    headers: ghHeaders(env),
    body: JSON.stringify({
      message,
      content: btoa(next),
      sha: meta.sha,
      branch: 'master',
    }),
  });
  return put.ok ? { ok: true, changed: true } : { ok: false, message: `Gagal menulis ${path} (${put.status})` };
}

async function release(env, version, notes) {
  const clean = String(version ?? '').trim().replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(clean)) return { ok: false, message: 'Format versi harus x.y.z' };
  const repo = env.EXFLOW_REPO || 'EXELYN404/ExFlow';
  const bump = (text) => text.replace(/("version"\s*:\s*")[^"]+(")/, `$1${clean}$2`);

  const pkg = await bumpFile(env, 'package.json', bump, `Release ${clean}`);
  if (!pkg.ok) return pkg;

  const conf = await bumpFile(
    env,
    'src-tauri/tauri.conf.json',
    (text) => {
      const withVersion = bump(text);
      const current = /"versionCode"\s*:\s*(\d+)/.exec(withVersion);
      const nextCode = current ? Number(current[1]) + 1 : 1;
      return current
        ? withVersion.replace(/("versionCode"\s*:\s*)\d+/, `$1${nextCode}`)
        : withVersion;
    },
    `Release ${clean}`,
  );
  if (!conf.ok) return conf;

  const workflow = env.EXFLOW_WORKFLOW || 'android.yml';
  const dispatch = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`,
    { method: 'POST', headers: ghHeaders(env), body: JSON.stringify({ ref: 'master' }) },
  );
  if (!dispatch.ok) return { ok: false, message: `Versi dinaikkan, tapi build gagal dipicu (${dispatch.status})` };

  const note = String(notes ?? '').trim();
  if (note) await setFlag(env, 'release_notes', note);
  return { ok: true, message: `Versi ${clean} di-commit ke master dan build APK sudah dipicu.` };
}

/** Webhook entry: returns 200 for anything so Telegram never retries. */
export async function handleTelegram(request, env) {
  if (!env.TELEGRAM_BOT_TOKEN) return new Response('bot belum diatur', { status: 200 });
  const secret = env.TELEGRAM_WEBHOOK_SECRET;
  if (secret && request.headers.get('x-telegram-bot-api-secret-token') !== secret) {
    return new Response('forbidden', { status: 403 });
  }
  const update = await request.json().catch(() => null);
  if (!update) return new Response('ok');

  if (update.callback_query) {
    const query = update.callback_query;
    const chatId = query.message?.chat?.id;
    const messageId = query.message?.message_id;
    if (!isAdmin(env, chatId)) {
      await answer(env, query.id, 'Bukan admin.');
      return new Response('ok');
    }
    const [kind, action, arg] = String(query.data ?? '').split(':');
    if (kind !== 'ok') {
      await answer(env, query.id, 'Dibatalkan.');
      if (messageId) await edit(env, chatId, messageId, 'Dibatalkan.');
      return new Response('ok');
    }
    let result = { ok: false, message: 'Aksi tidak dikenal.' };
    if (action === 'cabut') result = await revoke(env, arg);
    if (action === 'perpanjang') {
      const [needle, days] = String(arg ?? '').split('|');
      result = await extend(env, needle, days);
    }
    if (action === 'kunci') {
      await setFlag(env, 'maintenance', arg === 'on' ? 'on' : 'off');
      result = { ok: true, message: arg === 'on' ? 'Mode perawatan aktif. Aplikasi menolak permintaan baru.' : 'Mode perawatan dimatikan.' };
    }
    if (action === 'rilis') {
      const [version, ...rest] = String(arg ?? '').split('|');
      result = await release(env, version, rest.join('|'));
    }
    await audit(env, chatId, action, arg);
    await answer(env, query.id, result.ok ? 'Dijalankan.' : 'Gagal.');
    if (messageId) await edit(env, chatId, messageId, result.message);
    return new Response('ok');
  }

  const message = update.message ?? update.channel_post;
  if (!message?.text) return new Response('ok');
  const chatId = message.chat.id;
  const text = String(message.text).trim();
  if (!text.startsWith('/')) return new Response('ok');

  const [rawCmd, ...args] = text.split(/\s+/);
  const cmd = rawCmd.slice(1).split('@')[0].toLowerCase();

  if (cmd === 'whoami') {
    await send(env, chatId, `Chat id: <code>${chatId}</code>`);
    return new Response('ok');
  }
  if (!isAdmin(env, chatId)) {
    await send(env, chatId, `Chat ini belum diizinkan.\nChat id: <code>${chatId}</code>\nTambahkan id itu ke secret <code>TELEGRAM_ADMIN_CHAT</code>.`);
    return new Response('ok');
  }

  const confirm = async (action, arg, question) => {
    await send(env, chatId, question, [[
      { text: 'Ya, jalankan', callback_data: `ok:${action}:${arg}`.slice(0, 64) },
      { text: 'Batal', callback_data: `no:${action}` },
    ]]);
  };

  if (cmd === 'start' || cmd === 'help') {
    await send(env, chatId, HELP);
    return new Response('ok');
  }
  if (cmd === 'status') {
    await send(env, chatId, await status(env));
    return new Response('ok');
  }
  if (cmd === 'lisensi') {
    await send(env, chatId, await listLicenses(env, (args[0] ?? '').toLowerCase()));
    return new Response('ok');
  }
  if (cmd === 'cari') {
    await send(env, chatId, await search(env, args.join(' ')));
    return new Response('ok');
  }
  if (cmd === 'info') {
    await send(env, chatId, await info(env, args[0]));
    return new Response('ok');
  }
  if (cmd === 'kuota') {
    await send(env, chatId, await quota(env));
    return new Response('ok');
  }
  if (cmd === 'log') {
    await send(env, chatId, await recentLog(env));
    return new Response('ok');
  }
  if (cmd === 'cabut') {
    if (!pinOk(env, args[1])) return send(env, chatId, NEED_PIN).then(() => new Response('ok'));
    const row = await findLicense(env, args[0]);
    if (!row) return send(env, chatId, 'Kode tidak ditemukan.').then(() => new Response('ok'));
    await confirm('cabut', row.code, `Lepas <b>${row.code}</b> dari perangkatnya?`);
    return new Response('ok');
  }
  if (cmd === 'perpanjang') {
    if (!pinOk(env, args[2])) return send(env, chatId, NEED_PIN).then(() => new Response('ok'));
    const row = await findLicense(env, args[0]);
    if (!row) return send(env, chatId, 'Kode tidak ditemukan.').then(() => new Response('ok'));
    const days = Math.max(1, Math.min(Number(args[1]) || 30, 3650));
    await confirm('perpanjang', `${row.code}|${days}`, `Tambah <b>${days} hari</b> untuk <b>${row.code}</b>?`);
    return new Response('ok');
  }
  if (cmd === 'kunci') {
    if (!pinOk(env, args[1])) return send(env, chatId, NEED_PIN).then(() => new Response('ok'));
    const mode = (args[0] ?? '').toLowerCase() === 'on' ? 'on' : 'off';
    if (mode === 'off') {
      await setFlag(env, 'maintenance', 'off');
      await audit(env, chatId, 'kunci', 'off');
      await send(env, chatId, 'Mode perawatan dimatikan.');
      return new Response('ok');
    }
    await confirm('kunci', 'on', 'Aktifkan mode perawatan? Pengguna tidak bisa memulai agen sampai dimatikan.');
    return new Response('ok');
  }
  if (cmd === 'siarkan') {
    const note = args.join(' ').trim();
    await setFlag(env, 'notice', /^off$/i.test(note) ? '' : note);
    await audit(env, chatId, 'siarkan', note.slice(0, 120));
    await send(env, chatId, note && !/^off$/i.test(note) ? 'Pengumuman dipasang di aplikasi.' : 'Pengumuman dihapus.');
    return new Response('ok');
  }
  if (cmd === 'rilis') {
    if ((args[0] ?? '').toLowerCase() === 'baru') {
      const version = args[1] ?? '';
      const rest = args.slice(2);
      const pin = rest.length ? rest[rest.length - 1] : '';
      if (!pinOk(env, pin)) return send(env, chatId, NEED_PIN).then(() => new Response('ok'));
      const notes = rest.slice(0, -1).join(' ');
      await confirm('rilis', `${version}|${notes}`.slice(0, 60), `Naikkan versi ke <b>${esc(version)}</b> dan picu build APK?`);
      return new Response('ok');
    }
    await send(env, chatId, await latestRelease(env));
    return new Response('ok');
  }

  await send(env, chatId, 'Perintah tidak dikenal. Ketik /help.');
  return new Response('ok');
}

/** Public flags the app reads on startup. */
export async function appNotice(env) {
  const maintenance = (await flag(env, 'maintenance')) === 'on';
  const notice = await flag(env, 'notice');
  const notes = await flag(env, 'release_notes');
  return new Response(
    JSON.stringify({ ok: true, maintenance, notice, notes }),
    { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } },
  );
}
