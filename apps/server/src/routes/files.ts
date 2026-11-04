import { Router } from 'express';
import { filePath } from '../lib/upload';
import { prisma } from '../lib/prisma';
import { HttpError } from '../middleware/error';

export const filesRouter = Router();

// File hanya disajikan lewat endpoint terautentikasi (§10.1); tipe dari DB + nosniff (helmet).
filesRouter.get('/:id', async (req, res, next) => {
  const f = await prisma.materialFile.findUnique({ where: { id: req.params.id } });
  if (!f) throw new HttpError(404, 'File tidak ditemukan');
  res.type(f.mimeType);
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(f.originalName)}`);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(filePath(f.path), (err) => err && next(new HttpError(404, 'File tidak ditemukan di penyimpanan')));
});
