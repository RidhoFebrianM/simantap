import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ACTIVE, URGENT_WHERE } from '../lib/query';

export const dashboardRouter = Router();

// Tahap 2: angka badge sidebar + banner urgent. KPI & data grafik ditambahkan di Tahap 5.
dashboardRouter.get('/summary', async (_req, res) => {
  const [validasi, approval, urgentItems] = await Promise.all([
    prisma.material.count({ where: { ...ACTIVE, status: 'MENUNGGU_VALIDASI_AKUNTANSI' } }),
    prisma.material.count({ where: { ...ACTIVE, status: 'MENUNGGU_APPROVAL' } }),
    prisma.material.findMany({
      where: URGENT_WHERE,
      select: { id: true, kodeMaterial: true, namaMaterial: true, nilaiEstimasi: true, lamaIdleBulan: true },
      orderBy: [{ lamaIdleBulan: 'desc' }, { createdAt: 'asc' }],
    }),
  ]);
  res.json({
    counts: { validasi, approval, urgent: urgentItems.length },
    urgent: {
      count: urgentItems.length,
      totalNilai: urgentItems.reduce((s, m) => s + m.nilaiEstimasi, 0),
      items: urgentItems.slice(0, 4),
    },
  });
});
