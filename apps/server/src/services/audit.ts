import type { Prisma, User } from '@prisma/client';
import type { ActionType, NotifType, Role, Status } from '@simantap/shared';

type Tx = Prisma.TransactionClient;
type MaterialRef = { id: string; kodeMaterial: string; namaMaterial: string };

export const ALL_ROLES: Role[] = ['OPERATOR', 'AKUNTANSI', 'MANAJEMEN', 'ADMIN'];

// Nama & peran pelaku disalin agar log tetap terbaca walau pengguna dinonaktifkan (§8).
export const logActivity = (
  tx: Tx,
  actor: User,
  d: { actionType: ActionType; activity: string; material?: MaterialRef; statusSebelum?: Status; statusSesudah?: Status; catatan?: string | null },
) =>
  tx.activityLog.create({
    data: {
      userId: actor.id,
      userName: actor.name,
      userRole: actor.role,
      actionType: d.actionType,
      activity: d.activity,
      materialId: d.material?.id,
      materialKode: d.material?.kodeMaterial,
      materialNama: d.material?.namaMaterial,
      statusSebelum: d.statusSebelum,
      statusSesudah: d.statusSesudah,
      catatan: d.catatan,
    },
  });

export const notify = (tx: Tx, d: { title: string; message: string; type: NotifType; materialId?: string; targetRoles: Role[] }) =>
  tx.notification.create({ data: { ...d, targetRoles: JSON.stringify(d.targetRoles) } });
