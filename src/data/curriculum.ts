export type Quiz = {
  question: string;
  options: string[];
  answer: number;
  why: string;
};

export type Track = 'Dasar Vibe Coding' | 'Bangun & Kirim' | 'Skala & Agensi';

export type Module = {
  id: string;
  track: Track;
  title: string;
  minutes: number;
  subtitle: string;
  concept: string[];
  diagram?: { label: string; language: string; code: string };
  badPrompt: string;
  goodPrompt: string;
  takeaways: string[];
  quiz: Quiz[];
};

export const MODULES: Module[] = [
  {
    id: 'm01-vibe-coding',
    track: 'Dasar Vibe Coding',
    title: 'Apa itu Vibe Coding?',
    minutes: 6,
    subtitle: 'Beda mengetik kode baris demi baris dengan menjadi arsitek aplikasi bersama AI.',
    concept: [
      'Vibe coding adalah cara membangun aplikasi di mana kamu memegang peran arsitek: kamu menentukan masalah, siapa penggunanya, dan seperti apa hasil akhirnya. Agent yang menulis file, memilih struktur, dan menjalankan perubahan.',
      'Dulu, membuat aplikasi berarti menghafal sintaks. Sekarang beban itu pindah ke kualitas keputusan: fitur apa yang penting, batasan apa yang tidak boleh dilanggar, dan kapan sebuah hasil sudah layak dikirim ke klien.',
      'Karena itu hasil vibe coding sangat ditentukan oleh instruksi. Satu masalah jelas dengan tiga fitur wajib hampir selalu lebih baik daripada sepuluh ide yang bercampur dalam satu paragraf.',
    ],
    diagram: {
      label: 'peran kamu vs peran agent',
      language: 'markdown',
      code: `KAMU (arsitek)                 AGENT (pelaksana)
- tentukan masalah       ->    - baca struktur proyek
- pilih 3 fitur wajib    ->    - rencanakan file yang disentuh
- tentukan batasan       ->    - tulis / ubah file nyata
- nilai hasil di layar   ->    - perbaiki error, laporkan`,
    },
    badPrompt: 'Buatkan aplikasi keren buat jualan.',
    goodPrompt:
      'Buat katalog produk untuk toko bunga rumahan.\nTarget: pembeli di HP, koneksi lambat.\nFitur wajib: daftar 6 produk, filter kategori, tombol pesan WhatsApp.\nBatasan: satu halaman, tanpa login, data dari file JSON lokal.\nSelesai jika: halaman terbuka di bawah 2 detik dan tombol WA membawa nama produk.',
    takeaways: [
      'Kamu mengarahkan, agent mengeksekusi: keputusan tetap milikmu.',
      'Satu masalah, satu target pengguna, satu batasan per putaran.',
      'Tulis kondisi selesai supaya hasil bisa dinilai, bukan dirasa-rasa.',
    ],
    quiz: [
      {
        question: 'Apa bagian paling penting dari permintaan ke agent?',
        options: [
          'Kalimat sepanjang mungkin agar terlihat serius',
          'Masalah, batasan, dan kondisi selesai yang jelas',
          'Nama library terbaru yang sedang populer',
        ],
        answer: 1,
        why: 'Agent butuh arah dan ukuran keberhasilan. Teks panjang tanpa batasan hanya menambah tebakan.',
      },
    ],
  },
  {
    id: 'm02-agent',
    track: 'Dasar Vibe Coding',
    title: 'Mengenal AI Agent & Cara Kerjanya',
    minutes: 11,
    subtitle: 'Chatbot menjawab teks; agent memegang tools dan mengubah file. Ini cara kerjanya.',
    concept: [
      'Chatbot biasa hanya mengembalikan teks. Kamu bertanya, ia menjawab, selesai — tidak ada yang berubah di perangkatmu. Agent berbeda: ia punya tangan berupa tools untuk membuat folder, menulis banyak file, membaca struktur proyek, dan memperbaiki error yang ia temukan sendiri.',
      'Karena punya tangan, agent bekerja dalam putaran: baca perintah, rencanakan file, tulis, cek hasil, lalu perbaiki. Satu instruksi bisa berubah menjadi sepuluh file nyata tanpa kamu salin tempel.',
      'Tiga agent di ExFlow punya karakter berbeda. Kilo cepat untuk desain awal dan prototype. OpenCode kuat merapikan struktur dan mengedit banyak file tertib. OpenHands eksekutor penuh untuk fitur kompleks dan perbaikan error berantai.',
      'Kuncinya tetap sama: beri satu tujuan per putaran, sebutkan file yang boleh disentuh, dan minta agent berhenti lalu melapor.',
    ],
    diagram: {
      label: 'satu putaran kerja agent',
      language: 'json',
      code: `{
  "tujuan": "tambah filter kategori di katalog",
  "boleh_sentuh": ["index.html", "app.js", "styles.css"],
  "langkah": [
    "baca struktur proyek",
    "tulis perubahan file",
    "jalankan cek error",
    "laporkan file yang berubah"
  ],
  "berhenti_setelah": "filter bisa diklik dan daftar ikut berubah"
}`,
    },
    badPrompt: 'Tolong bikinin website keren dong, yang lengkap ya.',
    goodPrompt:
      'Tugas: tambah filter kategori di katalog proyek ini.\nSentuh hanya: index.html, app.js, styles.css.\nIsi: tombol Semua, Buket, Vas, Hadiah; klik tombol memfilter kartu.\nJangan: menambah framework, menghapus file, atau mengubah README.\nSetelah selesai: laporkan file yang berubah dan cara menguji filternya.',
    takeaways: [
      'Chatbot menjawab; agent mengeksekusi file nyata lewat tools.',
      'Kilo untuk desain awal, OpenCode untuk struktur, OpenHands untuk fitur kompleks.',
      'Sebut file yang boleh disentuh agar agent tidak menulis ulang semuanya.',
      'Minta agent berhenti dan melapor, lalu nilai hasilnya di Live Preview.',
    ],
    quiz: [
      {
        question: 'Apa yang membuat agent berbeda dari chatbot?',
        options: [
          'Jawabannya lebih panjang',
          'Ia punya tools untuk membaca dan menulis file proyek',
          'Ia hanya bisa dipakai lewat browser',
        ],
        answer: 1,
        why: 'Perbedaan intinya ada pada tools: agent bisa membuat folder, menulis file, dan memperbaiki error sendiri.',
      },
      {
        question: 'Kamu ingin memecah satu file besar menjadi komponen rapi. Agent mana yang paling pas?',
        options: [
          'Kilo, karena paling cepat membuat desain',
          'OpenCode, karena kuat merapikan struktur dan mengedit banyak file',
          'Semua sama saja',
        ],
        answer: 1,
        why: 'OpenCode dirancang untuk pekerjaan struktur: memecah komponen dan mengedit banyak file dengan tertib.',
      },
    ],
  },
  {
    id: 'm03-web-lapis',
    track: 'Dasar Vibe Coding',
    title: 'Fundamental Web & Aplikasi',
    minutes: 9,
    subtitle: 'Frontend, backend, dan database dijelaskan dengan analogi warung, tanpa hafal sintaks.',
    concept: [
      'Bayangkan aplikasi sebagai warung. Frontend adalah etalase dan meja kasir: semua yang dilihat pembeli. Backend adalah dapur: tempat pesanan diproses, aturan dijalankan, dan data disimpan. Database adalah buku catatan stok yang tidak boleh hilang.',
      'Frontend dibuat dari tiga lapis: HTML untuk kerangka (mana judul, mana tombol), CSS untuk penampilan (warna, jarak, ukuran), dan JavaScript untuk perilaku (apa yang terjadi saat tombol diklik).',
      'Backend menerima permintaan lewat API — semacam loket pesanan. Frontend mengirim pesanan, backend memeriksa aturan, lalu menjawab dengan data. Kalau tidak butuh rahasia atau banyak pengguna, aplikasi kecil bisa hidup tanpa backend: cukup file lokal di browser.',
      'Database menyimpan data yang harus bertahan: pesanan, akun, riwayat. Untuk belajar, localStorage di browser sudah cukup. Saat pengguna bertambah, data pindah ke database sungguhan di server.',
    ],
    diagram: {
      label: 'alur satu klik tombol',
      language: 'html',
      code: `<!-- etalase: kerangka halaman -->
<button id="pesan">Pesan sekarang</button>
<p id="status"></p>

<!-- perilaku: diklik lalu bicara ke backend -->
<script>
  document.getElementById('pesan').onclick = async () => {
    const res = await fetch('/api/pesanan', { method: 'POST' });
    document.getElementById('status').textContent =
      res.ok ? 'Pesanan masuk dapur' : 'Gagal, coba lagi';
  };
</script>`,
    },
    badPrompt: 'Bikin sistem pesanan lengkap dengan database.',
    goodPrompt:
      'Buat form pesanan sederhana di satu halaman.\nFrontend: nama, jumlah, tombol Kirim; simpan ke localStorage.\nTanpa backend dulu.\nTampilkan daftar pesanan di bawah form dan tombol hapus per baris.\nSelesai jika: data tetap ada setelah halaman dimuat ulang.',
    takeaways: [
      'Frontend = etalase, backend = dapur, database = buku catatan.',
      'HTML kerangka, CSS penampilan, JavaScript perilaku.',
      'API adalah loket: frontend mengirim permintaan, backend menjawab.',
      'Aplikasi kecil boleh tanpa backend; mulai dari localStorage.',
    ],
    quiz: [
      {
        question: 'Bagian mana yang menyimpan data agar tidak hilang saat halaman ditutup?',
        options: ['HTML', 'CSS', 'Database atau localStorage'],
        answer: 2,
        why: 'HTML dan CSS hanya mengatur tampilan. Data yang harus bertahan disimpan di database atau penyimpanan lokal.',
      },
      {
        question: 'Apa tugas utama backend?',
        options: [
          'Mengatur warna dan jarak tombol',
          'Memproses permintaan, menjalankan aturan, dan mengelola data',
          'Menampilkan animasi di layar',
        ],
        answer: 1,
        why: 'Backend adalah dapur: memproses pesanan, memeriksa aturan, dan menyimpan data.',
      },
    ],
  },
  {
    id: 'm04-struktur-folder',
    track: 'Dasar Vibe Coding',
    title: 'Anatomi Struktur Folder Proyek yang Rapi',
    minutes: 8,
    subtitle: 'Kenapa src, components, pages, assets, dan styles dipisah, dan apa isinya.',
    concept: [
      'Folder adalah cara memberi alamat pada kode. Kalau semua file ditumpuk di satu tempat, agent harus membaca semuanya untuk menemukan satu tombol, dan kamu sulit tahu file mana yang rusak.',
      'Pola yang paling aman untuk pemula: src/ berisi semua kode sumber; components/ untuk potongan tampilan yang dipakai berulang; pages/ untuk halaman utuh; assets/ untuk gambar dan font; styles/ untuk CSS; lib/ atau utils/ untuk fungsi bantu.',
      'Aturan praktisnya: satu file satu tanggung jawab. Kartu produk jangan tinggal di dalam file halaman katalog — pisahkan supaya bisa dipakai di halaman lain.',
      'Saat meminta perubahan, sebut folder tujuan. "Taruh di components" membuat agent tidak menebak dan tidak menaruh segalanya di index.html.',
    ],
    diagram: {
      label: 'struktur proyek yang mudah dirawat',
      language: 'bash',
      code: `proyek/
├── index.html          # pintu masuk, hanya kerangka
├── src/
│   ├── pages/          # halaman utuh: katalog, detail, keranjang
│   ├── components/     # potongan dipakai ulang: kartu, tombol, navbar
│   ├── lib/            # fungsi bantu: format harga, panggil API
│   └── styles/         # css per bagian, bukan satu file raksasa
├── assets/             # gambar, ikon, font lokal
└── README.md           # cara menjalankan proyek`,
    },
    badPrompt: 'Tulis semua kode aplikasi toko di index.html.',
    goodPrompt:
      'Rapikan proyek ini tanpa mengubah tampilan.\nPindahkan kartu produk ke components/produk-card.js, filter ke components/filter-kategori.js, dan format harga ke lib/harga.js.\nindex.html hanya memuat kerangka dan script utama.\nSelesai jika: halaman tetap berjalan sama dan tidak ada file yatim.',
    takeaways: [
      'Satu file satu tanggung jawab; jangan tumpuk semua di index.html.',
      'components untuk potongan berulang, pages untuk halaman utuh.',
      'Sebut folder tujuan saat meminta perubahan.',
      'Struktur rapi membuat agent lebih akurat dan error lebih mudah dicari.',
    ],
    quiz: [
      {
        question: 'Di mana sebaiknya meletakkan kartu produk yang dipakai di dua halaman?',
        options: ['pages/katalog.html', 'components/', 'README.md'],
        answer: 1,
        why: 'Komponen yang dipakai berulang tinggal di components/ agar satu perubahan berlaku di semua tempat.',
      },
    ],
  },
  {
    id: 'm05-prompt-spesifikasi',
    track: 'Bangun & Kirim',
    title: 'Rumus Prompting Anti-Gagal',
    minutes: 10,
    subtitle: 'Spesifikasi, konteks, batasan, dan kondisi selesai: empat bagian yang membuat hasil akurat.',
    concept: [
      'Prompt yang berhasil hampir selalu memuat empat bagian: apa yang dibangun (spesifikasi), untuk siapa dan di mana dipakai (konteks), apa yang tidak boleh dilakukan (batasan), dan bagaimana kita tahu selesai (kondisi selesai).',
      'Spesifikasi menjawab "apa": fitur, isi, jumlah item. Konteks menjawab "untuk siapa": layar HP, koneksi lambat, pengguna awam. Batasan menjaga agar agent tidak menambah hal yang tidak diminta.',
      'Kondisi selesai adalah bagian yang paling sering dilupakan. Tanpa itu, agent berhenti saat merasa cukup, bukan saat kamu bisa menguji hasilnya.',
      'Contoh buruk: "buat halaman login yang bagus". Contoh benar: "buat form login email dan kata sandi, validasi kosong, pesan error di bawah kolom, tanpa backend, selesai jika salah satu kolom kosong tombol tidak aktif".',
    ],
    diagram: {
      label: 'kerangka prompt empat bagian',
      language: 'markdown',
      code: `TUGAS     : apa yang dibangun (satu kalimat)
KONTEKS   : siapa pengguna, layar apa, kondisi apa
BATASAN   : yang tidak boleh dilakukan
SELESAI   : ukuran hasil bisa diuji

contoh:
TUGAS   : form login email + kata sandi
KONTEKS : HP Android, pengguna baru, tanpa backend
BATASAN : jangan pakai framework, jangan kirim data ke server
SELESAI : tombol nonaktif saat kolom kosong, pesan error muncul di bawah kolom`,
    },
    badPrompt: 'Buatkan halaman login yang bagus dan modern.',
    goodPrompt:
      'Buat form login satu halaman.\nKonteks: pengguna HP Android, tanpa backend, data hanya disimpan lokal.\nBatasan: tanpa framework, tanpa gambar eksternal, jangan ubah file lain.\nIsi: kolom email, kolom kata sandi, tombol Masuk, pesan error di bawah kolom.\nSelesai jika: tombol nonaktif saat kolom kosong dan email salah format memunculkan pesan.',
    takeaways: [
      'Empat bagian: tugas, konteks, batasan, kondisi selesai.',
      'Batasan mencegah agent menambah hal yang tidak diminta.',
      'Kondisi selesai membuat hasil bisa diuji, bukan ditebak.',
      'Satu prompt satu tujuan; fitur tambahan masuk putaran berikutnya.',
    ],
    quiz: [
      {
        question: 'Bagian mana yang mencegah agent menambah library yang tidak kamu minta?',
        options: ['Konteks', 'Batasan', 'Judul prompt'],
        answer: 1,
        why: 'Batasan berisi larangan eksplisit, misalnya "tanpa framework" atau "jangan ubah file lain".',
      },
      {
        question: 'Mengapa kondisi selesai penting?',
        options: [
          'Agar prompt terlihat panjang',
          'Agar kamu bisa menguji apakah hasilnya sudah benar',
          'Agar agent memakai model yang lebih mahal',
        ],
        answer: 1,
        why: 'Kondisi selesai memberi ukuran objektif: hasil diuji, bukan dinilai berdasarkan perasaan.',
      },
    ],
  },
  {
    id: 'm06-pecah-tugas',
    track: 'Bangun & Kirim',
    title: 'Memecah Proyek Besar Menjadi Tugas Kecil',
    minutes: 9,
    subtitle: 'Strategi bertahap agar agent tidak halusinasi dan tidak merusak kode yang sudah jalan.',
    concept: [
      'Agent yang diminta membangun sepuluh fitur sekaligus cenderung menulis ulang file yang sudah benar. Ia juga lebih mudah kehilangan konteks dan mengarang nama fungsi.',
      'Pecah pekerjaan menjadi potongan yang bisa diuji sendiri. Satu potongan = satu perubahan yang terlihat di layar. Contoh urutan: kerangka halaman, data contoh, daftar produk, filter, keranjang, checkout.',
      'Setiap potongan diakhiri dengan pemeriksaan: buka Live Preview, coba fiturnya, baru lanjut. Kalau ada yang rusak, kamu tahu persis putaran mana penyebabnya.',
      'Simpan rencana sebagai daftar centang. Saat meminta potongan berikutnya, cukup sebut nomor dan hasil yang diharapkan — agent tidak perlu menebak keseluruhan proyek.',
    ],
    diagram: {
      label: 'rencana bertahap yang bisa diuji',
      language: 'markdown',
      code: `- [x] 1. kerangka halaman + navigasi
- [x] 2. data contoh 6 produk (JSON lokal)
- [x] 3. daftar produk tampil dari data
- [ ] 4. filter kategori      <- sedang dikerjakan
- [ ] 5. tombol pesan WhatsApp
- [ ] 6. halaman detail produk

aturan: satu nomor per putaran, uji dulu, baru lanjut`,
    },
    badPrompt: 'Bangun seluruh aplikasi toko sekarang: katalog, keranjang, checkout, login, dan admin.',
    goodPrompt:
      'Kita kerja bertahap. Sekarang hanya langkah 4: filter kategori.\nData sudah ada di data/produk.json.\nTambahkan tombol Semua, Buket, Vas, Hadiah di atas daftar; klik tombol memfilter kartu.\nJangan mengubah data atau menambah halaman baru.\nSelesai jika: memilih Buket hanya menampilkan produk kategori buket.',
    takeaways: [
      'Satu putaran satu perubahan yang bisa diuji di layar.',
      'Urutkan dari kerangka, data, tampilan, lalu interaksi.',
      'Uji tiap langkah agar sumber kerusakan mudah dilacak.',
      'Simpan rencana sebagai daftar centang dan sebut nomornya.',
    ],
    quiz: [
      {
        question: 'Kenapa memecah pekerjaan menjadi langkah kecil lebih aman?',
        options: [
          'Agar agent bekerja lebih lama',
          'Agar tiap perubahan mudah diuji dan kerusakan mudah dilacak',
          'Agar tidak perlu menulis prompt',
        ],
        answer: 1,
        why: 'Langkah kecil bisa diverifikasi satu per satu, sehingga kesalahan tidak menumpuk.',
      },
    ],
  },
  {
    id: 'm07-ui-mobile',
    track: 'Bangun & Kirim',
    title: 'Desain UI/UX Modern & Responsif Mobile',
    minutes: 10,
    subtitle: 'Mengarahkan AI membuat tampilan yang nyaman di layar HP maupun desktop.',
    concept: [
      'Mobile-first berarti mulai dari layar terkecil: satu kolom, tombol besar, teks ringkas. Setelah nyaman di HP, tampilan melebar untuk desktop tanpa mengubah struktur dasar.',
      'Tiga hal yang paling menentukan kenyamanan: ukuran sentuh minimal 44px, jarak antar elemen yang konsisten, dan hierarki teks (judul jelas, isi lebih redup). Warna aksen dipakai hemat, bukan di semua tempat.',
      'Gunakan satuan yang stabil: dvh untuk tinggi layar, rem untuk teks, flex atau grid untuk tata letak. Hindari lebar tetap dalam piksel yang membuat tampilan terpotong di HP kecil.',
      'Saat meminta desain, sebut perangkat target, suasana yang diinginkan, dan larangan. "Modern" tanpa detail membuat agent memilih gaya acak yang berbeda setiap putaran.',
    ],
    diagram: {
      label: 'kartu responsif dengan satuan stabil',
      language: 'css',
      code: `.daftar-produk {
  display: grid;
  gap: 12px;
  grid-template-columns: 1fr;          /* HP: satu kolom */
}

.tombol-utama {
  min-height: 44px;                     /* nyaman disentuh */
  border-radius: 14px;
  padding: 12px 16px;
}

@media (min-width: 720px) {
  .daftar-produk { grid-template-columns: repeat(3, 1fr); }
}`,
    },
    badPrompt: 'Buat tampilan yang modern dan kekinian.',
    goodPrompt:
      'Rancang halaman katalog untuk HP Android dulu, lalu desktop.\nGaya: bersih, latar gelap netral, satu warna aksen, tanpa gradien ramai.\nAturan: kartu satu kolom di HP dan tiga kolom mulai 720px, tombol minimal 44px, jarak antar kartu 12px.\nJangan pakai gambar dari internet atau font eksternal.\nSelesai jika: tidak ada teks terpotong di lebar 360px dan tombol mudah ditekan.',
    takeaways: [
      'Mulai dari layar HP, lebarkan untuk desktop.',
      'Tombol minimal 44px dan jarak konsisten terasa lebih profesional.',
      'Pakai dvh, rem, grid, dan flex; hindari lebar piksel tetap.',
      'Sebut perangkat, gaya, dan larangan agar desain tidak acak.',
    ],
    quiz: [
      {
        question: 'Ukuran sentuh minimum yang nyaman untuk tombol di HP?',
        options: ['24px', '44px', '80px'],
        answer: 1,
        why: 'Sekitar 44px adalah standar agar jari tidak salah tekan.',
      },
      {
        question: 'Kenapa mobile-first lebih aman daripada desktop-first?',
        options: [
          'Karena HP lebih mahal',
          'Karena layar kecil memaksa isi yang penting tampil lebih dulu',
          'Karena desktop tidak butuh CSS',
        ],
        answer: 1,
        why: 'Merancang untuk layar kecil memaksa memilih prioritas konten, lalu desktop tinggal melebar.',
      },
    ],
  },
  {
    id: 'm08-iterasi-git',
    track: 'Bangun & Kirim',
    title: 'Iterasi, Revisi Klien, & Version Control Dasar',
    minutes: 9,
    subtitle: 'Menerima revisi tanpa merusak versi yang sudah disetujui klien.',
    concept: [
      'Revisi klien adalah hal normal, yang berbahaya adalah revisi yang menimpa pekerjaan yang sudah disetujui. Version control menyimpan riwayat sehingga kamu bisa kembali ke versi sebelumnya.',
      'Alur paling sederhana: sebelum perubahan besar, simpan kondisi sekarang (commit), lalu minta agent mengubah. Kalau hasilnya tidak sesuai, kembalikan ke commit terakhir.',
      'Saat menerima revisi, ubah permintaan menjadi kalimat yang bisa diuji: "ganti warna tombol jadi gelap, jangan ubah tata letak". Hindari "buat lebih menarik" tanpa contoh.',
      'Simpan juga catatan revisi: tanggal, permintaan, hasil. Ini melindungi kamu saat klien lupa pernah meminta perubahan.',
    ],
    diagram: {
      label: 'alur revisi yang aman',
      language: 'bash',
      code: `# 1. simpan versi yang sudah disetujui
git add -A && git commit -m "katalog v1 disetujui klien"

# 2. minta perubahan ke agent (satu revisi per putaran)
#    "ganti warna tombol jadi gelap, jangan ubah tata letak"

# 3. kalau hasil tidak sesuai, kembali ke versi tadi
git restore .

# 4. kalau sesuai, simpan sebagai versi baru
git add -A && git commit -m "revisi warna tombol"`,
    },
    badPrompt: 'Ubah semuanya jadi lebih bagus dan modern seperti yang klien mau.',
    goodPrompt:
      'Revisi 2 dari klien: warna tombol utama jadi gelap, teks tombol tetap putih.\nJangan ubah tata letak, ukuran kartu, atau teks lain.\nSentuh hanya styles/tombol.css.\nSelesai jika: tombol berubah warna dan tidak ada elemen lain yang bergeser.',
    takeaways: [
      'Commit dulu sebelum perubahan besar, supaya bisa kembali.',
      'Satu revisi satu perubahan yang bisa diuji.',
      'Ubah permintaan kabur menjadi instruksi spesifik.',
      'Catat tanggal, permintaan, dan hasil revisi.',
    ],
    quiz: [
      {
        question: 'Kapan sebaiknya menyimpan versi (commit)?',
        options: [
          'Setelah proyek selesai saja',
          'Sebelum perubahan besar dan setelah hasil disetujui',
          'Tidak perlu, agent selalu benar',
        ],
        answer: 1,
        why: 'Titik simpan sebelum perubahan membuat kamu bisa kembali tanpa kehilangan versi yang disetujui.',
      },
      {
        question: 'Revisi klien "buat lebih menarik" sebaiknya diubah menjadi?',
        options: [
          'Minta agent memilih sendiri',
          'Instruksi spesifik: elemen apa, jadi apa, dan apa yang tidak boleh berubah',
          'Ulangi desain dari nol',
        ],
        answer: 1,
        why: 'Instruksi spesifik membuat hasil bisa dinilai dan tidak merusak bagian lain.',
      },
    ],
  },
  {
    id: 'm09-vibe-debugging',
    track: 'Skala & Agensi',
    title: 'Vibe Debugging',
    minutes: 9,
    subtitle: 'Membaca pesan error, menyalinnya utuh, dan memandu agent memperbaiki diri.',
    concept: [
      'Error bukan kegagalan, melainkan petunjuk. Pesan error biasanya menyebut file, baris, dan jenis masalah. Tugasmu adalah meneruskan petunjuk itu apa adanya.',
      'Jangan menulis "ada error tolong diperbaiki". Salin pesan lengkap dari konsol, sebutkan langkah yang kamu lakukan sebelum error muncul, dan sebutkan hasil yang kamu harapkan.',
      'Agent yang baik akan mencari penyebab, bukan menambal gejala. Minta ia menjelaskan penyebab dalam satu kalimat sebelum mengubah kode, agar kamu bisa menilai apakah perbaikannya masuk akal.',
      'Kalau perbaikan pertama gagal, jangan mengulang perintah yang sama. Tambahkan informasi baru: isi file yang dicurigai, hasil klik, atau perbedaan antara yang diharapkan dan yang terjadi.',
    ],
    diagram: {
      label: 'laporan bug yang bisa ditindak',
      language: 'javascript',
      code: `// pesan error di konsol
Uncaught TypeError: Cannot read properties of null (reading 'addEventListener')
    at app.js:42

// laporan yang berguna untuk agent
LANGKAH : buka halaman, klik tombol Filter
HARAPAN: daftar produk tersaring
FAKTA  : konsol menampilkan error di atas, tombol tidak bereaksi
DUGAAN : elemen filter belum ada saat app.js dijalankan`,
    },
    badPrompt: 'Ada error, tolong dibenerin.',
    goodPrompt:
      'Ada error saat klik tombol Filter.\nLangkah: buka index.html, klik Filter.\nHarapan: daftar tersaring. Fakta: tidak terjadi apa-apa.\nKonsol: "Uncaught TypeError: Cannot read properties of null (reading \'addEventListener\') at app.js:42".\nPeriksa apakah script berjalan sebelum elemen filter dibuat.\nJelaskan penyebab dalam satu kalimat sebelum mengubah kode, lalu perbaiki dan sebutkan file yang berubah.',
    takeaways: [
      'Salin pesan error utuh: file, baris, dan jenisnya.',
      'Sebutkan langkah, harapan, dan fakta — bukan hanya "error".',
      'Minta penjelasan penyebab sebelum perbaikan.',
      'Kalau gagal, tambah informasi baru; jangan ulang perintah sama.',
    ],
    quiz: [
      {
        question: 'Informasi apa yang paling membantu agent memperbaiki bug?',
        options: [
          'Kalimat "tolong diperbaiki"',
          'Pesan error lengkap, langkah reproduksi, dan hasil yang diharapkan',
          'Menyebut agent lain lebih pintar',
        ],
        answer: 1,
        why: 'Tanpa pesan error dan langkah reproduksi, agent hanya menebak.',
      },
      {
        question: 'Apa yang sebaiknya diminta sebelum agent mengubah kode?',
        options: [
          'Menulis ulang seluruh proyek',
          'Menjelaskan penyebab error dalam satu kalimat',
          'Mengganti model',
        ],
        answer: 1,
        why: 'Penjelasan penyebab membuat kamu bisa menilai apakah perbaikan masuk akal atau hanya menambal gejala.',
      },
    ],
  },
  {
    id: 'm10-api-data',
    track: 'Skala & Agensi',
    title: 'Menghubungkan API & Penyimpanan Data Sederhana',
    minutes: 10,
    subtitle: 'Integrasi form WhatsApp, penyimpanan lokal, dan API eksternal tanpa backend rumit.',
    concept: [
      'Banyak kebutuhan klien tidak butuh backend: form yang mengirim pesan ke WhatsApp, daftar pesanan yang tersimpan di perangkat, atau katalog yang membaca file JSON.',
      'Penyimpanan lokal (localStorage) cocok untuk data kecil milik satu pengguna: keranjang, draf, progres belajar. Data hilang jika pengguna membersihkan browser, jadi jangan dipakai untuk data penting.',
      'API eksternal dipakai saat data harus datang dari luar: kurs, cuaca, katalog pusat. Panggil dengan fetch, periksa status, dan selalu siapkan tampilan saat gagal — jaringan HP tidak selalu stabil.',
      'Integrasi WhatsApp paling sederhana memakai tautan wa.me berisi teks pesanan. Tidak perlu server, tidak perlu kunci API, dan langsung bekerja di HP.',
    ],
    diagram: {
      label: 'simpan lokal + kirim ke WhatsApp',
      language: 'javascript',
      code: `const pesanan = [];

function simpan(item) {
  pesanan.push(item);
  localStorage.setItem('pesanan', JSON.stringify(pesanan));
}

function kirimWA(item) {
  const teks = \`Halo, saya pesan \${item.nama} jumlah \${item.jumlah}\`;
  window.open('https://wa.me/628123456789?text=' + encodeURIComponent(teks), '_blank');
}`,
    },
    badPrompt: 'Buat sistem pesanan online lengkap dengan database dan pembayaran.',
    goodPrompt:
      'Buat form pesanan sederhana untuk toko rumahan.\nIsi: nama pembeli, nama produk, jumlah.\nSimpan setiap pesanan ke localStorage dan tampilkan daftar di bawah form.\nTambahkan tombol Kirim ke WhatsApp yang membuka wa.me dengan teks pesanan.\nTangani kondisi localStorage kosong dan tampilkan pesan jika gagal.\nSelesai jika: pesanan tetap ada setelah halaman dimuat ulang dan tombol WA membawa detail pesanan.',
    takeaways: [
      'Tidak semua kebutuhan butuh backend; mulai dari yang paling sederhana.',
      'localStorage untuk data kecil milik satu pengguna.',
      'Selalu tangani kondisi gagal saat memanggil API.',
      'wa.me cukup untuk integrasi WhatsApp tanpa server.',
    ],
    quiz: [
      {
        question: 'Kapan localStorage tidak cocok dipakai?',
        options: [
          'Menyimpan draf form',
          'Menyimpan data penting banyak pengguna',
          'Menyimpan keranjang belanja sementara',
        ],
        answer: 1,
        why: 'localStorage hanya ada di satu perangkat dan bisa dihapus pengguna, jadi tidak cocok untuk data penting banyak pengguna.',
      },
      {
        question: 'Apa yang wajib ada saat memanggil API eksternal?',
        options: [
          'Animasi loading saja',
          'Penanganan saat gagal atau lambat',
          'Warna tombol yang terang',
        ],
        answer: 1,
        why: 'Jaringan tidak selalu stabil; tanpa penanganan gagal, aplikasi terlihat rusak.',
      },
    ],
  },
  {
    id: 'm11-keamanan',
    track: 'Skala & Agensi',
    title: 'Keamanan Dasar Aplikasi',
    minutes: 8,
    subtitle: 'Aturan wajib agar API key dan data pengguna tidak bocor ke publik.',
    concept: [
      'Kunci rahasia yang tertulis di kode frontend sama saja dengan diumumkan. Siapa pun bisa membuka file JavaScript di browser dan menyalinnya.',
      'Karena itu, kunci hanya boleh hidup di sisi server: file .env yang tidak ikut terunggah, atau server kecil yang meneruskan permintaan. Frontend memanggil server milikmu, bukan langsung ke provider dengan kunci rahasia.',
      'Sebelum mengunggah proyek, periksa tiga hal: file .env tidak ikut, tidak ada kunci tertulis di kode, dan .gitignore memuat .env. Kalau kunci sudah terlanjur tersebar, segera buat kunci baru dan hapus yang lama — menghapus file saja tidak cukup.',
      'Data pengguna juga perlu aturan: jangan tampilkan email lengkap di tempat umum, jangan simpan kata sandi dalam bentuk asli, dan minta izin sebelum mengirim data ke pihak ketiga.',
    ],
    diagram: {
      label: 'kunci aman vs kunci bocor',
      language: 'bash',
      code: `# salah: kunci ikut terkirim ke browser
const API_KEY = "sk-or-v1-abc123"   # siapa pun bisa menyalin

# benar: kunci hanya di server
.env            -> OPENROUTER_KEY=sk-or-v1-abc123
.gitignore      -> .env
server.js       -> membaca process.env.OPENROUTER_KEY
frontend        -> fetch('/api/chat')  tanpa kunci apa pun`,
    },
    badPrompt: 'Taruh API key langsung di file JavaScript supaya cepat jalan.',
    goodPrompt:
      'Periksa proyek ini untuk kebocoran kunci.\nCari pola sk-, AIza, nvapi-, dan password di semua file frontend.\nPindahkan kunci ke .env, pastikan .env ada di .gitignore, dan ganti pemanggilan langsung dengan endpoint /api/chat di server.\nJangan mengubah tampilan.\nSelesai jika: tidak ada kunci di file yang dikirim ke browser dan aplikasi tetap berfungsi.',
    takeaways: [
      'Kunci di frontend = kunci publik.',
      'Simpan rahasia di .env server dan masukkan .env ke .gitignore.',
      'Kunci yang bocor harus diganti, bukan hanya dihapus filenya.',
      'Batasi data pribadi yang ditampilkan dan disimpan.',
    ],
    quiz: [
      {
        question: 'Di mana API key boleh disimpan?',
        options: [
          'Di file JavaScript frontend',
          'Di .env server yang tidak ikut diunggah',
          'Di komentar HTML',
        ],
        answer: 1,
        why: 'Hanya sisi server yang tidak dikirim ke browser boleh menyimpan kunci rahasia.',
      },
      {
        question: 'Kunci sudah terlanjur terunggah ke repositori publik. Apa langkah pertama?',
        options: [
          'Hapus filenya saja',
          'Ganti kunci dengan yang baru lalu hapus yang lama',
          'Ganti nama variabelnya',
        ],
        answer: 1,
        why: 'Riwayat repositori masih menyimpan kunci lama, jadi kunci itu harus dianggap bocor dan diganti.',
      },
    ],
  },
  {
    id: 'm12-sop-agensi',
    track: 'Skala & Agensi',
    title: 'SOP Agensi: Live Preview, Export ZIP, Deploy, & Serah Terima',
    minutes: 11,
    subtitle: 'Alur standar dari deal order sampai hasil jadi diterima klien.',
    concept: [
      'Pekerjaan agensi yang rapi punya urutan tetap: terima brief, sepakati lingkup, bangun bertahap, tunjukkan preview, revisi terbatas, lalu serah terima. Urutan ini melindungi kamu dari pekerjaan tanpa batas.',
      'Live Preview dipakai untuk persetujuan cepat: kirim tautan, minta klien menyetujui tampilan sebelum fitur berikutnya dikerjakan. Persetujuan tertulis menghentikan revisi tanpa arah.',
      'Export ZIP adalah titik serah terima teknis: semua file proyek dalam satu paket, plus README singkat berisi cara menjalankan dan daftar fitur.',
      'Deploy hanya setelah persetujuan. Setelah live, kunci rahasia harus berada di pengaturan server, bukan di dalam ZIP yang dikirim ke klien.',
    ],
    diagram: {
      label: 'SOP tujuh langkah',
      language: 'bash',
      code: `1. brief        -> masalah, target pengguna, 3 fitur wajib
2. lingkup      -> tulis batas revisi (contoh: 2 putaran)
3. bangun       -> satu fitur per putaran, uji di preview
4. preview      -> kirim tautan, minta persetujuan tertulis
5. revisi       -> hanya poin yang disepakati
6. export       -> ZIP proyek + README + daftar fitur
7. deploy       -> kunci di server, uji di HP, serah terima`,
    },
    badPrompt: 'Bangun aplikasi klien sampai klien puas, revisi sepuasnya.',
    goodPrompt:
      'Siapkan serah terima untuk proyek katalog toko bunga.\nBuat README berisi cara menjalankan, daftar fitur, dan batas revisi 2 putaran.\nPastikan tidak ada kunci API di file proyek dan semua aset lokal.\nBuat daftar periksa uji di HP: buka halaman, filter kategori, tombol WhatsApp, muat ulang.\nSelesai jika: ZIP berisi proyek + README dan daftar periksa terisi.',
    takeaways: [
      'Urutan tetap: brief, lingkup, bangun, preview, revisi, export, deploy.',
      'Persetujuan tertulis menghentikan revisi tanpa arah.',
      'ZIP serah terima selalu berisi README dan daftar fitur.',
      'Kunci rahasia hidup di server, bukan di paket yang dikirim.',
    ],
    quiz: [
      {
        question: 'Kapan waktu yang tepat melakukan deploy?',
        options: [
          'Sebelum klien melihat preview',
          'Setelah klien menyetujui hasil preview',
          'Setelah semua revisi tanpa batas selesai',
        ],
        answer: 1,
        why: 'Deploy setelah persetujuan mencegah pekerjaan ulang di lingkungan live.',
      },
      {
        question: 'Apa isi minimum paket serah terima?',
        options: [
          'Hanya file HTML',
          'Semua file proyek, README cara menjalankan, dan daftar fitur',
          'Screenshot saja',
        ],
        answer: 1,
        why: 'Klien atau pengembang berikutnya butuh proyek lengkap plus petunjuk menjalankannya.',
      },
    ],
  },
];

export const TRACKS: { id: Track; label: string; hint: string }[] = [
  { id: 'Dasar Vibe Coding', label: 'Dasar', hint: 'Cara berpikir dan menulis instruksi' },
  { id: 'Bangun & Kirim', label: 'Bangun & Kirim', hint: 'Prompt, struktur, desain, revisi' },
  { id: 'Skala & Agensi', label: 'Skala & Agensi', hint: 'Debug, data, keamanan, serah terima' },
];

export const moduleById = (id: string) => MODULES.find((module) => module.id === id) ?? null;
