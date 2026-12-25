/**
 * Telegram admin bot for the ExFlow license worker.
 *
 * The whole flow is inline-keyboard driven: every screen is a message with
 * buttons, and callback data carries the state (no server-side session).
 * Text commands stay available for power users and keep the PIN gate.
 *
 * Secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT, TELEGRAM_ADMIN_PIN,
 *          TELEGRAM_WEBHOOK_SECRET, GITHUB_ADMIN_TOKEN
 * Vars:    EXFLOW_REPO (owner/name), EXFLOW_WORKFLOW (workflow file)
 */

const API = (env) => `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;
const PAGE = 6;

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
  const data = await res.json().catch(() => ({ ok: false }));
  if (!data.ok) console.warn(`telegram ${method} gagal: ${data.error_code ?? '?'} ${data.description ?? ''}`);
  return data;
}

const send = (env, chatId, html, keyboard) =>
  tg(env, 'sendMessage', {
    chat_id: chatId,
    text: html,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });

const edit = (env, chatId, messageId, html, keyboard) =>
  tg(env, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: html,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });

const answer = (env, id, text) =>
  tg(env, 'answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) });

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

const pinOk = (env, pin) =>
  Boolean(env.TELEGRAM_ADMIN_PIN) && String(pin ?? '').trim() === String(env.TELEGRAM_ADMIN_PIN);

const NEED_PIN = 'Perintah teks butuh PIN admin di akhir pesan. Atau pakai tombol di /menu.';

const ANNOUNCEMENTS = {
  maint: 'Server sedang dirawat. Coba lagi 15 menit lagi.',
  update: 'Versi baru ExFlow sudah tersedia. Buka Pengaturan lalu Periksa pembaruan.',
  quota: 'Kuota AI hari ini hampir habis. Kuota kembali normal besok pagi.',
};

const nav = (label = 'Menu utama') => [[{ text: `◀ ${label}`, callback_data: 'm' }]];

/* ---------------------------------------------------------------- screens */

async function statusScreen(env) {
  const counts = await env.DB.prepare('SELECT status, COUNT(*) AS n FROM licenses GROUP BY status').all();
  const by = Object.fromEntries((counts.results ?? []).map((row) => [row.status, row.n]));
  const usage = await env.DB.prepare('SELECT COALESCE(SUM(count), 0) AS n, COUNT(*) AS s FROM rate_limits WHERE day = ?')
    .bind(day())
    .first()
    .catch(() => ({ n: 0, s: 0 }));
  const maintenance = (await flag(env, 'maintenance')) === 'on';
  const notice = await flag(env, 'notice');
  const text = [
    '<b>Status ExFlow</b>',
    '',
    `Lisensi aktif: <b>${by.ACTIVE ?? 0}</b>`,
    `Belum dipakai: <b>${by.UNUSED ?? 0}</b>`,
    `Total: ${(by.ACTIVE ?? 0) + (by.UNUSED ?? 0)}`,
    '',
    `Perawatan: <b>${maintenance ? 'AKTIF' : 'mati'}</b>`,
    `Pengumuman: ${notice ? esc(notice.slice(0, 140)) : '—'}`,
    `Pemakaian hari ini: ${usage?.n ?? 0} panggilan / ${usage?.s ?? 0} sesi`,
  ].join('\n');
  return {
    text,
    kb: [
      [{ text: '🔄 Segarkan', callback_data: 'st' }, { text: '🎫 Lisensi', callback_data: 'ls:a:0' }],
      [{ text: '📢 Pengumuman', callback_data: 'an' }, { text: '🛠 Perawatan', callback_data: 'mx' }],
      ...nav(),
    ],
  };
}

async function listScreen(env, filter, page) {
  const status = filter === 'a' ? 'ACTIVE' : filter === 'u' ? 'UNUSED' : '';
  const label = filter === 'a' ? 'Aktif' : filter === 'u' ? 'Belum dipakai' : 'Semua';
  const total = await env.DB.prepare(
    status ? 'SELECT COUNT(*) AS n FROM licenses WHERE status = ?' : 'SELECT COUNT(*) AS n FROM licenses',
  )
    .bind(...(status ? [status] : []))
    .first();
  const count = total?.n ?? 0;
  const pages = Math.max(1, Math.ceil(count / PAGE));
  const current = Math.min(Math.max(0, Number(page) || 0), pages - 1);
  const rows = await env.DB.prepare(
    status
      ? 'SELECT * FROM licenses WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
      : 'SELECT * FROM licenses ORDER BY created_at DESC LIMIT ? OFFSET ?',
  )
    .bind(...(status ? [status, PAGE, current * PAGE] : [PAGE, current * PAGE]))
    .all();
  const items = rows.results ?? [];

  const kb = [
    [
      { text: `${filter === 'a' ? '• ' : ''}Aktif`, callback_data: 'ls:a:0' },
      { text: `${filter === 'u' ? '• ' : ''}Kosong`, callback_data: 'ls:u:0' },
      { text: `${filter === '0' ? '• ' : ''}Semua`, callback_data: 'ls:0:0' },
    ],
  ];
  for (const row of items) {
    const mark = row.status === 'ACTIVE' ? '🟢' : '⚪️';
    const who = row.student_name ? ` ${row.student_name}` : '';
    kb.push([{ text: `${mark} ${row.code}${who}`.slice(0, 60), callback_data: `ld:${row.code}` }]);
  }
  if (!items.length) kb.push([{ text: 'Belum ada lisensi', callback_data: `ls:${filter}:${current}` }]);
  kb.push([
    { text: '◀', callback_data: `ls:${filter}:${Math.max(0, current - 1)}` },
    { text: `${current + 1}/${pages}`, callback_data: `ls:${filter}:${current}` },
    { text: '▶', callback_data: `ls:${filter}:${Math.min(pages - 1, current + 1)}` },
  ]);
  kb.push(...nav());

  return {
    text: `<b>Lisensi ${label}</b>\n${count} kode · halaman ${current + 1} dari ${pages}\n\nKetuk kode untuk detail dan aksi.`,
    kb,
  };
}

async function detailScreen(env, code) {
  const row = await env.DB.prepare('SELECT * FROM licenses WHERE code = ?').bind(code).first();
  if (!row) return { text: 'Kode tidak ditemukan.', kb: [...nav('Lisensi')] };
  const expired = row.expires_at && Number(row.expires_at) < Date.now();
  return {
    text: [
      `<b>${row.code}</b>`,
      '',
      `Status: ${row.status === 'ACTIVE' ? '🟢 aktif' : '⚪️ belum dipakai'}${expired ? ' · ⚠️ kedaluwarsa' : ''}`,
      `Nama: ${esc(row.student_name ?? '—')}`,
      `Perangkat: <code>${esc(row.device_id ?? '—')}</code>`,
      `Diaktifkan: ${fmtDate(row.activated_at)}`,
      `Masa aktif: ${row.expires_at ? fmtDate(row.expires_at) : 'tanpa batas'}`,
      `Dibuat: ${fmtDate(row.created_at)}`,
    ].join('\n'),
    kb: [
      [
        { text: '➕ Perpanjang', callback_data: `ex:${row.code}` },
        { text: '⛔ Cabut', callback_data: `rv:${row.code}` },
      ],
      ...nav('Lisensi'),
    ],
  };
}

function extendScreen(code) {
  return {
    text: `Tambah masa aktif <b>${code}</b> berapa lama?`,
    kb: [
      [
        { text: '7 hari', callback_data: `exy:${code}:7` },
        { text: '30 hari', callback_data: `exy:${code}:30` },
      ],
      [
        { text: '90 hari', callback_data: `exy:${code}:90` },
        { text: '365 hari', callback_data: `exy:${code}:365` },
      ],
      [{ text: '◀ Batal', callback_data: `ld:${code}` }],
    ],
  };
}

function confirmExtend(code, days) {
  return {
    text: `Tambah <b>${days} hari</b> untuk <b>${code}</b>?`,
    kb: [
      [{ text: '✅ Ya, perpanjang', callback_data: `exz:${code}:${days}` }],
      [{ text: '✖ Batal', callback_data: `ld:${code}` }],
    ],
  };
}

function confirmRevoke(code, second) {
  return second
    ? {
        text: `Konfirmasi terakhir.\nCabut <b>${code}</b> sekarang? Perangkat lama langsung kehilangan akses.`,
        kb: [
          [{ text: '✅ Cabut sekarang', callback_data: `rvz:${code}` }],
          [{ text: '✖ Batal', callback_data: `ld:${code}` }],
        ],
      }
    : {
        text: `Cabut <b>${code}</b> dari perangkatnya?\nKode kembali kosong dan bisa dipakai di perangkat lain.`,
        kb: [
          [{ text: '⚠️ Ya, cabut', callback_data: `rv2:${code}` }],
          [{ text: '✖ Batal', callback_data: `ld:${code}` }],
        ],
      };
}

async function quotaScreen(env) {
  const rows = await env.DB.prepare(
    'SELECT session_token, count FROM rate_limits WHERE day = ? ORDER BY count DESC LIMIT 10',
  )
    .bind(day())
    .all();
  const items = rows.results ?? [];
  const body = items.length
    ? items.map((row) => `${esc(String(row.session_token).slice(0, 12))}… ${row.count}`).join('\n')
    : 'Belum ada pemakaian hari ini.';
  return {
    text: `<b>Pemakaian ${day()}</b>\n\n${body}`,
    kb: [[{ text: '🔄 Segarkan', callback_data: 'qt' }], ...nav()],
  };
}

async function logScreen(env) {
  const rows = await env.DB.prepare('SELECT * FROM admin_audit ORDER BY created_at DESC LIMIT 8')
    .all()
    .catch(() => null);
  const items = rows?.results ?? [];
  const body = items.length
    ? items
        .map((row) => `${fmtDate(row.created_at)} · ${esc(row.action)} · ${esc(String(row.detail).slice(0, 40))}`)
        .join('\n')
    : 'Belum ada aksi tercatat.';
  return { text: `<b>Aksi admin terakhir</b>\n\n${body}`, kb: [[{ text: '🔄 Segarkan', callback_data: 'lg' }], ...nav()] };
}

async function announcementScreen(env) {
  const current = await flag(env, 'notice');
  return {
    text: [
      '<b>Pengumuman dalam aplikasi</b>',
      '',
      `Sekarang: ${current ? esc(current) : '—'}`,
      '',
      'Pilih teks siap pakai di bawah.',
    ].join('\n'),
    kb: [
      [{ text: '🛠 Server dirawat', callback_data: 'anp:maint' }],
      [{ text: '⬆️ Update tersedia', callback_data: 'anp:update' }],
      [{ text: '⏳ Kuota hampir habis', callback_data: 'anp:quota' }],
      [{ text: '🗑 Hapus pengumuman', callback_data: 'anz:off' }],
      ...nav(),
    ],
  };
}

function confirmAnnouncement(key) {
  const text = ANNOUNCEMENTS[key] ?? '';
  return {
    text: `Pasang pengumuman ini?\n\n<i>${esc(text)}</i>`,
    kb: [
      [{ text: '✅ Pasang', callback_data: `anz:${key}` }],
      [{ text: '✖ Batal', callback_data: 'an' }],
    ],
  };
}

async function maintenanceScreen(env) {
  const on = (await flag(env, 'maintenance')) === 'on';
  return {
    text: [
      '<b>Mode perawatan</b>',
      '',
      `Status: <b>${on ? 'AKTIF' : 'mati'}</b>`,
      '',
      on
        ? 'Pengguna tidak bisa memulai agen sampai mode ini dimatikan.'
        : 'Aktifkan hanya saat memperbarui server atau memindahkan data.',
    ].join('\n'),
    kb: on
      ? [[{ text: '🟢 Matikan perawatan', callback_data: 'mxc:off' }], ...nav()]
      : [[{ text: '🔴 Aktifkan perawatan', callback_data: 'mxc:on' }], ...nav()],
  };
}

async function releaseScreen(env) {
  const version = await currentVersion(env);
  return {
    text: [
      '<b>Rilis APK</b>',
      '',
      version ? `Versi di repo: <b>${version}</b>` : 'Versi repo tidak terbaca (butuh GITHUB_ADMIN_TOKEN).',
      '',
      'Naikkan versi lalu build APK otomatis lewat GitHub Actions.',
    ].join('\n'),
    kb: [
      [{ text: '🔍 Rilis terakhir', callback_data: 'rlv' }],
      version
        ? [
            { text: `⬆️ ${bump(version, 'patch')}`, callback_data: `rlc:${bump(version, 'patch')}` },
            { text: `⬆️ ${bump(version, 'minor')}`, callback_data: `rlc:${bump(version, 'minor')}` },
            { text: `⬆️ ${bump(version, 'major')}`, callback_data: `rlc:${bump(version, 'major')}` },
          ]
        : [{ text: '🔑 Token GitHub belum ada', callback_data: 'rl' }],
      ...nav(),
    ],
  };
}

function confirmRelease(version) {
  return {
    text: `Naikkan versi ke <b>${version}</b> dan picu build APK?`,
    kb: [
      [{ text: '✅ Ya, build', callback_data: `rlz:${version}` }],
      [{ text: '✖ Batal', callback_data: 'rl' }],
    ],
  };
}

async function releaseInfo(env) {
  const repo = env.EXFLOW_REPO || 'EXELYN404/ExFlow';
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: ghHeaders(env) });
  if (!res.ok) {
    return { text: `Tidak bisa membaca rilis (${res.status}). Cek GITHUB_ADMIN_TOKEN.`, kb: [...nav('Rilis')] };
  }
  const data = await res.json();
  const apk = (data.assets ?? []).find((asset) => String(asset.name).endsWith('.apk'));
  return {
    text: [
      `<b>Rilis ${esc(data.tag_name)}</b>`,
      esc(data.name ?? ''),
      apk
        ? `APK: ${esc(apk.name)} · ${(apk.size / 1048576).toFixed(1)} MB · ${apk.download_count} unduhan`
        : 'APK: belum ada',
      `Diterbitkan: ${fmtDate(new Date(data.published_at).getTime())}`,
    ].join('\n'),
    kb: [[{ text: '◀ Rilis', callback_data: 'rl' }], ...nav()],
  };
}

function helpScreen() {
  return {
    text: [
      '<b>Panel Admin ExFlow</b>',
      '',
      'Semua fitur dijalankan lewat tombol. Tidak perlu mengetik perintah.',
      '',
      '🎫 <b>Lisensi</b> — lihat, perpanjang, cabut',
      '📈 <b>Kuota</b> — pemakaian AI hari ini',
      '📢 <b>Pengumuman</b> — teks siap pakai untuk pengguna',
      '🛠 <b>Perawatan</b> — kunci sementara aplikasi',
      '🚀 <b>Rilis</b> — naikkan versi dan build APK',
      '📝 <b>Log</b> — jejak aksi admin',
    ].join('\n'),
    kb: [...nav('Tutup')],
  };
}

function menuScreen() {
  return {
    text: '<b>Panel Admin ExFlow</b>\nPilih menu.',
    kb: [
      [{ text: '📊 Status', callback_data: 'st' }, { text: '🎫 Lisensi', callback_data: 'ls:a:0' }],
      [{ text: '📈 Kuota', callback_data: 'qt' }, { text: '📝 Log', callback_data: 'lg' }],
      [{ text: '📢 Pengumuman', callback_data: 'an' }, { text: '🛠 Perawatan', callback_data: 'mx' }],
      [{ text: '🚀 Rilis APK', callback_data: 'rl' }, { text: 'ℹ️ Bantuan', callback_data: 'hp' }],
    ],
  };
}

/* ------------------------------------------------------------------- data */

const bump = (version, part) => {
  const [major, minor, patch] = String(version).split('.').map(Number);
  if (part === 'major') return `${major + 1}.0.0`;
  if (part === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
};

const ghHeaders = (env) => ({
  authorization: `Bearer ${env.GITHUB_ADMIN_TOKEN}`,
  accept: 'application/vnd.github+json',
  'user-agent': 'ExFlow-Admin-Bot',
  'content-type': 'application/json',
});

async function currentVersion(env) {
  if (!env.GITHUB_ADMIN_TOKEN) return '';
  const repo = env.EXFLOW_REPO || 'EXELYN404/ExFlow';
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/package.json?ref=master`, {
    headers: ghHeaders(env),
  });
  if (!res.ok) return '';
  const meta = await res.json();
  try {
    return JSON.parse(atob(meta.content.replace(/\n/g, ''))).version ?? '';
  } catch {
    return '';
  }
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

async function bumpFile(env, path, update, message) {
  const repo = env.EXFLOW_REPO || 'EXELYN404/ExFlow';
  const base = `https://api.github.com/repos/${repo}/contents/${path}`;
  const head = await fetch(`${base}?ref=master`, { headers: ghHeaders(env) });
  if (!head.ok) return { ok: false, message: `Gagal membaca ${path} (${head.status})` };
  const meta = await head.json();
  if (typeof meta.content !== 'string' || !meta.content) {
    return { ok: false, message: `Isi ${path} tidak terbaca dari GitHub` };
  }
  const content = atob(meta.content.replace(/\n/g, ''));
  const next = update(content);
  if (next === content) return { ok: true, changed: false };
  const put = await fetch(base, {
    method: 'PUT',
    headers: ghHeaders(env),
    body: JSON.stringify({ message, content: btoa(next), sha: meta.sha, branch: 'master' }),
  });
  return put.ok ? { ok: true, changed: true } : { ok: false, message: `Gagal menulis ${path} (${put.status})` };
}

async function release(env, version) {
  const clean = String(version ?? '').trim().replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(clean)) return { ok: false, message: 'Format versi harus x.y.z' };
  if (!env.GITHUB_ADMIN_TOKEN) return { ok: false, message: 'GITHUB_ADMIN_TOKEN belum dipasang.' };
  const repo = env.EXFLOW_REPO || 'EXELYN404/ExFlow';
  const apply = (text) => text.replace(/("version"\s*:\s*")[^"]+(")/, `$1${clean}$2`);

  const pkg = await bumpFile(env, 'package.json', apply, `Release ${clean}`);
  if (!pkg.ok) return pkg;

  const conf = await bumpFile(
    env,
    'src-tauri/tauri.conf.json',
    (text) => {
      const withVersion = apply(text);
      const current = /"versionCode"\s*:\s*(\d+)/.exec(withVersion);
      return current ? withVersion.replace(/("versionCode"\s*:\s*)\d+/, `$1${Number(current[1]) + 1}`) : withVersion;
    },
    `Release ${clean}`,
  );
  if (!conf.ok) return conf;

  const workflow = env.EXFLOW_WORKFLOW || 'android.yml';
  const dispatch = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: ghHeaders(env),
    body: JSON.stringify({ ref: 'master' }),
  });
  if (!dispatch.ok) return { ok: false, message: `Versi dinaikkan, tapi build gagal dipicu (${dispatch.status})` };
  return { ok: true, message: `Versi ${clean} di-commit ke master dan build APK sudah dipicu.` };
}

/* ----------------------------------------------------------------- router */

async function render(env, data) {
  const [kind, a, b] = String(data ?? '').split(':');
  switch (kind) {
    case 'm':
      return menuScreen();
    case 'hp':
      return helpScreen();
    case 'st':
      return statusScreen(env);
    case 'ls':
      return listScreen(env, a || '0', Number(b) || 0);
    case 'ld':
      return detailScreen(env, a);
    case 'ex':
      return extendScreen(a);
    case 'exy':
      return confirmExtend(a, b);
    case 'qt':
      return quotaScreen(env);
    case 'lg':
      return logScreen(env);
    case 'an':
      return announcementScreen(env);
    case 'anp':
      return confirmAnnouncement(a);
    case 'mx':
      return maintenanceScreen(env);
    case 'rl':
      return releaseScreen(env);
    case 'rlv':
      return releaseInfo(env);
    case 'rlc':
      return confirmRelease(a);
    case 'rv':
      return confirmRevoke(a, false);
    case 'rv2':
      return confirmRevoke(a, true);
    default:
      return menuScreen();
  }
}

async function execute(env, chatId, data) {
  const [kind, a, b] = String(data ?? '').split(':');
  if (kind === 'exz') {
    const result = await extend(env, a, b);
    await audit(env, chatId, 'perpanjang', `${a} ${b} hari`);
    return { ...result, back: `ld:${a}` };
  }
  if (kind === 'rvz') {
    const result = await revoke(env, a);
    await audit(env, chatId, 'cabut', a);
    return { ...result, back: 'ls:a:0' };
  }
  if (kind === 'mxc') {
    const on = a === 'on';
    await setFlag(env, 'maintenance', on ? 'on' : 'off');
    await audit(env, chatId, 'perawatan', on ? 'on' : 'off');
    return {
      ok: true,
      message: on ? 'Mode perawatan aktif. Aplikasi menolak permintaan baru.' : 'Mode perawatan dimatikan.',
      back: 'mx',
    };
  }
  if (kind === 'anz') {
    const text = a === 'off' ? '' : ANNOUNCEMENTS[a] ?? '';
    await setFlag(env, 'notice', text);
    await audit(env, chatId, 'pengumuman', text.slice(0, 120) || 'hapus');
    return {
      ok: true,
      message: text ? `Pengumuman terpasang:\n\n<i>${esc(text)}</i>` : 'Pengumuman dihapus.',
      back: 'an',
    };
  }
  if (kind === 'rlz') {
    const result = await release(env, a);
    await audit(env, chatId, 'rilis', a);
    return { ...result, back: 'rl' };
  }
  return { ok: false, message: 'Aksi tidak dikenal.', back: 'm' };
}

/** Webhook entry: always 200 so Telegram never retries. */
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
    const data = String(query.data ?? '');
    if (!isAdmin(env, chatId)) {
      await answer(env, query.id, 'Bukan admin.');
      return new Response('ok');
    }
    let screen;
    if (/^(exz|rvz|mxc|anz|rlz):/.test(data)) {
      const result = await execute(env, chatId, data);
      screen = {
        text: result.message,
        kb: [[{ text: '◀ Kembali', callback_data: result.back }], ...nav()],
      };
      await answer(env, query.id, result.ok ? 'Selesai.' : 'Gagal.');
    } else {
      screen = await render(env, data);
      await answer(env, query.id);
    }
    if (messageId) await edit(env, chatId, messageId, screen.text, screen.kb);
    else await send(env, chatId, screen.text, screen.kb);
    return new Response('ok');
  }

  const message = update.message ?? update.channel_post;
  const chatId = message?.chat?.id;
  if (!message?.text) return new Response('ok');

  if (!isAdmin(env, chatId)) {
    await send(
      env,
      chatId,
      `Chat ini belum diizinkan.\nChat id: <code>${chatId}</code>\nTambahkan id itu ke secret <code>TELEGRAM_ADMIN_CHAT</code>.`,
    );
    return new Response('ok');
  }

  const text = String(message.text).trim();
  if (!text.startsWith('/')) {
    const screen = menuScreen();
    await send(env, chatId, screen.text, screen.kb);
    return new Response('ok');
  }

  const [rawCmd, ...args] = text.split(/\s+/);
  const cmd = rawCmd.slice(1).split('@')[0].toLowerCase();

  const screenFor = async (data) => {
    const screen = await render(env, data);
    await send(env, chatId, screen.text, screen.kb);
  };

  if (['start', 'menu', 'help'].includes(cmd)) return screenFor('m').then(() => new Response('ok'));
  if (cmd === 'whoami') {
    await send(env, chatId, `Chat id: <code>${chatId}</code>`);
    return new Response('ok');
  }
  if (cmd === 'status') return screenFor('st').then(() => new Response('ok'));
  if (cmd === 'lisensi') {
    const filter = args[0] === 'aktif' ? 'a' : args[0] === 'kosong' ? 'u' : '0';
    return screenFor(`ls:${filter}:0`).then(() => new Response('ok'));
  }
  if (cmd === 'kuota') return screenFor('qt').then(() => new Response('ok'));
  if (cmd === 'log') return screenFor('lg').then(() => new Response('ok'));
  if (cmd === 'rilis') return screenFor('rl').then(() => new Response('ok'));

  if (cmd === 'info') {
    const row = await findLicense(env, args[0]);
    return (row ? screenFor(`ld:${row.code}`) : send(env, chatId, 'Kode tidak ditemukan.')).then(() => new Response('ok'));
  }
  if (cmd === 'cari') {
    const like = `%${args.join(' ')}%`;
    const rows = await env.DB.prepare(
      'SELECT code FROM licenses WHERE code LIKE ? OR student_name LIKE ? OR device_id LIKE ? ORDER BY created_at DESC LIMIT 6',
    )
      .bind(like, like, like)
      .all();
    const items = rows.results ?? [];
    const kb = items.length
      ? items.map((row) => [{ text: row.code, callback_data: `ld:${row.code}` }])
      : [[{ text: 'Tidak ada hasil', callback_data: 'ls:0:0' }]];
    await send(env, chatId, `<b>Hasil "${esc(args.join(' '))}"</b>`, [...kb, ...nav()]);
    return new Response('ok');
  }
  if (cmd === 'perpanjang') {
    if (!pinOk(env, args[2])) return send(env, chatId, NEED_PIN).then(() => new Response('ok'));
    const row = await findLicense(env, args[0]);
    if (!row) return send(env, chatId, 'Kode tidak ditemukan.').then(() => new Response('ok'));
    const result = await extend(env, row.code, args[1]);
    await audit(env, chatId, 'perpanjang', `${row.code} ${args[1]}`);
    await send(env, chatId, result.message);
    return new Response('ok');
  }
  if (cmd === 'cabut') {
    if (!pinOk(env, args[1])) return send(env, chatId, NEED_PIN).then(() => new Response('ok'));
    const result = await revoke(env, args[0]);
    await audit(env, chatId, 'cabut', args[0]);
    await send(env, chatId, result.message);
    return new Response('ok');
  }
  if (cmd === 'kunci') {
    if (!pinOk(env, args[1])) return send(env, chatId, NEED_PIN).then(() => new Response('ok'));
    const on = (args[0] ?? '').toLowerCase() === 'on';
    await setFlag(env, 'maintenance', on ? 'on' : 'off');
    await audit(env, chatId, 'perawatan', on ? 'on' : 'off');
    await send(env, chatId, on ? 'Mode perawatan aktif.' : 'Mode perawatan dimatikan.');
    return new Response('ok');
  }
  if (cmd === 'siarkan') {
    const note = args.join(' ').trim();
    const off = /^off$/i.test(note);
    await setFlag(env, 'notice', off ? '' : note);
    await audit(env, chatId, 'pengumuman', note.slice(0, 120) || 'hapus');
    await send(env, chatId, off ? 'Pengumuman dihapus.' : 'Pengumuman terpasang.');
    return new Response('ok');
  }
  if (cmd === 'rilis' && (args[0] ?? '').toLowerCase() === 'baru') {
    if (!pinOk(env, args[args.length - 1])) return send(env, chatId, NEED_PIN).then(() => new Response('ok'));
    const result = await release(env, args[1]);
    await audit(env, chatId, 'rilis', args[1]);
    await send(env, chatId, result.message);
    return new Response('ok');
  }

  return screenFor('m').then(() => new Response('ok'));
}

/** Guarded health check: which bot token the worker actually holds. */
export async function botIdentity(request, env) {
  if (!env.TELEGRAM_WEBHOOK_SECRET || request.headers.get('x-telegram-bot-api-secret-token') !== env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response(JSON.stringify({ ok: false }), { status: 403, headers: { 'content-type': 'application/json' } });
  }
  const data = await fetch(`${API(env)}/getMe`).then((res) => res.json()).catch(() => ({}));
  return new Response(
    JSON.stringify({ ok: Boolean(data?.ok), username: data?.result?.username ?? '', id: data?.result?.id ?? 0 }),
    { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } },
  );
}

/** Public flags the app reads on startup. */
export async function appNotice(env) {
  const maintenance = (await flag(env, 'maintenance')) === 'on';
  const notice = await flag(env, 'notice');
  const notes = await flag(env, 'release_notes');
  return new Response(JSON.stringify({ ok: true, maintenance, notice, notes }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
    },
  });
}
