import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../env';

type FieldError = { path: string; message: string };

// Dilempar dari service/route; pesan selalu Bahasa Indonesia. `fields` = error per field untuk form.
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: FieldError[],
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Endpoint tidak ditemukan' });
};

const MULTER_MSG: Partial<Record<multer.MulterError['code'], string>> = {
  LIMIT_FILE_SIZE: `Ukuran file maksimal ${env.maxUploadMb} MB`,
  LIMIT_UNEXPECTED_FILE: 'Jumlah atau jenis file tidak sesuai',
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message, ...(err.fields && { fields: err.fields }) });
  if (err instanceof ZodError) {
    return void res.status(400).json({
      error: err.issues[0]?.message ?? 'Input tidak valid',
      fields: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof multer.MulterError) return void res.status(400).json({ error: MULTER_MSG[err.code] ?? 'Upload file tidak valid' });
  if (err?.code === 'P2002') return void res.status(409).json({ error: 'Data yang sama sudah ada (duplikat)' });
  if (err?.type === 'entity.too.large') return void res.status(413).json({ error: 'Ukuran data terlalu besar' });
  if (err?.type === 'entity.parse.failed') return void res.status(400).json({ error: 'Format JSON tidak valid' });
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan pada server', ...(env.isProd ? {} : { detail: String(err?.stack ?? err) }) });
};
