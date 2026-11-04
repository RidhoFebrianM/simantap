import { Router } from 'express';
import { summarize, type Klasifikasi, type Status } from '@simantap/shared';
import { prisma } from '../lib/prisma';
import { ACTIVE, materialListInclude, URGENT_WHERE } from '../lib/query';

export const dashboardRouter = Router();

// Satu endpoint agregat (§10.2): badge sidebar, banner urgent, KPI, data 4 grafik, 7 material terbaru.
dashboardRouter.get('/summary', async (_req, res) => {
  const [rows, urgentItems, latest] = await Promise.all([
    // Kolom minimum saja; agregasi di JS memakai summarize() yang sama dengan laporan.
    prisma.material.findMany({
      where: ACTIVE,
      select: { status: true, klasifikasiAwal: true, klasifikasiFinal: true, lamaIdleBulan: true, bidang: true, nilaiEstimasi: true },
    }),
    prisma.material.findMany({
      where: URGENT_WHERE,
      select: { id: true, kodeMaterial: true, namaMaterial: true, nilaiEstimasi: true, lamaIdleBulan: true },
      orderBy: [{ lamaIdleBulan: 'desc' }, { createdAt: 'asc' }],
      take: 4,
    }),
    prisma.material.findMany({ where: ACTIVE, orderBy: { createdAt: 'desc' }, take: 7, include: materialListInclude }),
  ]);
  const s = summarize(
    rows.map((r) => ({ ...r, status: r.status as Status, klasifikasiAwal: r.klasifikasiAwal as Klasifikasi, klasifikasiFinal: r.klasifikasiFinal as Klasifikasi | null, bidang: r.bidang as 'OPERASI' })),
  );
  res.json({
    counts: { validasi: s.byStatus.MENUNGGU_VALIDASI_AKUNTANSI, approval: s.byStatus.MENUNGGU_APPROVAL, urgent: s.urgent },
    urgent: { count: s.urgent, totalNilai: s.urgentNilai, items: urgentItems },
    summary: s,
    latest,
  });
});
