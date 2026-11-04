import { Router } from 'express';
import { prisma } from '../lib/prisma';

export const syncRouter = Router();

// FR-LAY-05 / §10.2: sidik jari ringan atas data yang berubah; klien hanya refetch bila nilainya berubah.
syncRouter.get('/version', async (_req, res) => {
  const [m, n, u] = await Promise.all([
    prisma.material.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.notification.aggregate({ _max: { createdAt: true }, _count: true }),
    prisma.user.aggregate({ _max: { updatedAt: true } }),
  ]);
  const version = [m._max.updatedAt?.getTime(), m._count, n._max.createdAt?.getTime(), n._count, u._max.updatedAt?.getTime()].join('-');
  res.json({ version });
});
