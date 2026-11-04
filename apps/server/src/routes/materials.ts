import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { materialCreateSchema } from '@simantap/shared';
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

materialsRouter.get('/:id', async (req, res) => {
  const m = await prisma.material.findFirst({ where: { id: req.params.id, ...ACTIVE }, include: materialDetailInclude });
  if (!m) throw new HttpError(404, 'Material tidak ditemukan');
  res.json(m);
});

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
