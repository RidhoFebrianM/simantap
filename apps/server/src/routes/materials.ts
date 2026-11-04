import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { approveSchema, executeSchema, materialCreateSchema, rejectSchema, STATUSES, validateSchema, WORKFLOW, type Status } from '@simantap/shared';
import { approveMaterial, executeMaterial, rejectMaterial, validateMaterial } from '../services/workflow';
import { prisma } from '../lib/prisma';
import { ACTIVE, contains, pageParams } from '../lib/query';
import { materialUpload, removeUploaded, type UploadedFiles } from '../lib/upload';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { createMaterial, materialDetailInclude, suggestNextCode } from '../services/materials';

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

// `q` (pencarian global) + `status` (antrean validasi/approval). Filter/sort lain menyusul di Tahap 5 (FR-DB-05).
materialsRouter.get('/', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const status = String(req.query.status ?? '');
  if (status && !STATUSES.includes(status as Status)) throw new HttpError(400, 'Filter status tidak valid');
  const { page, pageSize, skip, take } = pageParams(req.query);
  const where: Prisma.MaterialWhereInput = {
    ...ACTIVE,
    ...(status && { status }),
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
      orderBy: { createdAt: req.query.order === 'asc' ? 'asc' : 'desc' },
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
  const totalNilai = (await prisma.material.aggregate({ where, _sum: { nilaiEstimasi: true } }))._sum.nilaiEstimasi ?? 0;
  res.json({ items, total, totalNilai, page, pageSize });
});
