import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from '../middleware/error';

export const notificationsRouter = Router();

// targetRoles = string JSON (mis. ["AKUNTANSI","ADMIN"]); cocokkan nama peran berkutip agar tidak salah tangkap.
const forRole = (role: string): Prisma.NotificationWhereInput => ({ targetRoles: { contains: `"${role}"` } });

notificationsRouter.get('/', async (req, res) => {
  const { id: userId, role } = req.user!;
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: forRole(role),
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { reads: { where: { userId }, select: { readAt: true } } },
    }),
    prisma.notification.count({ where: { ...forRole(role), reads: { none: { userId } } } }),
  ]);
  res.json({
    unreadCount,
    items: rows.map(({ reads, targetRoles, ...n }) => ({ ...n, targetRoles: JSON.parse(targetRoles), readAt: reads[0]?.readAt ?? null })),
  });
});

// Status baca per pengguna (D-07).
notificationsRouter.post('/read-all', async (req, res) => {
  const { id: userId, role } = req.user!;
  const unread = await prisma.notification.findMany({ where: { ...forRole(role), reads: { none: { userId } } }, select: { id: true } });
  await prisma.notificationRead.createMany({ data: unread.map((n) => ({ notificationId: n.id, userId })) });
  res.json({ ok: true, marked: unread.length });
});

notificationsRouter.post('/:id/read', async (req, res) => {
  const { id: userId, role } = req.user!;
  const n = await prisma.notification.findFirst({ where: { id: req.params.id, ...forRole(role) } });
  if (!n) throw new HttpError(404, 'Notifikasi tidak ditemukan');
  await prisma.notificationRead.upsert({
    where: { notificationId_userId: { notificationId: n.id, userId } },
    create: { notificationId: n.id, userId },
    update: {},
  });
  res.json({ ok: true });
});
