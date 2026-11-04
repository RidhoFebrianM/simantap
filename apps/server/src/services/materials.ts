import type { Prisma, User } from '@prisma/client';
import {
  BIDANG_MATERIAL,
  formatAngka,
  formatKodeMaterial,
  formatRupiah,
  KLASIFIKASI,
  TIMELINE_STEPS,
  todayWib,
  type MaterialCreateInput,
  type Status,
} from '@simantap/shared';
import { prisma } from '../lib/prisma';
import { HttpError } from '../middleware/error';
import { ALL_ROLES, logActivity, notify } from './audit';

type Tx = Prisma.TransactionClient;
type StoredFile = { path: string; originalName: string; mimeType: string; sizeBytes: number };

const currentYear = () => Number(todayWib().slice(0, 4));
// Kode berpola otomatis; nomor urutnya selalu ditentukan server (BR-06, TC-11).
const AUTO_CODE = /^MTR-\d{4}-\d+$/;

// Saran untuk form: nomor berikutnya tanpa memesan (pemesanan terjadi saat simpan).
export async function suggestNextCode() {
  const year = currentYear();
  let seq = ((await prisma.codeSequence.findUnique({ where: { year } }))?.last ?? 0) + 1;
  while (await prisma.material.findUnique({ where: { kodeMaterial: formatKodeMaterial(year, seq) }, select: { id: true } })) seq++;
  return formatKodeMaterial(year, seq);
}

async function reserveCode(tx: Tx) {
  const year = currentYear();
  for (;;) {
    // upsert+increment atomik di dalam transaksi → dua penyimpanan bersamaan tidak mendapat nomor sama.
    const { last } = await tx.codeSequence.upsert({ where: { year }, create: { year, last: 1 }, update: { last: { increment: 1 } } });
    const kode = formatKodeMaterial(year, last);
    if (!(await tx.material.findUnique({ where: { kodeMaterial: kode }, select: { id: true } }))) return kode;
  }
}

const wibDate = (ymd: string) => new Date(`${ymd}T00:00:00+07:00`);

export async function createMaterial(actor: User, input: MaterialCreateInput, files: { foto: StoredFile; dokumen?: StoredFile }) {
  if (!(await prisma.category.findFirst({ where: { id: input.categoryId, isActive: true } }))) throw new HttpError(400, 'Kategori material tidak valid');
  const loc = input.locationId ? await prisma.location.findFirst({ where: { id: input.locationId, isActive: true } }) : null;
  if (input.locationId && !loc) throw new HttpError(400, 'Lokasi material tidak valid');
  const lokasiLabel = loc ? `${loc.name}${loc.unit ? ` (${loc.unit})` : ''}` : input.lokasiLainnya;
  const now = new Date();
  const status = 'MENUNGGU_VALIDASI_AKUNTANSI' as const;

  return prisma.$transaction(async (tx) => {
    let kodeMaterial = input.kodeMaterial;
    if (AUTO_CODE.test(kodeMaterial)) kodeMaterial = await reserveCode(tx);
    else if (await tx.material.findUnique({ where: { kodeMaterial }, select: { id: true } })) {
      throw new HttpError(409, `Kode material "${kodeMaterial}" sudah dipakai`);
    }

    const { tanggalInventarisasi, locationId, lokasiLainnya, ...rest } = input;
    const material = await tx.material.create({
      data: {
        ...rest,
        kodeMaterial,
        locationId,
        lokasiLainnya: locationId ? null : lokasiLainnya,
        tanggalInventarisasi: wibDate(tanggalInventarisasi),
        status,
        inputById: actor.id,
      },
    });

    // §4.3 — kondisi timeline saat input.
    const actorFields = { actorId: actor.id, actorName: actor.name, actorRole: actor.role };
    const initial: Record<string, Partial<Prisma.TimelineStepCreateManyInput>> = {
      'TL-1': { status: 'COMPLETED', timestamp: material.tanggalInventarisasi, ...actorFields, notes: `Material terdeteksi di lokasi: ${lokasiLabel}` },
      'TL-2': { status: 'COMPLETED', timestamp: now, ...actorFields, notes: input.catatanOperator ?? input.alasanIdle },
      'TL-3': { status: 'IN_PROGRESS' },
    };
    await tx.timelineStep.createMany({
      data: TIMELINE_STEPS.map((s, i) => ({ materialId: material.id, stepCode: s.stepCode, title: s.title, order: i + 1, status: 'PENDING', ...initial[s.stepCode] })),
    });

    await tx.materialFile.createMany({
      data: [
        { ...files.foto, kind: 'FOTO_UTAMA' },
        ...(files.dokumen ? [{ ...files.dokumen, kind: 'DOKUMEN' }] : []),
      ].map((f) => ({ ...f, materialId: material.id, uploadedById: actor.id })),
    });

    await logActivity(tx, actor, {
      actionType: 'INPUT_MATERIAL',
      activity: 'Input Inventarisasi Material Baru',
      material,
      statusSesudah: status,
      catatan: `${BIDANG_MATERIAL[input.bidang]} · ${KLASIFIKASI[input.klasifikasiAwal].label} · ${formatRupiah(input.nilaiEstimasi)}`,
    });
    await notify(tx, {
      type: 'INFO',
      title: 'Material Baru Menunggu Validasi Akuntansi',
      message: `${kodeMaterial} – ${material.namaMaterial} (${BIDANG_MATERIAL[input.bidang]}) diinput oleh ${actor.name}.`,
      materialId: material.id,
      targetRoles: ['AKUNTANSI', 'ADMIN'],
    });
    if (input.lamaIdleBulan > 3) {
      await notify(tx, {
        type: 'URGENT',
        title: 'Material Idle > 3 Bulan Ditambahkan',
        message: `${kodeMaterial} – ${material.namaMaterial} telah idle ${formatAngka(input.lamaIdleBulan)} bulan (${formatRupiah(input.nilaiEstimasi)}). Mohon segera diproses.`,
        materialId: material.id,
        targetRoles: ALL_ROLES,
      });
    }
    return material;
  });
}

export async function deleteMaterial(actor: User, id: string) {
  return prisma.$transaction(async (tx) => {
    const m = await tx.material.findFirst({ where: { id, deletedAt: null } });
    if (!m) throw new HttpError(404, 'Material tidak ditemukan');
    await tx.material.update({ where: { id }, data: { deletedAt: new Date() } });
    await logActivity(tx, actor, {
      actionType: 'HAPUS_MATERIAL',
      activity: 'Penghapusan Data Material',
      material: m,
      statusSebelum: m.status as Status,
      catatan: 'Dihapus dari daftar aktif (soft delete)',
    });
  });
}

export const materialDetailInclude = {
  category: true,
  location: true,
  inputBy: { select: { id: true, name: true, nip: true, role: true } },
  validatedBy: { select: { id: true, name: true, nip: true, role: true } },
  decidedBy: { select: { id: true, name: true, nip: true, role: true } },
  executedBy: { select: { id: true, name: true, nip: true, role: true } },
  files: { orderBy: { createdAt: 'asc' } },
  timeline: { orderBy: { order: 'asc' } },
} satisfies Prisma.MaterialInclude;
