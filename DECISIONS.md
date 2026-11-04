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
