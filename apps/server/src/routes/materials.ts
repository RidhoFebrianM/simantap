import { Router } from 'express';
import { approveSchema, executeSchema, materialCreateSchema, rejectSchema, validateSchema, WORKFLOW } from '@simantap/shared';
import { approveMaterial, executeMaterial, rejectMaterial, validateMaterial } from '../services/workflow';
import { prisma } from '../lib/prisma';
import { ACTIVE, EXPORT_MAX, materialListInclude, materialQuery, pageParams } from '../lib/query';
import { materialUpload, removeUploaded, type UploadedFiles } from '../lib/upload';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { createMaterial, deleteMaterial, materialDetailInclude, suggestNextCode } from '../services/materials';

export const materialsRouter = Router();

materialsRouter.get('/next-code', requireRole('OPERATOR', 'ADMIN'), async (_req, res) => {
  res.json({ kode: await suggestNextCode() });
});

// multipart: field teks + foto (wajib) + dokumen PDF (opsional). Route hanya validasi & panggil service.
materialsRouter.post('/', requireRole('OPERATOR', 'ADMIN'), materialUpload, async (req, res) => {
  try {
    const files = (req.files ?? {}) as UploadedFiles;
    const input = materialCreateSchema.parse(req.body ?? {});
    const foto = files.foto?.[0];
    if (!foto) throw new HttpError(400, 'Foto material wajib diunggah sesuai ketentuan SIMANTAP', [{ path: 'foto', message: 'Foto material wajib diunggah sesuai ketentuan SIMANTAP' }]);
    const toStored = (f: Express.Multer.File) => ({ path: f.filename, originalName: f.originalname, mimeType: f.mimetype, sizeBytes: f.size });
    const dok = files.dokumen?.[0];
    const material = await createMaterial(req.user!, input, { foto: toStored(foto), dokumen: dok && toStored(dok) });
    res.status(201).json(await prisma.material.findUnique({ where: { id: material.id }, include: materialDetailInclude }));
  } catch (e) {
    removeUploaded(req);
    throw e;
  }
});

// Alur §4.1. Peran dicek di route (403 sebelum validasi body), status & transaksi di service.
const detail = async (id: string) => prisma.material.findUnique({ where: { id }, include: materialDetailInclude });

materialsRouter.post('/:id/validate', requireRole(...WORKFLOW.validate.roles), async (req, res) => {
  await validateMaterial(req.user!, req.params.id as string, validateSchema.parse(req.body ?? {}));
  res.json(await detail(req.params.id as string));
});
materialsRouter.post('/:id/approve', requireRole(...WORKFLOW.approve.roles), async (req, res) => {
  await approveMaterial(req.user!, req.params.id as string, approveSchema.parse(req.body ?? {}));
  res.json(await detail(req.params.id as string));
});
materialsRouter.post('/:id/reject', requireRole(...WORKFLOW.reject.roles), async (req, res) => {
  await rejectMaterial(req.user!, req.params.id as string, rejectSchema.parse(req.body ?? {}));
  res.json(await detail(req.params.id as string));
});
materialsRouter.post('/:id/execute', requireRole(...WORKFLOW.execute.roles), async (req, res) => {
  await executeMaterial(req.user!, req.params.id as string, executeSchema.parse(req.body ?? {}));
  res.json(await detail(req.params.id as string));
});

materialsRouter.get('/:id', async (req, res) => {
  const m = await prisma.material.findFirst({ where: { id: req.params.id, ...ACTIVE }, include: materialDetailInclude });
  if (!m) throw new HttpError(404, 'Material tidak ditemukan');
  res.json(m);
});

// Filter, sort, paginasi di server (FR-DB-05). ?all=1 → semua baris sesuai filter (ekspor), maks. EXPORT_MAX.
materialsRouter.get('/', async (req, res) => {
  const { where, orderBy } = materialQuery(req.query);
  const { page, pageSize, skip, take } = pageParams(req.query, 10, req.query.all === '1' ? EXPORT_MAX : 100);
  const [items, total, sum] = await Promise.all([
    prisma.material.findMany({ where, orderBy, skip, take, include: materialListInclude }),
    prisma.material.count({ where }),
    prisma.material.aggregate({ where, _sum: { nilaiEstimasi: true } }),
  ]);
  res.json({ items, total, totalNilai: sum._sum.nilaiEstimasi ?? 0, page, pageSize });
});

// D-14: soft delete + audit log; material tetap ada di log & laporan historis.
materialsRouter.delete('/:id', requireRole('ADMIN'), async (req, res) => {
  await deleteMaterial(req.user!, req.params.id as string);
  res.json({ ok: true });
});
