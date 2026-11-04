import type { Prisma } from '@prisma/client';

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
