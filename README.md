# ExFlow

Vibe coding workspace untuk Android: satu UI web (Vite + React + Tailwind) di dalam
WebView Tauri v2, dengan engine Lyn yang berjalan sebagai sidecar native.

Tidak ada data contoh. Semua proyek adalah folder nyata di perangkat, dan setiap
tulisan agen berasal dari model yang benar-benar dipanggil lewat API provider.

Versi terbaru: **0.3.3** (versionCode 16).

```bash
# pasang APK rilis terbaru
gh release download --repo EXELYN404/ExFlow --pattern '*.apk'
adb install -r ExFlow-0.3.3.apk
```

Setiap rilis ditandatangani dengan kunci yang sama, sehingga pembaruan bisa
dipasang menimpa versi sebelumnya tanpa menghapus data proyek.

## Build APK

Ikon launcher dibuat dari `src-tauri/icons/app-icon.png` lewat `npx tauri icon`,
lalu Gradle menandatangani APK sendiri (`signingConfigs.exflowRelease` dibaca dari
environment) sehingga `zipalign` dan `apksigner` v1+v2+v3 berjalan di dalam build.
APK tidak pernah diubah setelah ditandatangani.

Sebelum diunggah, `.github/workflows/android.yml` menjalankan empat gerbang audit
dan berhenti kalau salah satu gagal:

1. ukuran APK wajar dan muatan native (`libexflow*`) di atas 18 MB;
2. `assets/dist/index.html`, bundel JS/CSS, dan logo tiap persona agen ada;
3. `lib/arm64-v8a/libexflow-server.so` (engine Lyn) dan `libexflow_lib.so` (Rust) ada;
4. `apksigner verify` melaporkan skema v2 dan v3 aktif, dan `zipalign -c` lolos;
5. `usesCleartextTraffic` aktif (preview engine lewat `127.0.0.1`) dan
   `com/exelyn/exflow/InstallerPlugin` ada di dex (tanpa itu aplikasi gagal start);
6. CSP `connect-src` memuat host server lisensi (`scripts/check-license-csp.py`),
   kalau tidak aktivasi lisensi akan diblokir WebView.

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
- **Agent** — tiga persona agen, masing-masing dengan tombol **Masuk** sendiri:
  kunci diuji ke provider lebih dulu, disimpan per agen, dan hanya dipakai agen itu.
  Tanpa kunci, agen memakai akun OpenRouter yang login atau rute gratis. Agen memakai provider
  OpenAI-compatible yang kamu isi sendiri. Agen membalas dengan blok
  `<tool name="write_file" path="…">…</tool>`; engine menulis file itu ke disk,
  mengirim hasilnya balik ke model, lalu mengulang sampai selesai (maks. 5 langkah).
- **Dokumen** — minta PDF, Excel (XLSX), Word (DOCX), atau CSV di chat dan agen
  membalas dengan blok `exflow-doc`; aplikasi merender kartu berkas dengan tabel
  isi dan tombol unduh. Berkas dibuat di perangkat (jsPDF, SheetJS, docx), tidak
  dikirim ke server mana pun. Standar tata letak dan bahasanya ada di
  `src/skills/enterpriseDocs.ts` dan disalin ke prompt engine oleh
  `scripts/sync-doc-skill.py`.
- **Invoice dan penawaran** — tombol **Buat Penawaran / Invoice PDF** pada kartu
  proyek: nomor otomatis `QUO-YYYYMM-XXX` atau `INV-YYYYMM-XXX`, item dengan
  jumlah dan harga, PPN, catatan pembayaran, pratinjau PDF asli, lalu simpan ke
  folder Unduhan perangkat.
- **Undo versi** — engine menyalin folder proyek ke `.exflow/snapshots/<id>/`
  sebelum setiap permintaan ke agen, maksimal sepuluh versi. Tombol **Undo** di
  header agen memulihkan versi mana pun; pemulihan menyimpan salinan dulu
  sehingga langkah itu sendiri bisa dibatalkan.
- **Live Preview** — iframe memuat `index.html` asli dari engine
  (`/preview/<id>/index.html`) dengan MIME type yang benar.
- **Ruang kolaborasi** — host membuat room untuk satu proyek dan membagikan
  kode undangan plus alamat hostnya. Anggota menempel keduanya di kartu
  **Gabung room**; seluruh panggilan room mengikuti alamat host itu, termasuk
  preview proyek. Giliran yang diminta anggota dijalankan di perangkat anggota
  dengan model dan kuncinya sendiri, lalu hasil file serta jawabannya ditulis
  balik ke proyek di host, sehingga host tidak perlu memegang kunci anggota.
- **Koneksi model tanpa setup** — sekali buka, mode gratis sudah aktif dan
  semua agent bisa dipakai tanpa login. Halaman koneksi hanya menampilkan badge
  hijau "Siap Digunakan (Mode Gratis Aktif)" plus tombol hubungkan akun
  OpenRouter. Base URL, nama model, dan formulir API key tidak lagi
  "Punya API Key sendiri? Tempel di sini". Jenis kunci dikenali otomatis
  (`sk-or-…` OpenRouter, `AIza…` Gemini, `nvapi-…` NVIDIA) lalu diuji sebelum
  disimpan ke `.exflow/config.json` (hanya ditampilkan tersamar).
- **Exelyn Research** — mode chat default: tanya jawab teknis dengan kunci
  NVIDIA yang tersimpan khusus untuk mode ini (kunci `nvapi-…` tidak pernah
  dipakai mode agen). Bila kunci belum ada, rute gratis dicoba berurutan dan
  aplikasi menampilkan pesan kuota, bukan jawaban palsu. Jawaban dikirim
  streaming per potongan dari engine, termasuk saat model sedang menalar;
  setiap pesan punya tombol salin dan teksnya bisa diseleksi.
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
| 1 | Kunci sendiri (OpenRouter/Gemini/NVIDIA) | kunci diuji lalu disimpan |
| 2 | Mode gratis bawaan (`EXFLOW_FREE_BASE`, default OpenCode Zen) | tanpa syarat |
| 3 | Rute gratis cadangan (`EXFLOW_FREE_FALLBACKS`) | tanpa syarat |

Kedua rute gratis bersifat best-effort: OpenCode Zen sekarang menolak pemakaian
anonim (HTTP 429 `FreeUsageLimitError`) dan rute cadangan Pollinations membatasi
1 permintaan per 45 detik per jaringan. Cukup untuk uji cepat, tidak cukup untuk
agen 5 langkah. Untuk pemakaian nyata sambungkan akun/kunci. Kalau operator punya
gateway sendiri, isi `EXFLOW_FREE_BASE` + `EXFLOW_FREE_MODEL` + `EXFLOW_FREE_KEY`
(kunci hanya di sisi engine, tidak pernah dikirim ke aplikasi).

Pencarian web Exelyn Research memakai Tavily bila `TAVILY_API_KEY` diisi, lalu
SearXNG bila `EXFLOW_SEARX_BASE` diisi, lalu Bing RSS, lalu DuckDuckGo. Hasil
yang tidak relevan dibuang; kalau tidak ada yang lolos, jawaban tampil tanpa
bagian sumber.

Salin `.env.example` menjadi `.env` di folder kerja engine. Isi yang opsional:
`NVIDIA_API_KEY` (khusus mode Exelyn Research), `TAVILY_API_KEY` (pencarian
paling stabil), `EXFLOW_FREE_BASE` dan `EXFLOW_FREE_FALLBACKS` (rute gratis).

Kunci yang ditempel di aplikasi disimpan ke `.exflow/config.json` di dalam
folder data aplikasi. Folder itu di-set `0700` oleh host Tauri, dan di Android
berada di penyimpanan privat aplikasi (tidak bisa dibaca aplikasi lain). Login OpenRouter memakai OAuth PKCE di browser sistem; daftarkan redirect
URI `http://127.0.0.1:12001/api/auth/callback`, lalu sesi terdeteksi otomatis
lewat polling `/api/auth/session`.

## Menjalankan (pengembangan)

```bash
npm install
bash scripts/dev.sh        # build engine bila perlu, jalankan engine :12001 lalu Vite :12000
```

Buka `http://localhost:12000`. Tab: `?tab=proyek`, `?tab=agent`.

## Membangun APK

APK universal (arm64-v8a, armeabi-v7a, x86_64) dibangun di GitHub Actions
(`.github/workflows/android.yml`, tombol *Run workflow* atau setiap push ke
`master`) dan hasilnya diunduh dari tab **Actions → exflow-apk**.

Alur lokal yang sama:

```bash
bash scripts/build-lyn.sh                     # compiler lyn + build/exflow-server (host)
export ANDROID_NDK_HOME=/path/to/ndk
bash scripts/build-curl-android.sh arm64-v8a  # libcurl + mbedTLS statis untuk sidecar
bash scripts/build-curl-android.sh armeabi-v7a
bash scripts/build-curl-android.sh x86_64
bash scripts/build-android-engine.sh          # sidecar per ABI + patch cleartext loopback
npx tauri android init                        # sekali saja
npx tauri android build --apk --target aarch64 armv7 x86_64
```

Engine butuh HTTPS untuk memanggil penyedia model, sedangkan NDK tidak membawa
TLS. Karena itu `scripts/build-curl-android.sh` membangun libcurl + mbedTLS
statis, dan `scripts/android-cc-shim.py` membuang `-I /usr/include/x86_64-linux-gnu`
yang selalu ditambahkan Lyn saat mengompilasi runtime-nya (jalur header glibc
host itu merusak build Android).

Penandatanganan APK memakai empat secret repositori: `ANDROID_KEYSTORE_BASE64`
(PKCS12/JKS dalam base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD`. Tanpa keempatnya workflow tetap jalan tetapi menghasilkan
APK debug.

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
| GET | `/api/projects/:id/snapshots` | daftar versi tersimpan (maks. 10) |
| POST | `/api/projects/:id/snapshot` | buat checkpoint manual |
| POST | `/api/projects/:id/snapshot/restore` | pulihkan versi `{snapshot}` |
| GET/POST | `/api/settings` | baca / simpan konfigurasi provider |
| POST | `/api/settings/test` | uji kunci dengan satu completion kecil |
| POST | `/api/settings/key` | simpan kunci baru, deteksi jenis, uji, lalu aktifkan |
| GET | `/api/agents` | status koneksi tiap agen (kilo/opencode/forge) |
| POST | `/api/agents/:agent/key` | uji lalu simpan kunci khusus satu agen |
| POST | `/api/agents/:agent/clear` | hapus kunci agen, kembali ke akun/rute bersama |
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
