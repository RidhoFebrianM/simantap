import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { BIDANG_MATERIALS, KLASIFIKASIS, KONDISIS, STATUSES } from '@simantap/shared';

// SQLite: LIKE sudah case-insensitive (ASCII) dan Prisma menolak `mode`; PostgreSQL butuh mode insensitive.
const insensitive = process.env.DATABASE_URL?.startsWith('postgres') ? { mode: 'insensitive' as const } : {};
export const contains = (q: string) => ({ contains: q, ...insensitive });

// Material yang tidak dihapus (soft delete, D-14).
export const ACTIVE: Prisma.MaterialWhereInput = { deletedAt: null };

// BR-01 — padanan query dari isUrgent() di @simantap/shared.
export const URGENT_WHERE: Prisma.MaterialWhereInput = {
  ...ACTIVE,
  lamaIdleBulan: { gt: 3 },
  status: { notIn: ['SELESAI', 'DITOLAK'] },
};

export const pageParams = (query: Record<string, unknown>, defaultSize = 10, maxSize = 100) => {
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(maxSize, Math.max(1, Number(query.pageSize) || defaultSize));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
};

// Batas ekspor/laporan sekali ambil (?all=1). shortcut: ekspor dibangun di browser; ganti ke streaming server bila data > 10.000.
export const EXPORT_MAX = 10_000;

const opt = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === '' ? undefined : v), s.optional());
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD');
const SORTS = ['kodeMaterial', 'namaMaterial', 'nilaiEstimasi', 'createdAt', 'lamaIdleBulan', 'tanggalInventarisasi'] as const;

// FR-DB-02/03/05, FR-MON-02, FR-RPT-02 — satu definisi filter material untuk daftar, ekspor, dan laporan.
const filterSchema = z.object({
  q: opt(z.string().trim()),
  status: opt(z.string().transform((s) => s.split(',')).pipe(z.array(z.enum(STATUSES, 'Filter status tidak valid')))),
  bidang: opt(z.enum(BIDANG_MATERIALS, 'Filter bidang tidak valid')),
  klasifikasi: opt(z.enum(KLASIFIKASIS, 'Filter klasifikasi tidak valid')),
  kondisi: opt(z.enum(KONDISIS, 'Filter kondisi tidak valid')),
  idle: opt(z.enum(['fresh', 'medium', 'urgent'], 'Filter umur idle tidak valid')),
  urgent: opt(z.literal('1')),
  from: opt(ymd),
  to: opt(ymd),
  sort: opt(z.enum(SORTS, 'Kolom urut tidak valid')),
  order: opt(z.enum(['asc', 'desc'])),
});

export function materialQuery(query: Record<string, unknown>) {
  const f = filterSchema.parse(query);
  const and: Prisma.MaterialWhereInput[] = [ACTIVE];
  if (f.q)
    and.push({
      OR: [
        { kodeMaterial: contains(f.q) },
        { namaMaterial: contains(f.q) },
        { nomorAset: contains(f.q) },
        { lokasiLainnya: contains(f.q) },
        { location: { name: contains(f.q) } },
        { inputBy: { name: contains(f.q) } },
      ],
    });
  if (f.status) and.push({ status: { in: f.status } });
  if (f.bidang) and.push({ bidang: f.bidang });
  if (f.kondisi) and.push({ kondisi: f.kondisi });
  // BR-03: klasifikasi efektif = final ?? awal
  if (f.klasifikasi) and.push({ OR: [{ klasifikasiFinal: f.klasifikasi }, { klasifikasiFinal: null, klasifikasiAwal: f.klasifikasi }] });
  // BR-02: < 1 bln Fresh, 1–3 bln Medium, > 3 bln URGENT
  if (f.idle === 'fresh') and.push({ lamaIdleBulan: { lt: 1 } });
  if (f.idle === 'medium') and.push({ lamaIdleBulan: { gte: 1, lte: 3 } });
  if (f.idle === 'urgent') and.push({ lamaIdleBulan: { gt: 3 } });
  if (f.urgent) and.push(URGENT_WHERE);
  // Tanggal inventarisasi disimpan sebagai 00.00 WIB.
  if (f.from) and.push({ tanggalInventarisasi: { gte: new Date(`${f.from}T00:00:00+07:00`) } });
  if (f.to) and.push({ tanggalInventarisasi: { lte: new Date(`${f.to}T00:00:00+07:00`) } });

  const sort = f.sort ?? 'createdAt';
  const order = f.order ?? (f.sort ? 'asc' : 'desc');
  return {
    where: { AND: and } satisfies Prisma.MaterialWhereInput,
    // id sebagai pemecah seri agar paginasi stabil.
    orderBy: [{ [sort]: order }, { id: 'asc' }] as Prisma.MaterialOrderByWithRelationInput[],
  };
}

export const materialListInclude = {
  location: { select: { name: true, unit: true, code: true } },
  category: { select: { name: true, code: true } },
  inputBy: { select: { name: true, nip: true } },
  files: { where: { kind: 'FOTO_UTAMA' }, select: { id: true }, take: 1 },
} satisfies Prisma.MaterialInclude;
