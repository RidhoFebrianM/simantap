import type { RequestHandler } from 'express';
import type { User } from '@prisma/client';
import type { Role } from '@simantap/shared';
import { hashToken, readCookie, SESSION_COOKIE, SESSION_TTL_MS } from '../lib/auth';
import { prisma } from '../lib/prisma';
import { HttpError } from './error';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
      sessionId?: string;
    }
  }
}

const EXTEND_EVERY_MS = 15 * 60 * 1000;

// Mengisi req.user dari cookie sesi bila valid. Tidak menolak request; itu tugas requireAuth.
export const loadSession: RequestHandler = async (req, _res, next) => {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!token) return next();
  const s = await prisma.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!s || s.expiresAt <= new Date() || !s.user.isActive) return next();
  // Perpanjang masa sesi saat aktif, paling sering tiap 15 menit agar tidak menulis DB tiap request.
  if (s.expiresAt.getTime() - Date.now() < SESSION_TTL_MS - EXTEND_EVERY_MS) {
    await prisma.session.update({ where: { id: s.id }, data: { expiresAt: new Date(Date.now() + SESSION_TTL_MS) } });
  }
  req.user = s.user;
  req.sessionId = s.id;
  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) throw new HttpError(401, 'Sesi berakhir, silakan login kembali');
  if (req.user.mustChangePassword && !req.originalUrl.startsWith('/api/auth/')) {
    throw new HttpError(403, 'Anda wajib mengganti password sebelum melanjutkan');
  }
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!roles.includes(req.user!.role as Role)) throw new HttpError(403, 'Anda tidak memiliki akses untuk tindakan ini');
    next();
  };

// CSRF: request pengubah data dari browser wajib berasal dari origin yang sama (selain cookie SameSite=Lax).
export const checkOrigin: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin) {
    let host: string | null = null;
    try {
      host = new URL(origin).host;
    } catch {
      /* origin "null" atau rusak → ditolak di bawah */
    }
    // X-Forwarded-Host dari proxy (Vite dev / reverse proxy). Aman: halaman lintas-situs tidak bisa
    // menyetel header kustom tanpa preflight CORS, dan server ini tidak mengizinkan CORS.
    const allowed = [req.headers.host, req.headers['x-forwarded-host']].flat().filter(Boolean);
    if (!host || !allowed.includes(host)) throw new HttpError(403, 'Permintaan ditolak: asal (origin) tidak sah');
  }
  next();
};
