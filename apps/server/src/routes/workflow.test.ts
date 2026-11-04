import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../lib/prisma';
import { inputMaterial, loginAs } from '../test/helpers';

type Agent = Awaited<ReturnType<typeof loginAs>>['agent'];
let akuntansi: Agent, manajemen: Agent, admin: Agent, operator: Agent;

beforeAll(async () => {
  [akuntansi, manajemen, admin, operator] = (await Promise.all((['AKUNTANSI', 'MANAJEMEN', 'ADMIN', 'OPERATOR'] as const).map((r) => loginAs(r)))).map((x) => x.agent);
});

const tl = async (id: string) => (await prisma.timelineStep.findMany({ where: { materialId: id }, orderBy: { order: 'asc' } })).map((s) => s.status);
const validate = (id: string, body: object = { klasifikasiFinal: 'ASET_TETAP', catatanAkuntansi: 'Sesuai telaah' }) => akuntansi.post(`/api/materials/${id}/validate`).send(body);

describe('alur validasi → approval → eksekusi', () => {
  it('TC-04: OPERATOR memanggil validate → 403; peran lain pada aksi lain → 403', async () => {
    const m = await inputMaterial();
    expect((await operator.post(`/api/materials/${m.id}/validate`).send({ klasifikasiFinal: 'ASET_TETAP', catatanAkuntansi: 'x' })).status).toBe(403);
    expect((await manajemen.post(`/api/materials/${m.id}/validate`).send({ klasifikasiFinal: 'ASET_TETAP', catatanAkuntansi: 'x' })).status).toBe(403);
    expect((await akuntansi.post(`/api/materials/${m.id}/approve`).send({})).status).toBe(403);
    expect((await operator.post(`/api/materials/${m.id}/execute`).send({ nomorSurat: 'x' })).status).toBe(403);
    expect((await manajemen.post(`/api/materials/${m.id}/execute`).send({ nomorSurat: 'x' })).status).toBe(403);
  });

  it('TC-05: validasi tanpa catatan → 400; klasifikasi BELUM_DITENTUKAN → 400', async () => {
    const m = await inputMaterial();
    expect((await validate(m.id, { klasifikasiFinal: 'ASET_TETAP', catatanAkuntansi: ' ' })).status).toBe(400);
    expect((await validate(m.id, { klasifikasiFinal: 'BELUM_DITENTUKAN', catatanAkuntansi: 'x' })).status).toBe(400);
  });

  it('TC-06: INVENTORY tanpa tindakan → default tindakan, status MENUNGGU_APPROVAL, timeline & notifikasi', async () => {
    const m = await inputMaterial();
    const r = await validate(m.id, { klasifikasiFinal: 'INVENTORY', catatanAkuntansi: 'Masih bisa dipakai unit lain' });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('MENUNGGU_APPROVAL');
    expect(r.body.tindakanEksekusi).toBe('Penyesuaian Stock Persediaan / Buffer Stock Gudang Sentral');
    expect(r.body.validatedBy.role).toBe('AKUNTANSI');
    expect(await tl(m.id)).toEqual(['COMPLETED', 'COMPLETED', 'COMPLETED', 'IN_PROGRESS', 'PENDING', 'PENDING']);
    const step3 = await prisma.timelineStep.findFirst({ where: { materialId: m.id, stepCode: 'TL-3' } });
    expect(step3!.notes).toBe('Klasifikasi Final: Inventory. Masih bisa dipakai unit lain');
    const n = await prisma.notification.findFirst({ where: { materialId: m.id, title: 'Usulan Baru Siap Direview Manajemen' } });
    expect(JSON.parse(n!.targetRoles)).toEqual(['MANAJEMEN', 'ADMIN']);
    expect(await prisma.activityLog.count({ where: { materialId: m.id, actionType: 'VALIDASI_AKUNTANSI', statusSebelum: 'MENUNGGU_VALIDASI_AKUNTANSI', statusSesudah: 'MENUNGGU_APPROVAL' } })).toBe(1);
    // Validasi kedua → 409
    expect((await validate(m.id)).status).toBe(409);
  });

  it('TC-07 & TC-08: tolak tanpa alasan → 400; dengan alasan → DITOLAK, TL-4 REJECTED, WARNING, tidak urgent lagi', async () => {
    const m = await inputMaterial({ lamaIdleBulan: '8' });
    await validate(m.id);
    expect((await manajemen.post(`/api/materials/${m.id}/reject`).send({ alasanPenolakan: '' })).status).toBe(400);
    const r = await manajemen.post(`/api/materials/${m.id}/reject`).send({ alasanPenolakan: 'Masih dapat diperbaiki' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'DITOLAK', decision: 'REJECTED', alasanPenolakan: 'Masih dapat diperbaiki' });
    expect(await tl(m.id)).toEqual(['COMPLETED', 'COMPLETED', 'COMPLETED', 'REJECTED', 'PENDING', 'PENDING']);
    const n = await prisma.notification.findFirst({ where: { materialId: m.id, type: 'WARNING' } });
    expect(n!.message).toContain('Masih dapat diperbaiki');
    const s = (await admin.get('/api/dashboard/summary')).body;
    expect(s.urgent.items.some((x: { id: string }) => x.id === m.id)).toBe(false);
    // Status final: tidak bisa disetujui/dieksekusi
    expect((await manajemen.post(`/api/materials/${m.id}/approve`).send({})).status).toBe(409);
  });

  it('TC-09: approve material yang masih MENUNGGU_VALIDASI → 409', async () => {
    const m = await inputMaterial();
    const r = await manajemen.post(`/api/materials/${m.id}/approve`).send({});
    expect(r.status).toBe(409);
    expect(r.body.error).toContain('Menunggu Validasi Akuntansi');
  });

  it('TC-10: approve → eksekusi dengan nomor BA → SELESAI, TL-5 & TL-6 COMPLETED', async () => {
    const m = await inputMaterial();
    await validate(m.id);
    const ap = await manajemen.post(`/api/materials/${m.id}/approve`).send({ catatanManajemen: 'Lanjutkan' });
    expect(ap.body.status).toBe('DISETUJUI');
    expect(await tl(m.id)).toEqual(['COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'IN_PROGRESS', 'PENDING']);
    expect((await akuntansi.post(`/api/materials/${m.id}/execute`).send({ nomorSurat: '' })).status).toBe(400);
    const ex = await akuntansi.post(`/api/materials/${m.id}/execute`).send({ nomorSurat: 'BA-077/UBP-KPR/2026', catatan: 'Diserahkan ke gudang' });
    expect(ex.status).toBe(200);
    expect(ex.body).toMatchObject({ status: 'SELESAI', nomorSuratEksekusi: 'BA-077/UBP-KPR/2026' });
    expect(await tl(m.id)).toEqual(['COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED']);
    const tl6 = await prisma.timelineStep.findFirst({ where: { materialId: m.id, stepCode: 'TL-6' } });
    expect(tl6!.actorName).toBe('Sistem SIMANTAP');
    const logs = await prisma.activityLog.findMany({ where: { materialId: m.id }, orderBy: { timestamp: 'asc' } });
    expect(logs.map((l) => l.actionType)).toEqual(['INPUT_MATERIAL', 'VALIDASI_AKUNTANSI', 'APPROVAL_MANAJEMEN', 'EKSEKUSI_SELESAI']);
    const done = await prisma.notification.findFirst({ where: { materialId: m.id, title: 'Proses Material Selesai' } });
    expect(JSON.parse(done!.targetRoles)).toHaveLength(4);
    expect((await akuntansi.post(`/api/materials/${m.id}/execute`).send({ nomorSurat: 'lagi' })).status).toBe(409);
  });

  it('ADMIN boleh menyelesaikan eksekusi (Q-03)', async () => {
    const m = await inputMaterial();
    await validate(m.id);
    await manajemen.post(`/api/materials/${m.id}/approve`).send({});
    expect((await admin.post(`/api/materials/${m.id}/execute`).send({ nomorSurat: 'BA-1' })).status).toBe(200);
  });

  it('dua approve bersamaan → satu 200, satu 409', async () => {
    const m = await inputMaterial();
    await validate(m.id);
    const other = (await loginAs('MANAJEMEN')).agent;
    const rs = await Promise.all([manajemen.post(`/api/materials/${m.id}/approve`).send({}), other.post(`/api/materials/${m.id}/reject`).send({ alasanPenolakan: 'x' })]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.activityLog.count({ where: { materialId: m.id, actionType: { in: ['APPROVAL_MANAJEMEN', 'PENOLAKAN_MANAJEMEN'] } } })).toBe(1);
  });

  it('material terhapus (soft delete) → 404; filter status antrean', async () => {
    const m = await inputMaterial({ namaMaterial: 'Antrean Uji Filter' });
    const q = await akuntansi.get('/api/materials').query({ status: 'MENUNGGU_VALIDASI_AKUNTANSI', q: 'Antrean Uji Filter' });
    expect(q.body.items.map((x: { id: string }) => x.id)).toContain(m.id);
    expect(q.body.totalNilai).toBeGreaterThan(0);
    expect((await akuntansi.get('/api/materials').query({ status: 'NGAWUR' })).status).toBe(400);
    await prisma.material.update({ where: { id: m.id }, data: { deletedAt: new Date() } });
    expect((await validate(m.id)).status).toBe(404);
  });
});
