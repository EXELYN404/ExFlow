# ExFlow

Vibe coding workspace untuk Android: satu UI web (Vite + React + Tailwind) di dalam
WebView Tauri v2, dengan engine Lyn yang berjalan sebagai sidecar native.

Tidak ada data contoh. Semua proyek adalah folder nyata di perangkat, dan setiap
tulisan agen berasal dari model yang benar-benar dipanggil lewat API provider.

## Arsitektur

```
Vite/React/Tailwind  ── HTTP + WebSocket ──>  Lyn 1.3 (sidecar native)
      │                                             │
      └── Tauri v2 (Rust host, WebView Android) ────┘  ~/…/workspace/<id>/
```

- **UI**: `src/` — satu sumber tampilan untuk preview browser dan APK. `base: './'`
  di `vite.config.ts`, semua aset lokal (`@fontsource-variable/inter`,
  `lucide-react`), tanpa CDN.
- **Host**: `src-tauri/` — Rust menjalankan sidecar, meneruskan panggilan HTTP
  (`lyn_request`) dan menyimpan ekspor ZIP.
- **Engine**: `lyn/src/main.lyn` — folder proyek, struktur file, konfigurasi
  provider, eksekusi alat agen, static preview, dan WebSocket `/ws/agent`.

## Fitur

- **Proyek** — buat folder baru (index.html, styles/app.css, scripts/app.js,
  assets/, README, .gitignore), lihat struktur file, baca isi file, ekspor ZIP,
  tandai selesai, hapus dari disk.
- **Agent** — tiga persona (Kilo, OpenCode, Forge) memakai provider
  OpenAI-compatible yang kamu isi sendiri. Agen membalas dengan blok
  `<tool name="write_file" path="…">…</tool>`; engine menulis file itu ke disk,
  mengirim hasilnya balik ke model, lalu mengulang sampai selesai (maks. 5 langkah).
- **Live Preview** — iframe memuat `index.html` asli dari engine
  (`/preview/<id>/index.html`) dengan MIME type yang benar.
- **Koneksi model tanpa setup** — sekali buka, mode gratis sudah aktif dan
  semua agent bisa dipakai tanpa login. Halaman koneksi hanya menampilkan badge
  hijau "Siap Digunakan (Mode Gratis Aktif)" plus dua tombol login satu klik
  (Google, OpenRouter). Base URL, nama model, dan formulir API key tidak lagi
  tampil di layar utama; kolom API key hanya muncul di dalam panel opsional
  "Punya API Key sendiri? Tempel di sini". Jenis kunci dikenali otomatis
  (`sk-or-…` OpenRouter, `AIza…` Gemini, `nvapi-…` NVIDIA) lalu diuji sebelum
  disimpan ke `.exflow/config.json` (hanya ditampilkan tersamar).
- **Exelyn Research** — mode chat default: tanya jawab teknis dengan pencarian
  web dan daftar sumber asli di bawah jawaban. Rute gratis dicoba berurutan
  (OpenCode Zen → rute cadangan), dan bila semua penyedia gratis sedang penuh
  aplikasi menampilkan pesan kuota, bukan jawaban palsu.
- **Kelas** — akademi 7 modul bergaya kursus interaktif: konsep, diagram,
  perbandingan prompt kurang tepat vs terstruktur (dengan syntax highlighting),
  dan cek pemahaman. Progres hanya bertambah setelah semua jawaban benar dan
  tombol Selesaikan ditekan; disimpan sebagai `.exflow/progress.json`.
- **Koleksi prompt proyek** — tab terpisah di Kelas berisi template landing page,
  katalog WhatsApp, kasir POS, dan company profile dengan tombol salin.

## Mode gratis, login, dan riset

Engine memilih rute model secara otomatis:

| Urutan | Rute | Syarat |
| --- | --- | --- |
| 1 | Akun yang login (OpenRouter OAuth / kunci sendiri) | pengguna menekan tombol login |
| 2 | Mode gratis bawaan (`EXFLOW_FREE_BASE`, default OpenCode Zen) | tanpa syarat |
| 3 | Rute gratis cadangan (`EXFLOW_FREE_FALLBACKS`) | tanpa syarat |

Pencarian web Exelyn Research memakai Tavily bila `TAVILY_API_KEY` diisi, lalu
SearXNG bila `EXFLOW_SEARX_BASE` diisi, lalu Bing RSS, lalu DuckDuckGo. Hasil
yang tidak relevan dibuang; kalau tidak ada yang lolos, jawaban tampil tanpa
bagian sumber.

Salin `.env.example` menjadi `.env` di folder kerja engine. Isi yang opsional:
`NVIDIA_API_KEY` (riset kualitas tinggi), `TAVILY_API_KEY` (pencarian paling
stabil), `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (mengaktifkan tombol Google).

Login memakai OAuth PKCE di browser sistem. Daftarkan redirect URI
`http://127.0.0.1:12001/api/auth/callback` pada klien OAuth Google/OpenRouter,
lalu kembali ke aplikasi — sesi terdeteksi otomatis lewat polling
`/api/auth/session`.

## Menjalankan (pengembangan)

```bash
npm install
bash scripts/dev.sh        # build engine bila perlu, jalankan engine :12001 lalu Vite :12000
```

Buka `http://localhost:12000`. Tab: `?tab=proyek`, `?tab=agent`.

## Membangun APK

```bash
bash scripts/build-lyn.sh                 # build/exflow-server untuk host
export ANDROID_NDK_HOME=/path/to/ndk
bash scripts/build-android-engine.sh      # sidecar per ABI + patch cleartext loopback
npx tauri android init                    # sekali saja
npx tauri android build
```

`scripts/patch-android-cleartext.sh` mengizinkan cleartext hanya karena WebView
menghubungi engine di `127.0.0.1:12001`.

## API engine

| Metode | Path | Keterangan |
| --- | --- | --- |
| GET | `/api/health` | status engine + jumlah proyek |
| GET/POST | `/api/projects` | daftar / buat proyek |
| GET | `/api/projects/:id` | detail proyek |
| POST | `/api/projects/:id/status` | `active` / `done` |
| DELETE | `/api/projects/:id` | hapus folder |
| GET | `/api/projects/:id/tree` | struktur folder |
| GET/PUT | `/api/projects/:id/file` | baca / tulis satu file |
| GET | `/api/projects/:id/files` | semua file (untuk ekspor ZIP) |
| GET/POST | `/api/settings` | baca / simpan konfigurasi provider |
| POST | `/api/settings/test` | uji kunci dengan satu completion kecil |
| POST | `/api/settings/key` | simpan kunci baru, deteksi jenis, uji, lalu aktifkan |
| POST | `/api/research` | `{question, messages[]}` → jawaban + `sources[]` |
| GET | `/api/auth/session` | status sesi: mode `free` / `key` / `oauth`, kuota |
| GET | `/api/auth/providers` | provider login yang kredensialnya tersedia |
| GET | `/api/auth/start?provider=` | mulai OAuth PKCE, balikan URL otorisasi |
| GET | `/api/auth/callback` | penukaran kode → token, lalu halaman penutup |
| POST | `/api/auth/logout` | hapus sesi, kembali ke mode gratis |
| GET | `/api/models` | daftar model dari provider |
| GET/POST | `/api/progress` | progres kurikulum `{modules:[{id}]}` |
| GET | `/preview/<id>/…` | berkas statis proyek |
| WS | `/ws/agent` | `{project, prompt, agent}` → event `start/status/message/tool/done/error` |

## Catatan

- Provider harus kompatibel OpenAI (`POST /chat/completions`, `GET /models`).
- Rute gratis memakai endpoint keyless pihak ketiga; bila penyedia membatasi
  kuota, aplikasi menampilkan pesan aslinya dan menyarankan login.
- Tombol login hanya membuka browser sistem lewat plugin `opener`; tidak ada
  WebView yang menyimpan kredensial.
- Engine membatasi path ke dalam folder proyek (tanpa `..`, tanpa path absolut).
