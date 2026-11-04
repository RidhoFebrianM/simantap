import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ACTIVE, contains, pageParams } from '../lib/query';

export const materialsRouter = Router();

// Tahap 2: pencarian `q` untuk pencarian global (FR-LAY-02). Filter/sort lain menyusul di Tahap 5 (FR-DB-05).
materialsRouter.get('/', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const { page, pageSize, skip, take } = pageParams(req.query);
  const where: Prisma.MaterialWhereInput = {
    ...ACTIVE,
    ...(q && {
      OR: [
        { kodeMaterial: contains(q) },
        { namaMaterial: contains(q) },
        { nomorAset: contains(q) },
        { lokasiLainnya: contains(q) },
        { location: { name: contains(q) } },
        { inputBy: { name: contains(q) } },
      ],
    }),
  };
  const [items, total] = await Promise.all([
    prisma.material.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
      include: {
        location: { select: { name: true, unit: true } },
        category: { select: { name: true } },
        inputBy: { select: { name: true, nip: true } },
        files: { where: { kind: 'FOTO_UTAMA' }, select: { id: true }, take: 1 },
      },
    }),
    prisma.material.count({ where }),
  ]);
  res.json({ items, total, page, pageSize });
});
