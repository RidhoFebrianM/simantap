# SIMANTAP

Sistem Inventarisasi Material Terintegrasi Akuntansi & Pemeliharaan, PLN Indonesia Power UBP Kepulauan Riau.
Spesifikasi lengkap: [`PRD_SIMANTAP.md`](PRD_SIMANTAP.md). Keputusan di luar PRD: [`DECISIONS.md`](DECISIONS.md).

> Status: **Tahap 4 (Alur)** dari 7 tahap di PRD §14 selesai. Dashboard, Database, Monitoring, Notifikasi, Audit Trail, Laporan, Master Data masih kerangka; diisi di Tahap 5–6.

## Prasyarat
Node.js 20+ (diuji di 22), npm 10+.

## Instal & Jalankan (dev)
```bash
npm install                 # juga menjalankan prisma generate
cp .env.example .env        # isi SESSION_SECRET & SEED_DEFAULT_PASSWORD
npm run db:migrate          # buat database SQLite (prisma/dev.db)
npm run db:seed             # 6 lokasi, 6 kategori, 4 akun
npm run seed:demo           # opsional: 12 material contoh (semua status), hanya pada DB kosong
npm run dev                 # web http://localhost:5173, API http://localhost:3000/api
```

## Akun Seed
Password semua akun = `SEED_DEFAULT_PASSWORD` di `.env`; wajib diganti saat login pertama.

| Peran | Email | NIP |
|---|---|---|
| OPERATOR | operator@example.com | 9000000001 |
| AKUNTANSI | akuntansi@example.com | 9000000002 |
| MANAJEMEN | manajemen@example.com | 9000000003 |
| ADMIN | admin@example.com | 9000000004 |

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server (tsx watch) + web (Vite) bersamaan |
| `npm run lint` / `npm run typecheck` / `npm test` | ESLint, tsc per paket, Vitest |
| `npm run build` | Bundle server (`apps/server/dist`) + web (`apps/web/dist`) |
| `npm start` | Produksi: satu port menyajikan API + frontend (set `NODE_ENV=production`) |
| `npm run db:migrate` / `npm run db:deploy` | Migrasi dev / terapkan migrasi di produksi |

## Struktur
```
apps/web          React 19 + Vite + Tailwind 4
apps/server       Express 5 + TypeScript
packages/shared   enum, label, warna, aturan bisnis, format, skema zod (satu sumber kebenaran)
prisma/           schema, migrasi, seed
uploads/          file unggahan (tidak masuk git)
```

## Deploy (ringkas)
1. Ganti `provider` di `prisma/schema.prisma` ke `postgresql`, isi `DATABASE_URL` PostgreSQL, hapus folder `prisma/migrations` lalu `npx prisma migrate dev --name init` sekali untuk membuat migrasi PostgreSQL.
2. Di server: `npm ci && npm run build && npm run db:deploy && npm run db:seed`.
3. `NODE_ENV=production npm start` (SESSION_SECRET min. 32 karakter wajib; cookie `Secure` aktif, jadi wajib HTTPS).
4. Di belakang reverse proxy (nginx): set `TRUST_PROXY=1` dan teruskan header `Host` asli (`proxy_set_header Host $host;`).

Panduan deploy lengkap menyusul di Tahap 7.

## Perbedaan dari Stack PRD §12.1
- Express 5 (bukan 4), Vitest 5, Vite 7: versi stabil terbaru saat dibuat.
- Prisma 6 dan TypeScript 5.9 sengaja dikunci (Prisma 7 / TS 7 berubah besar).
