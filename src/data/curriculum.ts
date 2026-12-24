export type Quiz = {
  question: string;
  options: string[];
  answer: number;
  why: string;
};

export type Module = {
  id: string;
  track: 'Dasar Vibe Coding' | 'Bangun & Kirim';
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
    id: 'ide',
    track: 'Dasar Vibe Coding',
    title: 'Apa itu vibe coding',
    minutes: 6,
    subtitle: 'Menulis perangkat lunak dengan menjelaskan niat, bukan mengetik semua sintaks.',
    concept: [
      'Vibe coding adalah cara membangun produk di mana kamu berperan sebagai pengarah: kamu menjelaskan masalah, batasan, dan hasil yang kamu inginkan. Agent yang menulis kode, memilih struktur file, dan menjalankan perubahan.',
      'Karena agent tidak bisa membaca pikiran, kualitas hasil ditentukan oleh kualitas instruksi. Satu masalah jelas dengan tiga fitur wajib hampir selalu menghasilkan produk lebih baik daripada sepuluh ide yang bercampur.',
      'Peranmu tetap besar: kamu memilih apa yang penting, menilai hasil di layar, dan memutuskan kapan sesuatu sudah cukup baik untuk dirilis.',
    ],
    diagram: {
      label: 'alur kerja',
      language: 'text',
      code: `ide  ->  masalah + batasan  ->  prompt
     ->  agent menulis file  ->  preview
     ->  kamu menilai  ->  revisi kecil  ->  rilis`,
    },
    badPrompt: 'Buatkan aplikasi keren buat jualan.',
    goodPrompt:
      'Buat katalog produk untuk toko bunga rumahan.\nTarget: pembeli di HP, koneksi lambat.\nFitur wajib: daftar 6 produk, filter kategori, tombol pesan WhatsApp.\nBatasan: satu halaman, tanpa login, data dari file JSON lokal.\nSelesai jika: halaman terbuka di bawah 2 detik dan tombol WA membawa nama produk.',
    takeaways: [
      'Satu masalah, satu target pengguna, satu batasan.',
      'Sebutkan kondisi selesai agar hasil bisa dinilai.',
      'Fitur wajib maksimal tiga untuk putaran pertama.',
    ],
    quiz: [
      {
        question: 'Apa bagian paling penting dari sebuah permintaan ke agent?',
        options: [
          'Jumlah kata yang banyak agar terlihat serius',
          'Masalah, batasan, dan kondisi selesai yang jelas',
          'Nama library terbaru yang sedang populer',
        ],
        answer: 1,
        why: 'Agent butuh arah dan ukuran keberhasilan. Panjang teks tanpa batasan justru menambah tebakan.',
      },
    ],
  },
  {
    id: 'agent',
    track: 'Dasar Vibe Coding',
    title: 'Mengenal AI Agent & cara menguasainya',
    minutes: 11,
    subtitle: 'Bedanya chatbot dan agent, cara agent bekerja, serta kapan memakai Kilo, OpenCode, atau OpenHands.',
    concept: [
      'Chatbot biasa hanya menjawab teks. Kamu bertanya, ia membalas, lalu selesai: tidak ada yang berubah di perangkatmu. AI agent adalah pekerja digital otonom: ia punya "tangan" berupa tools untuk membuat folder, menulis banyak file sekaligus, membaca struktur proyek, dan memperbaiki error yang ia temukan sendiri.',
      'Karena punya tangan, agent bekerja dalam putaran: baca perintah, rencanakan struktur, eksekusi file, lalu cek hasil dan perbaiki error. Satu instruksi bisa berubah menjadi sepuluh file nyata di folder proyekmu tanpa kamu menyalin tempel satu per satu.',
      'Tiga agent di ExFlow punya karakter berbeda. Kilo Code paling pas untuk memulai: membuat desain UI dan prototype cepat dalam satu-dua file. OpenCode kuat merapikan: memecah komponen, menyusun folder, dan mengedit banyak file secara terstruktur. OpenHands adalah eksekutor penuh: membangun fitur kompleks dan memperbaiki error berantai sampai aplikasi jalan lagi.',
      'Kunci mengendalikan agent adalah instruksi bertahap. Beri satu tujuan per putaran, sebutkan file atau folder yang boleh disentuh, dan minta agent berhenti setelah selesai. Agent yang diberi lima tugas sekaligus cenderung menulis ulang file yang sudah benar.',
    ],
    diagram: {
      label: 'cara agent bekerja',
      language: 'text',
      code: `perintahmu
   ->  baca konteks proyek (struktur folder, file terkait)
   ->  rencanakan perubahan (file apa, isi apa)
   ->  eksekusi: tulis / ubah file lewat tool
   ->  cek hasil: baca ulang file, cari error
   ->  perbaiki bila perlu, lalu laporkan
   ->  kamu menilai di Live Preview`,
    },
    badPrompt: 'Tolong bikinin website keren dong, yang lengkap ya.',
    goodPrompt:
      'Tugas: buat halaman katalog di proyek ini.\nSentuh hanya: index.html, styles/app.css, scripts/app.js.\nIsi: grid 6 produk, filter kategori, tombol pesan WhatsApp.\nJangan: menambah framework, menghapus file lain, atau mengubah README.\nSetelah selesai: laporkan file yang berubah dan cara membuka preview.',
    takeaways: [
      'Chatbot menjawab; agent mengeksekusi file nyata lewat tools.',
      'Kilo untuk desain awal, OpenCode untuk merapikan struktur, OpenHands untuk fitur kompleks dan self-healing.',
      'Satu tujuan per putaran, sebutkan file yang boleh disentuh.',
      'Minta agent berhenti dan melapor setelah selesai, lalu nilai hasilnya di Live Preview.',
    ],
    quiz: [
      {
        question: 'Apa yang membuat AI agent berbeda dari chatbot biasa?',
        options: [
          'Agent menjawab dengan kalimat lebih panjang',
          'Agent punya tools untuk membaca dan menulis file proyek secara mandiri',
          'Agent hanya bisa dipakai lewat browser',
        ],
        answer: 1,
        why: 'Perbedaan intinya ada pada tools: agent bisa membuat folder, menulis file, membaca struktur, dan memperbaiki error sendiri.',
      },
      {
        question: 'Kamu ingin memecah satu file besar menjadi beberapa komponen rapi. Agent mana yang paling tepat?',
        options: [
          'Kilo Code, karena paling cepat membuat desain',
          'OpenCode, karena kuat merapikan struktur dan mengedit banyak file',
          'Tidak ada, semua agent sama saja',
        ],
        answer: 1,
        why: 'OpenCode dirancang untuk pekerjaan struktur: memecah komponen dan mengedit banyak file dengan tertib.',
      },
    ],
  },
  {
    id: 'prompt',
    track: 'Dasar Vibe Coding',
    title: 'Anatomi prompt yang bekerja',
    minutes: 9,
    subtitle: 'Lima bagian yang membuat instruksi bisa dieksekusi tanpa tebakan.',
    concept: [
      'Prompt yang baik punya lima bagian: peran produk, target pengguna, fitur wajib, batasan teknis, dan definisi selesai. Tidak semua harus panjang, tetapi kelimanya harus ada.',
      'Batasan teknis mencegah agent memilih hal yang tidak kamu inginkan, misalnya menambah database padahal kamu hanya butuh data lokal. Definsi selesai membuat kamu bisa menjawab "sudah atau belum" tanpa debat.',
      'Minta satu perubahan per putaran. Revisi kecil lebih mudah dinilai dan lebih mudah dibatalkan jika salah arah.',
    ],
    diagram: {
      label: 'struktur prompt',
      language: 'json',
      code: `{
  "produk": "katalog toko bunga",
  "pengguna": "pembeli di HP",
  "fitur_wajib": ["daftar produk", "filter kategori", "tombol WA"],
  "batasan": ["satu halaman", "tanpa login", "data JSON lokal"],
  "selesai_jika": ["preview < 2s", "WA membawa nama produk"]
}`,
    },
    badPrompt: 'Tolong percantik tampilannya dan tambahkan semua fitur yang kurang.',
    goodPrompt:
      'Perbaiki hanya bagian header: naikkan kontras teks judul, samakan jarak kiri-kanan 16px, dan pertahankan warna yang ada.\nJangan ubah bagian lain.\nSelesai jika: judul terbaca jelas di latar putih dan tidak ada elemen yang bergeser lebih dari 2px.',
    takeaways: [
      'Sebutkan apa yang tidak boleh diubah.',
      'Satu putaran, satu tujuan perubahan.',
      'Ukuran selesai harus bisa diperiksa di layar.',
    ],
    quiz: [
      {
        question: 'Kenapa batasan teknis perlu ditulis eksplisit?',
        options: [
          'Supaya prompt terlihat profesional',
          'Supaya agent tidak menambah arsitektur yang tidak kamu butuhkan',
          'Supaya agent berjalan lebih cepat',
        ],
        answer: 1,
        why: 'Tanpa batasan, agent cenderung memilih solusi paling umum, yang sering lebih besar dari kebutuhanmu.',
      },
      {
        question: 'Revisi sebaiknya berisi berapa tujuan?',
        options: ['Satu', 'Lima sekaligus', 'Sebanyak mungkin'],
        answer: 0,
        why: 'Satu tujuan per putaran membuat hasil mudah dinilai dan mudah dikembalikan jika salah.',
      },
    ],
  },
  {
    id: 'struktur',
    track: 'Dasar Vibe Coding',
    title: 'Frontend, backend, database',
    minutes: 10,
    subtitle: 'Tiga lapisan yang membentuk setiap aplikasi web.',
    concept: [
      'Frontend adalah yang terlihat: HTML untuk struktur, CSS untuk tampilan, JavaScript untuk interaksi. Di proyek modern, frontend biasanya dibangun dengan React dan Tailwind.',
      'Backend adalah yang bekerja di balik layar: menyimpan data, memeriksa izin, dan menjalankan aturan bisnis. Backend diakses lewat API, umumnya dalam bentuk JSON.',
      'Database menyimpan data secara permanen. Untuk produk awal, file JSON sudah cukup. Saat butuh banyak pengguna, barulah pindah ke basis data seperti SQLite atau Postgres.',
    ],
    diagram: {
      label: 'tiga lapisan',
      language: 'text',
      code: `[ WebView / browser ]
        |  fetch JSON
        v
[ API backend ] -- baca/tulis --> [ database ]

frontend  : tampilan + interaksi
backend   : aturan + izin + data
database  : penyimpanan permanen`,
    },
    badPrompt: 'Buat aplikasi kasir lengkap dengan database dan login.',
    goodPrompt:
      'Buat aplikasi kasir satu halaman.\nFrontend: daftar barang, input jumlah, total otomatis.\nData: array di memori, disimpan ke localStorage agar tidak hilang saat refresh.\nBelum perlu backend dan login.\nSelesai jika: total berubah saat jumlah diubah dan data bertahan setelah halaman dimuat ulang.',
    takeaways: [
      'Frontend menjawab "terlihat bagaimana".',
      'Backend menjawab "boleh atau tidak, dan disimpan di mana".',
      'Mulai dari lapisan paling sedikit yang menyelesaikan masalah.',
    ],
    quiz: [
      {
        question: 'Di mana aturan "stok tidak boleh minus" sebaiknya diperiksa?',
        options: ['Hanya di tampilan', 'Di backend sebelum data disimpan', 'Tidak perlu diperiksa'],
        answer: 1,
        why: 'Pemeriksaan di tampilan bisa dilewati. Backend adalah tempat terakhir yang bisa menolak data salah.',
      },
    ],
  },
  {
    id: 'logika',
    track: 'Dasar Vibe Coding',
    title: 'State lokal dan data JSON',
    minutes: 8,
    subtitle: 'Cara menyimpan data tanpa membangun server lebih dulu.',
    concept: [
      'State adalah data yang berubah selama aplikasi dipakai: daftar belanja, filter aktif, status selesai. Di React, state disimpan dengan useState dan diturunkan menjadi tampilan.',
      'Data awal sebaiknya berupa file JSON yang nyata, bukan angka yang ditulis langsung di komponen. Dengan begitu kamu bisa mengganti isi data tanpa menyentuh logika.',
      'localStorage menyimpan state antar-refresh. Cocok untuk data pribadi di satu perangkat; bukan pengganti database untuk banyak pengguna.',
    ],
    diagram: {
      label: 'products.json',
      language: 'json',
      code: `[
  { "id": "p1", "nama": "Mawar Merah", "harga": 45000, "kategori": "bunga" },
  { "id": "p2", "nama": "Buket Putih", "harga": 120000, "kategori": "buket" }
]`,
    },
    badPrompt: 'Tambahkan database supaya datanya aman.',
    goodPrompt:
      'Ganti daftar produk yang ditulis di komponen menjadi file src/data/products.json.\nBaca file itu saat komponen dimuat.\nTambahkan pencarian nama dan filter kategori di atas daftar.\nJangan ubah gaya tampilan.\nSelesai jika: mengosongkan pencarian menampilkan seluruh produk lagi.',
    takeaways: [
      'Pisahkan data dari tampilan.',
      'State diturunkan, jangan diduplikasi.',
      'localStorage cukup sampai ada lebih dari satu pengguna.',
    ],
    quiz: [
      {
        question: 'Apa keuntungan menyimpan data di file JSON terpisah?',
        options: [
          'Aplikasi otomatis lebih cepat',
          'Data bisa diganti tanpa mengubah logika komponen',
          'Tidak perlu menulis CSS',
        ],
        answer: 1,
        why: 'Pemisahan data dan tampilan membuat perubahan isi tidak berisiko merusak logika.',
      },
    ],
  },
  {
    id: 'iterasi',
    track: 'Bangun & Kirim',
    title: 'Iterasi desain terkontrol',
    minutes: 6,
    subtitle: 'Dua variasi, satu keputusan, lalu kunci.',
    concept: [
      'Desain berkembang lewat perbandingan. Minta maksimal dua variasi untuk satu bagian, pilih satu, lalu kunci sebelum lanjut ke fitur berikutnya.',
      'Kritik yang berguna bersifat terukur: jarak, ukuran, kontras, urutan. "Kurang enak dilihat" tidak bisa dieksekusi; "jarak antar kartu 12px, judul 18px" bisa.',
      'Catat versi yang kamu setujui. Tanpa catatan, revisi berikutnya mudah mengembalikan masalah yang sudah diperbaiki.',
    ],
    diagram: {
      label: 'putaran revisi',
      language: 'text',
      code: `1. minta 2 variasi header
2. pilih variasi B
3. catat alasan: kontras lebih tinggi
4. revisi hanya jarak + ukuran
5. kunci, lanjut fitur berikutnya`,
    },
    badPrompt: 'Buat desainnya lebih bagus dan modern.',
    goodPrompt:
      'Buat dua variasi kartu produk: A memakai gambar besar di atas, B memakai gambar kecil di kiri.\nPertahankan warna, font, dan isi teks.\nSetelah itu rekomendasikan satu untuk layar 390x844 dan jelaskan alasannya dalam dua kalimat.',
    takeaways: [
      'Bandingkan, jangan menebak.',
      'Ubah satu variabel visual per putaran.',
      'Simpan alasan keputusan, bukan hanya hasilnya.',
    ],
    quiz: [
      {
        question: 'Kritik desain mana yang bisa dieksekusi agent?',
        options: [
          '"Kurang modern"',
          '"Jarak antar kartu 12px dan judul 18px semi-bold"',
          '"Buat lebih enak dilihat"',
        ],
        answer: 1,
        why: 'Angka dan properti visual bisa langsung diterjemahkan menjadi CSS.',
      },
    ],
  },
  {
    id: 'debug',
    track: 'Bangun & Kirim',
    title: 'Debugging dan membaca error',
    minutes: 7,
    subtitle: 'Error adalah petunjuk, bukan kegagalan.',
    concept: [
      'Error selalu punya lokasi dan penyebab. Tempel pesan aslinya, jangan diringkas, karena nama file dan nomor baris adalah petunjuk utama.',
      'Minta penjelasan penyebab sebelum perbaikan. Kalau kamu paham penyebabnya, kamu bisa menilai apakah perbaikannya tepat atau hanya menutupi gejala.',
      'Setelah perbaikan, uji fitur lain yang berhubungan. Perubahan kecil sering memunculkan regresi di tempat yang tidak terduga.',
    ],
    diagram: {
      label: 'pesan error',
      language: 'bash',
      code: `Uncaught TypeError: Cannot read properties of undefined (reading 'map')
    at ProductList (src/components/ProductList.tsx:14:22)

petunjuk: products belum berupa array saat dirender`,
    },
    badPrompt: 'Ada error, tolong diperbaiki.',
    goodPrompt:
      'Error saat membuka halaman produk:\nTypeError: Cannot read properties of undefined (reading "map") di ProductList.tsx baris 14.\nJelaskan penyebabnya dalam dua kalimat, lalu perbaiki tanpa mengubah tampilan.\nSelesai jika: halaman produk terbuka dan daftar kosong tidak membuat aplikasi berhenti.',
    takeaways: [
      'Tempel error apa adanya, termasuk nama file.',
      'Minta sebab, bukan hanya solusi.',
      'Uji ulang fitur tetangga setelah perbaikan.',
    ],
    quiz: [
      {
        question: 'Langkah pertama saat menerima error?',
        options: [
          'Minta agent menulis ulang seluruh aplikasi',
          'Baca pesan error dan cari file serta baris yang disebut',
          'Menghapus fitur yang error',
        ],
        answer: 1,
        why: 'Pesan error menunjuk lokasi kejadian; menulis ulang semuanya menghapus bukti penyebab.',
      },
    ],
  },
  {
    id: 'rilis',
    track: 'Bangun & Kirim',
    title: 'Struktur folder dan rilis',
    minutes: 9,
    subtitle: 'Proyek selesai saat orang lain bisa membuka dan melanjutkannya.',
    concept: [
      'Struktur folder adalah dokumentasi pertama. Satu layar dipecah menjadi komponen bernama jelas; halaman di pages/, komponen di components/, aset di assets/, data di data/.',
      'Sebelum rilis, pastikan preview bersih: tidak ada teks contoh yang tertinggal, tidak ada tombol yang tidak berfungsi, dan tidak ada kunci API di dalam kode.',
      'Sertakan README singkat: tujuan proyek, cara menjalankan, dan catatan versi terakhir. Ekspor ZIP tanpa node_modules agar ukurannya wajar.',
    ],
    diagram: {
      label: 'struktur folder',
      language: 'text',
      code: `project/
  index.html
  assets/logo.svg
  styles/app.css
  scripts/app.js
  data/products.json
  README.md`,
    },
    badPrompt: 'Rapikan semua file sebelum dikirim.',
    goodPrompt:
      'Siapkan versi rilis untuk proyek ini.\n1. Pindahkan komponen halaman ke folder components/ yang jelas.\n2. Hapus teks contoh yang tidak dipakai.\n3. Tulis README berisi tujuan, cara menjalankan, dan struktur folder.\nJangan mengubah tampilan.\nSelesai jika: preview tetap sama dan README menyebut setiap folder.',
    takeaways: [
      'Nama file adalah dokumentasi.',
      'Rilis berarti bisa dijalankan orang lain.',
      'Tidak ada rahasia di dalam kode klien.',
    ],
    quiz: [
      {
        question: 'Apa yang tidak boleh ada di dalam paket rilis?',
        options: ['README', 'Kunci API dan teks contoh yang tertinggal', 'Folder assets'],
        answer: 1,
        why: 'Kunci di paket klien bisa diambil siapa pun, dan teks contoh membuat produk terlihat belum selesai.',
      },
      {
        question: 'Kenapa node_modules tidak ikut diekspor?',
        options: [
          'Karena tidak diperlukan dan membuat ukuran ZIP membengkak',
          'Karena dilarang oleh lisensi',
          'Karena bisa dihapus otomatis',
        ],
        answer: 0,
        why: 'Dependensi dipasang ulang dari package.json; menyalinnya hanya menambah ukuran.',
      },
    ],
  },
];

export const TRACKS: { id: Module['track']; label: string; hint: string }[] = [
  { id: 'Dasar Vibe Coding', label: 'Dasar', hint: 'Cara berpikir dan menulis instruksi' },
  { id: 'Bangun & Kirim', label: 'Bangun & Kirim', hint: 'Iterasi, debug, rilis' },
];

export const moduleById = (id: string) => MODULES.find((item) => item.id === id);
