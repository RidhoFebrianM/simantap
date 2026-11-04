# Catatan Sesi SIMANTAP

Terakhir diperbarui: **4 November 2026, sore**. Baca file ini dulu sebelum melanjutkan.

## Posisi Sekarang
Tahap **1–5 dari 7** (PRD §14) selesai, ter-commit, dan ter-push ke `github.com/RidhoFebrianM/simantap` (private).
Commit terakhir: `068909d` — Tahap 5. Lint, typecheck, 61 test, dan build lulus.

| Tahap | Isi | Status |
|---|---|---|
| 1 | Fondasi monorepo, Prisma, seed | ✅ |
| 2 | Login/sesi, peran, layout, banner urgent | ✅ |
| 3 | Form inventarisasi + upload foto/PDF | ✅ |
| 4 | Validasi, approve/reject, eksekusi, modal detail, `seed:demo` | ✅ |
| 5 | Dashboard, Database (filter/ekspor), Monitoring, Notifikasi, Audit Trail | ✅ |
| 6 | **Laporan + blok tanda tangan BA, Master Data & Users** | ⏭️ berikutnya |
| 7 | E2E Playwright, audit responsif & keamanan, README deploy | belum |

## Melanjutkan Tahap 6 (rencana)
- **Server**: `GET /reports/materials` (pakai `materialQuery` + `summarize` di `apps/server/src/lib/query.ts` & shared);
  `GET/POST/PATCH /users`, `POST /users/:id/deactivate` (tak bisa nonaktifkan diri sendiri / ADMIN aktif terakhir);
  tulis `/locations` & `/categories` (ADMIN; yang sudah dipakai material tidak boleh dihapus → tawarkan nonaktif).
  Semua aksi kelola → `ActivityLog` (`KELOLA_USER` / `KELOLA_MASTER`).
- **Web**: ganti `Placeholder` di `apps/web/src/App.tsx` untuk `ROUTES.reports` dan `ROUTES.master`.
  Ekspor pakai `apps/web/src/lib/export.ts` (`exportExcel`, `exportPdf` dengan opsi `after` untuk blok tanda tangan).
  Nama file: `SIMANTAP_Laporan_Eksekutif_{tgl}.xlsx`, `SIMANTAP_Laporan_Resmi_{tgl}.pdf` (FR-RPT-05/06).
- **Test**: TC-14 (ekspor Excel filter Bidang) + test API users/master.
- Masih terbuka (Should): FR-DTL-07 edit material, FR-AUTH-04 sudah ada; FR-MST-08 impersonasi (Could).

## Menjalankan
```bash
cd C:\Users\ASUS\simantap
npm run dev        # web http://localhost:5173 · API :3000
npm test           # 61 test, DB terpisah prisma/test.db
```
DB dev (`prisma/dev.db`) berisi 12 material demo dari `npm run seed:demo`.
Akun seed: operator/akuntansi/manajemen/admin `@example.com`, password awal = `SEED_DEFAULT_PASSWORD` di `.env`.
Akun **admin** sudah diganti password-nya oleh pemilik; akun lain masih wajib ganti password saat login pertama.

## Catatan Penting
- Semua keputusan di luar PRD: `DECISIONS.md` (K-01 … K-40).
- Saat uji ekspor PDF di browser, jsPDF mengunduh lewat `dispatchEvent` — cegat itu juga, jangan sampai file masuk ke Downloads.
  (Sesi lalu sempat terunduh `Downloads\SIMANTAP_Laporan_Material_2026-11-04.pdf`, belum dihapus.)
- Prisma memblok `migrate reset`/`--force-reset` bila dijalankan agen AI → test DB dibuat ulang dengan menghapus file.
- Jendela Chrome tidak bisa di-resize → uji tampilan 360 px lewat iframe.
- Setiap update langsung commit + push.
