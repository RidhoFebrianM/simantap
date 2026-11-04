# Keputusan Implementasi

Keputusan yang tidak diatur eksplisit di PRD, atau default sementara untuk pertanyaan terbuka §17.

| # | Tanggal | Keputusan | Alasan |
|---|---|---|---|
| K-01 | 2026-11-04 | Q-01…Q-07 memakai default PRD §17 (idle input manual, DITOLAK final, eksekusi oleh AKUNTANSI+ADMIN, semua peran lihat semua material, 6 lokasi seed, Node+PostgreSQL, ikon+teks) | Belum ada jawaban pemilik produk |
| K-02 | 2026-11-04 | Kolom enum disimpan sebagai `String` di Prisma; nilai sah dijaga skema zod di `packages/shared` | SQLite (dev) tidak mendukung enum native; skema sama untuk PostgreSQL |
| K-03 | 2026-11-04 | `Notification.targetRoles` disimpan sebagai string JSON | SQLite tidak punya tipe array |
| K-04 | 2026-11-04 | `nilaiEstimasi` bertipe `Float` berisi rupiah bulat (validasi `int` di zod) | Presisi integer aman s/d 9×10¹⁵; menghindari serialisasi `BigInt` ke JSON |
| K-05 | 2026-11-04 | Nomor urut kode material memakai tabel `CodeSequence(year, last)` yang dinaikkan atomik dalam transaksi | D-09/BR-06: aman dari bentrok walau ada penghapusan atau input bersamaan |
| K-06 | 2026-11-04 | `shared` diekspor sebagai sumber TS (tanpa build); server di-bundle dengan tsup (`noExternal: @simantap/shared`), web oleh Vite | Satu sumber kebenaran tanpa langkah build tambahan |
| K-07 | 2026-11-04 | Produksi: server Express menyajikan `apps/web/dist` + fallback SPA dari port yang sama | Deploy satu proses; tautan `/materials/:id` bisa dibuka langsung |
| K-08 | 2026-11-04 | Skrip `seed:demo` dibuat di Tahap 4/5, memanggil service transisi status | Menghindari duplikasi logika timeline/log/notifikasi |
| K-09 | 2026-11-04 | `ActivityLog.actionType` menambah `KELOLA_MASTER` (sudah ada di §8) untuk perubahan lokasi/kategori | Konsisten dengan model data PRD |
| K-10 | 2026-11-04 | Sesi: token acak 32 byte di cookie `simantap_sid`; DB menyimpan HMAC-SHA256 (kunci `SESSION_SECRET`). Cookie sesi browser (tanpa maxAge); masa 8 jam diperpanjang server paling sering tiap 15 menit | FR-AUTH-02, §8 Session; menghindari tulis DB tiap request |
| K-11 | 2026-11-04 | Batas login: 5 gagal / 15 menit per **pasangan** identifier+IP (di memori proses) | "Per akun & IP" ditafsirkan gabungan; batas per IP saja akan mengunci satu kantor yang berbagi IP NAT. Perlu Redis bila multi-instance |
| K-12 | 2026-11-04 | `mustChangePassword = true` → server menolak (403) semua endpoint kecuali `/api/auth/*`; UI menampilkan layar ganti password | D-03 dijaga di server, bukan hanya UI |
| K-13 | 2026-11-04 | CSRF: request non-GET wajib `Origin` sama dengan `Host` atau `X-Forwarded-Host`; proxy Vite dev meneruskan `X-Forwarded-Host` | §10.1; header kustom tidak bisa disetel halaman lintas-situs tanpa preflight CORS |
| K-14 | 2026-11-04 | Ganti password mencabut sesi lain milik pengguna tsb. | Praktik keamanan standar |
| K-15 | 2026-11-04 | `GET /dashboard/summary` dibuat bertahap: Tahap 2 berisi angka badge + banner urgent; KPI/grafik ditambah di Tahap 5. `GET /materials` Tahap 2 hanya mendukung `q` + paginasi | Endpoint sama dengan PRD §9, tanpa endpoint tambahan |
| K-16 | 2026-11-04 | `/sync/version` = gabungan max(updatedAt)/jumlah material, notifikasi, dan pengguna | §10.2; perubahan lokasi/kategori tidak memicu sinkron (tak ada updatedAt) — cukup refresh |
| K-17 | 2026-11-04 | Route halaman: `/`, `/inventarisasi`, `/database`, `/validasi`, `/approval`, `/monitoring`, `/laporan`, `/notifikasi`, `/audit-trail`, `/master-data`, `/materials/:id`, `/ganti-password` (konstanta `ROUTES` di `apps/web/src/lib/nav.ts`) | D-04; `/database` dipisah dari `/materials/:id` |
| K-18 | 2026-11-04 | Test API memakai `prisma/test.db` yang dihapus & dibuat ulang (`db push`) tiap run | Data dev tidak tersentuh; `--force-reset` diblok Prisma saat dijalankan agen AI |
| K-19 | 2026-11-04 | Kode material berpola `MTR-YYYY-N` selalu diberi nomor oleh server saat simpan (`CodeSequence`, tahun berjalan WIB); nilai di form hanya saran. Kode di luar pola dipakai apa adanya dan wajib unik (409 bila bentrok) | BR-06/TC-11: dua penyimpanan bersamaan tidak boleh bentrok; konsekuensi: pengguna tidak bisa memilih nomor urut MTR tertentu |
| K-20 | 2026-11-04 | Form inventarisasi memakai state React biasa + `materialCreateSchema.safeParse` (skema shared), bukan react-hook-form | Satu sumber validasi tetap terpenuhi (§15.4) tanpa dependency & adaptor tambahan |
| K-21 | 2026-11-04 | Foto: tombol "Ambil Foto" (`capture=environment`, hanya mobile) + "Pilih File". File disimpan `UPLOAD_DIR/<uuid>.<ext>`, DB menyimpan nama file relatif; disajikan via `GET /api/files/:id` | FR-INV-01/§10.1; folder upload bisa dipindah tanpa migrasi data |
| K-22 | 2026-11-04 | CSP helmet menambah `img-src blob:` | Pratinjau foto sebelum unggah |
| K-23 | 2026-11-04 | Field angka di skema shared: string kosong = "wajib diisi", bukan 0 | `z.coerce.number('')` menghasilkan 0 sehingga Estimasi Nilai kosong lolos (ditemukan saat uji browser) |
| K-24 | 2026-11-04 | `GET /locations` & `/categories` (Tahap 3) hanya mengembalikan item aktif; pengelolaan menyusul Tahap 6 | Kebutuhan pilihan form |
| K-25 | 2026-11-04 | Matriks aksi alur (`WORKFLOW` di shared: peran, status asal, status tujuan) dipakai server untuk otorisasi dan UI untuk tombol/penanda tertunda | Satu sumber kebenaran §3.3; D-08 |
| K-26 | 2026-11-04 | Transisi memakai `updateMany WHERE status = asal`; bila 0 baris → 409 | Dua pengguna memutus usulan yang sama bersamaan: hanya satu yang berhasil, log/notifikasi tidak ganda |
| K-27 | 2026-11-04 | Modal detail (M-01) memakai pola *background location*: dibuka di atas halaman asal; dibuka langsung dari URL → di atas Database Material; tutup = kembali | §10.3 & TC-15: `/materials/:id` dapat dibagikan dan tombol Back berfungsi |
| K-28 | 2026-11-04 | Antrean Validasi/Approval menampilkan maks. 100 item terlama (FIFO) beserta jumlah total | Volume antrean wajar; paginasi penuh bila nanti diperlukan |
| K-29 | 2026-11-04 | Cetak modal detail mencetak tab yang sedang terbuka | `window.print()` + CSS print; laporan resmi lengkap ada di modul Laporan (Tahap 6) |
| K-30 | 2026-11-04 | `seed:demo` (12 material, semua status) dibuat lewat service alur yang sama dan hanya berjalan pada database tanpa material; foto = PNG warna polos | Data uji konsisten dengan alur nyata (timeline, log, notifikasi); FR-INV-04 |
| K-31 | 2026-11-04 | Test file dijalankan berurutan (`fileParallelism: false`) | Semua file test berbagi satu DB test; hitungan badge/antrean tidak boleh saling ganggu |
| K-32 | 2026-11-04 | FR-DTL-07 (edit material, Should) belum dibuat | Must didahulukan (§1 label prioritas) |
| K-33 | 2026-11-04 | Satu definisi filter material (`materialQuery`) untuk daftar, monitoring, ekspor, dan laporan; parameter divalidasi zod (400 bila tak valid); `status` boleh berisi beberapa nilai dipisah koma | FR-DB-05/FR-MON-02/FR-RPT-02 konsisten |
| K-34 | 2026-11-04 | Ringkasan KPI & data grafik dihitung oleh `summarize()` di shared dari kolom minimum semua material aktif | §18: dashboard, monitoring, laporan memakai angka yang sama |
| K-35 | 2026-11-04 | KPI "Idle > 3 Bulan" = BR-01 (belum selesai/ditolak); grafik "Umur Idle" = BR-02 atas seluruh material | Keduanya definisi PRD; subjudul grafik menjelaskan perbedaannya |
| K-36 | 2026-11-04 | Ekspor Excel/PDF dibuat di browser (exceljs, jspdf + autotable, dimuat lazy) dari `GET /materials?all=1` (maks. 10.000 baris); Print = PDF yang sama dengan dialog cetak | Semua baris sesuai filter, bukan hanya halaman tampil; bundle utama tetap kecil |
| K-37 | 2026-11-04 | jspdf dipaksa ≥ 4.2.1 (`overrides`) | Versi ≤ 4.2.0 punya celah kritis; jspdf-autotable masih membawa 3.x |
| K-38 | 2026-11-04 | Filter, sort, halaman, dan tab disimpan di query string URL | §10.3: halaman bisa dibagikan & tombol Back berfungsi; kartu KPI/grafik dashboard membuka Database dengan filter terkait |
| K-39 | 2026-11-04 | Grafik dashboard tanpa library (HTML/SVG); warna isi = token PRD; tiap batang/segmen berlabel nama + jumlah + persen | Palet status gagal pemisahan CVD (emerald↔rose) pada validator dataviz → identitas dibawa label langsung, bukan warna |
| K-40 | 2026-11-04 | Angka desimal tampil gaya Indonesia (`formatAngka`, mis. 3,5 bln) | BR-07/BR-08 |
