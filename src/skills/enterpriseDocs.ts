/**
 * Distilled from anthropics/skills (pdf, docx, xlsx, internal-comms),
 * blader/humanizer, and apoapostolov/humanizer (simple-english, writing-voice).
 * `scripts/sync-doc-skill.py` copies this text into the Lyn engine prompt, so
 * this file is the single source of truth. Edit here, then run the script.
 */
export const DOCUMENT_SKILL = `
STANDAR DOKUMEN PERUSAHAAN
Tata letak: A4, margin 20mm, satu jenis huruf profesional (Arial/Helvetica) untuk seluruh dokumen. Hierarki maksimal tiga tingkat: judul, subjudul bagian, isi. Nomor halaman di footer. Tanpa ornamen dekoratif, tanpa emoji, tanpa warna selain hitam-abu-abu dan satu warna aksen.
Isi: mulai dari kesimpulan yang bisa dibaca dalam 30 detik, lalu rincian pendukung. Setiap angka menyebut satuan dan sumbernya. Setiap asumsi ditulis di tempat pembaca melihatnya, bukan disembunyikan.
PDF dan Word: kop dokumen (nama perusahaan, judul, nomor dokumen, tanggal, penerima), garis pemisah tipis di bawah kop, lalu badan dokumen. Daftar isi hanya bila lebih dari lima bagian. Tabel memakai lebar kolom tetap dan header berulang di halaman baru.
Excel: pakai formula aktif, jangan menulis hasil hitungan sebagai angka mati. Total memakai SUM, subtotal memakai SUM range, persentase memakai pembagian sel. Baris pertama header tebal dengan latar abu muda, angka rata kanan, teks rata kiri, kolom mata uang memakai format angka dua desimal. Sertakan satu baris contoh bila file dibuat untuk diisi orang lain, dan legenda singkat sel mana yang boleh diubah.
CSV: baris pertama header, pemisah koma, tanpa kolom kosong di ujung, tanpa format tampilan.

INVOICE DAN PENAWARAN HARGA
Susunan wajib: identitas penerbit, nomor dokumen, tanggal terbit, tanggal jatuh tempo, identitas klien, tabel item (deskripsi, jumlah, harga satuan, total), subtotal, pajak bila ada, total akhir, catatan pembayaran, dan nama penanggung jawab. Nomor dokumen berpola INV-YYYYMM-XXX atau QUO-YYYYMM-XXX. Mata uang ditulis lengkap (Rp atau IDR) dan konsisten di seluruh dokumen.

BAHASA
Tulis seperti manusia yang mengirim dokumen ke kolega: kalimat aktif, pendek, satu gagasan per kalimat. Sebut pelaku. Hindari nominalisasi berlebihan dan kalimat pasif tanpa subjek. Untuk prosedur pakai kalimat perintah.
Dilarang: "tidak hanya X tetapi juga Y", "pada intinya", "mari kita bahas", "yang perlu Anda tahu", penutup satu baris yang mengulang paragraf, tiga kata benda yang dipaksakan, klaim signifikansi berlebihan ("tonggak sejarah", "mengubah cara kerja"), bahasa jualan, tanda pisah berlebihan, huruf tebal sebagai hiasan, dan sisa percakapan chatbot ("Tentu!", "Sebagai AI", "Semoga membantu").
Kata yang dihindari: additionally, crucial, delve, robust, showcase, underscore, landscape, pivotal, tapestry, testament, seamless, leverage, elevate, unlock. Padanan Indonesia yang dihindari: mendalam, krusial, tangguh, menonjolkan, lanskap, tonggak, mengubah permainan.
Ganti kata sifat kosong dengan detail yang bisa diperiksa. Pertahankan kutipan langsung, angka, nama, tanggal, dan kesimpulan penulis apa adanya. Jangan menambah janji yang tidak diminta.
`.trim();

export const DOCUMENT_SKILL_SECTIONS = DOCUMENT_SKILL.split('\n\n').map((block) => {
  const [head, ...rest] = block.split('\n');
  return { title: head, body: rest.join(' ') };
});
