import { createHmac, randomBytes } from 'node:crypto';
import type { CookieOptions } from 'express';
import type { User } from '@prisma/client';
import { env } from '../env';
import { prisma } from './prisma';

export const SESSION_COOKIE = 'simantap_sid';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

// Token acak di cookie; DB hanya menyimpan HMAC-nya, jadi bocornya tabel Session tidak memberi sesi aktif.
export const hashToken = (token: string) => createHmac('sha256', env.sessionSecret).update(token).digest('hex');

// Tanpa maxAge: cookie sesi browser; masa berlaku 8 jam (geser) dijaga server.
export const cookieOptions: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: env.isProd, path: '/' };

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await prisma.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + SESSION_TTL_MS) } });
  return token;
}

export const readCookie = (header: string | undefined, name: string) =>
  header
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${name}=`))
    ?.slice(name.length + 1);

export type PublicUser = Omit<User, 'passwordHash'>;
export const publicUser = ({ passwordHash: _omit, ...u }: User): PublicUser => u;
