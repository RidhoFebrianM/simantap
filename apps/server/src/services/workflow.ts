import type { Material, Prisma, User } from '@prisma/client';
import {
  KLASIFIKASI,
  resolveTindakan,
  STATUS,
  WORKFLOW,
  type KlasifikasiFinal,
  type Role,
  type Status,
  type WorkflowAction,
} from '@simantap/shared';
import { prisma } from '../lib/prisma';
import { HttpError } from '../middleware/error';
import { ALL_ROLES, logActivity, notify } from './audit';

type Tx = Prisma.TransactionClient;

// Inti setiap transisi (§4.4): cek peran & status, ubah material secara bersyarat (aman dari aksi ganda
// bersamaan), lalu timeline + log + notifikasi — semuanya dalam satu transaksi.
async function transition(
  actor: User,
  id: string,
  action: WorkflowAction,
  apply: (tx: Tx, m: Material) => Promise<{ data: Prisma.MaterialUpdateManyMutationInput; after: (tx: Tx, m: Material) => Promise<unknown> }>,
) {
  const w = WORKFLOW[action];
  if (!(w.roles as readonly Role[]).includes(actor.role as Role)) throw new HttpError(403, 'Anda tidak memiliki akses untuk tindakan ini');

  return prisma.$transaction(async (tx) => {
    const m = await tx.material.findFirst({ where: { id, deletedAt: null } });
    if (!m) throw new HttpError(404, 'Material tidak ditemukan');
    const conflict = () =>
      new HttpError(409, `Tindakan tidak dapat dilakukan: status material saat ini "${STATUS[m.status as Status].label}"`);
    if (m.status !== w.from) throw conflict();

    const { data, after } = await apply(tx, m);
    const { count } = await tx.material.updateMany({ where: { id, status: w.from, deletedAt: null }, data: { ...data, status: w.to } });
    if (count !== 1) throw conflict(); // sudah diproses pengguna lain sesaat sebelumnya
    const updated = await tx.material.findUniqueOrThrow({ where: { id } });
    await after(tx, updated);
    return updated;
  });
}

const step = (tx: Tx, materialId: string, stepCode: string, data: Prisma.TimelineStepUpdateInput) =>
  tx.timelineStep.update({ where: { materialId_stepCode: { materialId, stepCode } }, data });

const by = (actor: User, now: Date) => ({ timestamp: now, actorId: actor.id, actorName: actor.name, actorRole: actor.role });
const ref = (m: Material) => `${m.kodeMaterial} – ${m.namaMaterial}`;

export function validateMaterial(actor: User, id: string, input: { klasifikasiFinal: KlasifikasiFinal; catatanAkuntansi: string; tindakanEksekusi?: string }) {
  const now = new Date();
  const tindakan = resolveTindakan(input.klasifikasiFinal, input.tindakanEksekusi);
  const label = KLASIFIKASI[input.klasifikasiFinal].label;
  return transition(actor, id, 'validate', async () => ({
    data: { klasifikasiFinal: input.klasifikasiFinal, catatanAkuntansi: input.catatanAkuntansi, tindakanEksekusi: tindakan, validatedById: actor.id, validatedAt: now },
    after: async (tx, m) => {
      await step(tx, id, 'TL-3', { status: 'COMPLETED', ...by(actor, now), notes: `Klasifikasi Final: ${label}. ${input.catatanAkuntansi}` });
      await step(tx, id, 'TL-4', { status: 'IN_PROGRESS' });
      await logActivity(tx, actor, {
        actionType: 'VALIDASI_AKUNTANSI',
        activity: 'Validasi Klasifikasi Material',
        material: m,
        statusSebelum: 'MENUNGGU_VALIDASI_AKUNTANSI',
        statusSesudah: 'MENUNGGU_APPROVAL',
        catatan: `Klasifikasi final ${label}; tindakan: ${tindakan}`,
      });
      await notify(tx, {
        type: 'INFO',
        title: 'Usulan Baru Siap Direview Manajemen',
        message: `${ref(m)} divalidasi Akuntansi sebagai ${label}. Tindakan: ${tindakan}.`,
        materialId: id,
        targetRoles: ['MANAJEMEN', 'ADMIN'],
      });
    },
  }));
}

export function approveMaterial(actor: User, id: string, input: { catatanManajemen?: string }) {
  const now = new Date();
  const catatan = input.catatanManajemen?.trim() || null;
  return transition(actor, id, 'approve', async () => ({
    data: { catatanManajemen: catatan, decision: 'APPROVED', decidedById: actor.id, decidedAt: now },
    after: async (tx, m) => {
      await step(tx, id, 'TL-4', { status: 'COMPLETED', ...by(actor, now), notes: catatan ?? 'Disetujui' });
      await step(tx, id, 'TL-5', { status: 'IN_PROGRESS', notes: `Eksekusi: ${m.tindakanEksekusi}` });
      await logActivity(tx, actor, {
        actionType: 'APPROVAL_MANAJEMEN',
        activity: 'Approval Usulan Material',
        material: m,
        statusSebelum: 'MENUNGGU_APPROVAL',
        statusSesudah: 'DISETUJUI',
        catatan,
      });
      await notify(tx, {
        type: 'SUCCESS',
        title: 'Usulan Material Disetujui',
        message: `${ref(m)} disetujui oleh ${actor.name}. Lanjutkan eksekusi: ${m.tindakanEksekusi}.`,
        materialId: id,
        targetRoles: ['OPERATOR', 'AKUNTANSI', 'ADMIN'],
      });
    },
  }));
}

export function rejectMaterial(actor: User, id: string, input: { alasanPenolakan: string }) {
  const now = new Date();
  return transition(actor, id, 'reject', async () => ({
    data: { alasanPenolakan: input.alasanPenolakan, decision: 'REJECTED', decidedById: actor.id, decidedAt: now },
    after: async (tx, m) => {
      await step(tx, id, 'TL-4', { status: 'REJECTED', ...by(actor, now), notes: `Ditolak: ${input.alasanPenolakan}` });
      await logActivity(tx, actor, {
        actionType: 'PENOLAKAN_MANAJEMEN',
        activity: 'Penolakan Usulan Material',
        material: m,
        statusSebelum: 'MENUNGGU_APPROVAL',
        statusSesudah: 'DITOLAK',
        catatan: input.alasanPenolakan,
      });
      await notify(tx, {
        type: 'WARNING',
        title: 'Usulan Material Ditolak Manajemen',
        message: `${ref(m)} ditolak oleh ${actor.name}. Alasan: ${input.alasanPenolakan}`,
        materialId: id,
        targetRoles: ['OPERATOR', 'AKUNTANSI', 'ADMIN'],
      });
    },
  }));
}

export function executeMaterial(actor: User, id: string, input: { nomorSurat: string; catatan?: string }) {
  const now = new Date();
  const catatan = input.catatan?.trim() || null;
  return transition(actor, id, 'execute', async () => ({
    data: { nomorSuratEksekusi: input.nomorSurat, catatanEksekusi: catatan, executedById: actor.id, executedAt: now },
    after: async (tx, m) => {
      await step(tx, id, 'TL-5', { status: 'COMPLETED', ...by(actor, now), notes: `Surat/Dokumen: ${input.nomorSurat}${catatan ? `. ${catatan}` : ''}` });
      await step(tx, id, 'TL-6', { status: 'COMPLETED', timestamp: now, actorId: null, actorName: 'Sistem SIMANTAP', actorRole: 'SISTEM', notes: 'Proses material selesai dan diarsipkan' });
      await logActivity(tx, actor, {
        actionType: 'EKSEKUSI_SELESAI',
        activity: 'Penyelesaian Eksekusi Material',
        material: m,
        statusSebelum: 'DISETUJUI',
        statusSesudah: 'SELESAI',
        catatan: `No. surat/BA: ${input.nomorSurat}`,
      });
      await notify(tx, {
        type: 'SUCCESS',
        title: 'Proses Material Selesai',
        message: `${ref(m)} selesai dieksekusi (No. ${input.nomorSurat}).`,
        materialId: id,
        targetRoles: ALL_ROLES,
      });
    },
  }));
}
