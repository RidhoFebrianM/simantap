import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { ACTION_TYPE, ROLES } from '@simantap/shared';
import { contains, EXPORT_MAX, pageParams } from '../lib/query';
import { prisma } from '../lib/prisma';

export const activityLogsRouter = Router();

const ACTIONS = Object.keys(ACTION_TYPE) as [keyof typeof ACTION_TYPE, ...(keyof typeof ACTION_TYPE)[]];
const opt = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === '' ? undefined : v), s.optional());
const filterSchema = z.object({
  q: opt(z.string().trim()),
  role: opt(z.enum(ROLES, 'Filter peran tidak valid')),
  actionType: opt(z.enum(ACTIONS, 'Filter jenis aksi tidak valid')),
});

// FR-LOG-02/03/06. Hanya baca — log tidak punya endpoint ubah/hapus (FR-LOG-05).
activityLogsRouter.get('/', async (req, res) => {
  const f = filterSchema.parse(req.query);
  const where: Prisma.ActivityLogWhereInput = {
    ...(f.role && { userRole: f.role }),
    ...(f.actionType && { actionType: f.actionType }),
    ...(f.q && { OR: [{ materialKode: contains(f.q) }, { materialNama: contains(f.q) }, { userName: contains(f.q) }, { activity: contains(f.q) }, { catatan: contains(f.q) }] }),
  };
  const { page, pageSize, skip, take } = pageParams(req.query, 25, req.query.all === '1' ? EXPORT_MAX : 100);
  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({ where, orderBy: [{ timestamp: 'desc' }, { id: 'desc' }], skip, take, include: { material: { select: { deletedAt: true } } } }),
    prisma.activityLog.count({ where }),
  ]);
  res.json({ items, total, page, pageSize });
});
