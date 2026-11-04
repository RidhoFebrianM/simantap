import { randomUUID } from 'node:crypto';
import { mkdirSync, rmSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import type { Request } from 'express';
import multer from 'multer';
import { env } from '../env';
import { HttpError } from '../middleware/error';

// Hanya tipe ini yang diterima; MIME dan ekstensi harus cocok (§10.1).
const RULES: Record<string, { types: Record<string, string[]>; msg: string }> = {
  foto: {
    types: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] },
    msg: 'Foto harus berformat JPG, PNG, atau WebP',
  },
  dokumen: { types: { 'application/pdf': ['.pdf'] }, msg: 'Dokumen pendukung harus berformat PDF' },
};

export const materialUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      mkdirSync(env.uploadDir, { recursive: true });
      cb(null, env.uploadDir);
    },
    // Nama asli tidak dipakai di disk (UUID), hanya disimpan di DB untuk unduhan.
    filename: (_req, file, cb) => cb(null, randomUUID() + extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 2, fields: 40 },
  fileFilter: (_req, file, cb) => {
    const rule = RULES[file.fieldname];
    if (!rule) return cb(new HttpError(400, 'Field file tidak dikenal'));
    if (!rule.types[file.mimetype]?.includes(extname(file.originalname).toLowerCase())) return cb(new HttpError(400, rule.msg));
    cb(null, true);
  },
}).fields([
  { name: 'foto', maxCount: 1 },
  { name: 'dokumen', maxCount: 1 },
]);

export type UploadedFiles = { foto?: Express.Multer.File[]; dokumen?: Express.Multer.File[] };

// Hapus file yang sudah tertulis bila request gagal sesudah upload (validasi/transaksi).
export const removeUploaded = (req: Request) => {
  for (const f of Object.values((req.files ?? {}) as UploadedFiles).flat()) rmSync(f.path, { force: true });
};

export const filePath = (stored: string) => resolve(env.uploadDir, stored);
