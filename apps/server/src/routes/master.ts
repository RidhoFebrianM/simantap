import { Router } from 'express';
import { prisma } from '../lib/prisma';

export const masterRouter = Router();

// Tahap 3: daftar aktif untuk pilihan form. Tulis (ADMIN) menyusul di Tahap 6.
masterRouter.get('/locations', async (_req, res) => {
  res.json(await prisma.location.findMany({ where: { isActive: true }, orderBy: [{ unit: 'asc' }, { name: 'asc' }] }));
});

masterRouter.get('/categories', async (_req, res) => {
  res.json(await prisma.category.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }));
});
