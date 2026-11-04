import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../env';

// Dilempar dari service/route; pesan selalu Bahasa Indonesia.
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Endpoint tidak ditemukan' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) return void res.status(400).json({ error: err.issues[0]?.message ?? 'Input tidak valid', fields: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
  if (err?.type === 'entity.too.large') return void res.status(413).json({ error: 'Ukuran data terlalu besar' });
  if (err?.type === 'entity.parse.failed') return void res.status(400).json({ error: 'Format JSON tidak valid' });
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan pada server', ...(env.isProd ? {} : { detail: String(err?.stack ?? err) }) });
};
