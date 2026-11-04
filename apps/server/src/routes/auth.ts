import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { changePasswordSchema, loginSchema } from '@simantap/shared';
import { env } from '../env';
import { cookieOptions, createSession, publicUser, SESSION_COOKIE } from '../lib/auth';
import { prisma } from '../lib/prisma';
import { createFailLimiter } from '../lib/rate-limit';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/error';

export const authRouter = Router();

// FR-AUTH-03: 5 gagal / 15 menit per pasangan akun+IP (bukan per IP saja: kantor berbagi satu IP NAT).
const loginLimiter = createFailLimiter(5, 15 * 60 * 1000);
// Dipakai saat akun tidak ada, supaya waktu respons sama dan tidak membocorkan keberadaan akun.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-tidak-dipakai', 12);

authRouter.post('/login', async (req, res) => {
  const { identifier, password } = loginSchema.parse(req.body);
  const key = `${identifier.toLowerCase()}|${req.ip}`;
  if (loginLimiter.isBlocked(key)) throw new HttpError(429, 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.');

  const user = await prisma.user.findFirst({ where: { OR: [{ email: identifier.toLowerCase() }, { nip: identifier }] } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.isActive) {
    loginLimiter.fail(key);
    throw new HttpError(401, 'Email/NIP atau password salah');
  }
  loginLimiter.reset(key);
  res.cookie(SESSION_COOKIE, await createSession(user.id), cookieOptions);
  res.json({ user: publicUser(user) });
});

authRouter.post('/logout', requireAuth, async (req, res) => {
  await prisma.session.delete({ where: { id: req.sessionId } });
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user!), config: { syncIntervalMs: env.syncIntervalMs, demoMode: env.demoMode, maxUploadMb: env.maxUploadMb } });
});

authRouter.post('/change-password', requireAuth, async (req, res) => {
  const { oldPassword, newPassword } = changePasswordSchema.parse(req.body);
  if (!(await bcrypt.compare(oldPassword, req.user!.passwordHash))) throw new HttpError(400, 'Password lama salah');
  if (oldPassword === newPassword) throw new HttpError(400, 'Password baru harus berbeda dari password lama');
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const [, user] = await prisma.$transaction([
    // Sesi lain (perangkat lain) dicabut; sesi saat ini tetap.
    prisma.session.deleteMany({ where: { userId: req.user!.id, id: { not: req.sessionId } } }),
    prisma.user.update({ where: { id: req.user!.id }, data: { passwordHash, mustChangePassword: false } }),
  ]);
  res.json({ user: publicUser(user) });
});
