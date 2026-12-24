export type PromptTemplate = {
  id: string;
  title: string;
  tagline: string;
  tags: string[];
  language: string;
  prompt: string;
};

export const PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'landing-jasa',
    title: 'Landing page jasa',
    tagline: 'Satu halaman untuk menjual jasa dengan tombol WhatsApp.',
    tags: ['1 halaman', 'tanpa login', 'mobile-first'],
    language: 'text',
    prompt: `Buat landing page untuk jasa [nama jasa] di [kota].
Target: calon pelanggan yang membuka dari HP.
Fitur wajib:
1. Hero: judul jasa, satu kalimat manfaat, tombol "Pesan via WhatsApp".
2. Tiga kartu layanan dengan harga mulai.
3. Galeri 4 foto contoh + testimoni 2 pelanggan.
4. Footer: alamat, jam buka, nomor WA.
Batasan:
- Satu halaman, tanpa login, tanpa backend.
- Data layanan dan testimoni dari src/data/content.json.
- Mobile-first 390x844, tipografi tegas, kontras teks minimal 4.5:1.
- Semua tombol WA memakai link https://wa.me/62xxxxxxxxxx?text=... yang membawa nama layanan.
Selesai jika: setiap tombol WA membuka chat dengan teks layanan yang benar, dan halaman terbuka tanpa scroll horizontal di 390px.`,
  },
  {
    id: 'katalog-wa',
    title: 'Toko online / katalog WA',
    tagline: 'Katalog produk dengan filter, keranjang, dan checkout ke WhatsApp.',
    tags: ['katalog', 'filter', 'keranjang'],
    language: 'text',
    prompt: `Buat katalog produk untuk [nama toko].
Target: pembeli di HP yang memesan lewat WhatsApp.
Fitur wajib:
1. Daftar produk dari src/data/products.json (nama, harga, kategori, gambar, stok).
2. Pencarian nama dan filter kategori.
3. Keranjang: tambah, ubah jumlah, hapus, total otomatis.
4. Checkout: susun pesan "Nama - jumlah - subtotal" lalu buka wa.me.
Batasan:
- Tanpa login dan tanpa backend pada versi pertama.
- Keranjang disimpan di localStorage agar tidak hilang saat refresh.
- Format harga Rupiah tanpa desimal.
Selesai jika: total keranjang sama dengan jumlah subtotal, dan pesan WhatsApp berisi setiap item beserta total.`,
  },
  {
    id: 'kasir-pos',
    title: 'Aplikasi kasir (POS)',
    tagline: 'Kasir satu layar: pilih barang, hitung total, simpan transaksi.',
    tags: ['POS', 'state lokal', 'riwayat'],
    language: 'text',
    prompt: `Buat aplikasi kasir sederhana untuk [nama usaha].
Target: penjaga toko yang memakai HP di meja kasir.
Fitur wajib:
1. Grid produk yang bisa diketuk untuk menambah ke struk.
2. Struk: ubah jumlah, hapus item, subtotal, total.
3. Pembayaran tunai: input uang diterima, hitung kembalian.
4. Simpan transaksi ke localStorage dan tampilkan riwayat hari ini.
Batasan:
- Tanpa login, tanpa backend, satu perangkat.
- Angka uang memakai bilangan bulat Rupiah.
- Tombol utama minimal 44px agar mudah ditekan.
Selesai jika: transaksi tersimpan setelah refresh, dan kembalian dihitung benar untuk uang kurang, pas, dan lebih.`,
  },
  {
    id: 'company-profile',
    title: 'Website company profile',
    tagline: 'Profil perusahaan dengan halaman layanan, tim, dan kontak.',
    tags: ['multi halaman', 'SEO dasar', 'kontak'],
    language: 'text',
    prompt: `Buat website company profile untuk [nama perusahaan].
Target: calon klien B2B yang mencari kredibilitas.
Halaman:
1. Beranda: ringkasan layanan + tiga angka pencapaian.
2. Layanan: empat layanan dengan penjelasan dan hasil yang diharapkan.
3. Tentang: profil singkat, struktur tim, dan mitra.
4. Kontak: form nama/email/pesan yang membuka mailto, plus alamat dan peta statis.
Batasan:
- Navigasi antar halaman tanpa reload (client-side routing sederhana).
- Isi teks dari src/data/company.json, bukan ditulis di komponen.
- Setiap halaman punya <title> dan meta description sendiri.
- Tanpa backend: form kontak memakai mailto.
Selesai jika: semua tautan navigasi berfungsi, judul tab berubah per halaman, dan tidak ada teks contoh yang tertinggal.`,
  },
];
