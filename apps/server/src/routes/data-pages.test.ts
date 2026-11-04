import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../lib/prisma';
import { inputMaterial, loginAs } from '../test/helpers';

type Agent = Awaited<ReturnType<typeof loginAs>>['agent'];
let admin: Agent, akuntansi: Agent, operator: Agent;
const TAG = `F${Date.now()}`;
const ids: Record<string, string> = {};

beforeAll(async () => {
  [admin, akuntansi, operator] = (await Promise.all((['ADMIN', 'AKUNTANSI', 'OPERATOR'] as const).map((r) => loginAs(r)))).map((x) => x.agent);
  ids.a = (await inputMaterial({ namaMaterial: `${TAG} Alpha`, bidang: 'OPERASI', lamaIdleBulan: '0.5', nilaiEstimasi: '300', klasifikasiAwal: 'ASET_TETAP', kondisi: 'BAIK', tanggalInventarisasi: '2026-02-01' })).id;
  ids.b = (await inputMaterial({ namaMaterial: `${TAG} Bravo`, bidang: 'PEMELIHARAAN', lamaIdleBulan: '2', nilaiEstimasi: '100', klasifikasiAwal: 'BELUM_DITENTUKAN', tanggalInventarisasi: '2026-03-15' })).id;
  ids.c = (await inputMaterial({ namaMaterial: `${TAG} Charlie`, bidang: 'OPERASI', lamaIdleBulan: '6', nilaiEstimasi: '200', klasifikasiAwal: 'ASET_TETAP', tanggalInventarisasi: '2026-04-20' })).id;
  // Bravo divalidasi sebagai INVENTORY → klasifikasi efektif berubah.
  await akuntansi.post(`/api/materials/${ids.b}/validate`).send({ klasifikasiFinal: 'INVENTORY', catatanAkuntansi: 'ok' });
});

const list = async (query: Record<string, string>) => {
  const r = await admin.get('/api/materials').query({ q: TAG, ...query });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body as { items: { id: string; namaMaterial: string }[]; total: number; totalNilai: number };
};
const names = (b: { items: { namaMaterial: string }[] }) => b.items.map((m) => m.namaMaterial.replace(`${TAG} `, ''));

describe('GET /materials — filter, sort, paginasi (FR-DB-02/03/05)', () => {
  it('filter bidang, kondisi, status', async () => {
    expect(names(await list({ bidang: 'OPERASI', sort: 'namaMaterial' }))).toEqual(['Alpha', 'Charlie']);
    expect(names(await list({ kondisi: 'BAIK' }))).toEqual(['Alpha']);
    expect(names(await list({ status: 'MENUNGGU_APPROVAL' }))).toEqual(['Bravo']);
    expect((await list({ status: 'MENUNGGU_APPROVAL,MENUNGGU_VALIDASI_AKUNTANSI' })).total).toBe(3);
  });
  it('klasifikasi efektif (final ?? awal)', async () => {
    expect(names(await list({ klasifikasi: 'INVENTORY' }))).toEqual(['Bravo']);
    expect(names(await list({ klasifikasi: 'ASET_TETAP', sort: 'namaMaterial' }))).toEqual(['Alpha', 'Charlie']);
    expect((await list({ klasifikasi: 'BELUM_DITENTUKAN' })).total).toBe(0);
  });
  it('umur idle & urgent', async () => {
    expect(names(await list({ idle: 'fresh' }))).toEqual(['Alpha']);
    expect(names(await list({ idle: 'medium' }))).toEqual(['Bravo']);
    expect(names(await list({ idle: 'urgent' }))).toEqual(['Charlie']);
    expect(names(await list({ urgent: '1' }))).toEqual(['Charlie']);
  });
  it('rentang tanggal inventarisasi (inklusif)', async () => {
    expect(names(await list({ from: '2026-03-15', to: '2026-04-20', sort: 'tanggalInventarisasi' }))).toEqual(['Bravo', 'Charlie']);
  });
  it('sort nilai + total nilai + paginasi', async () => {
    const b = await list({ sort: 'nilaiEstimasi', order: 'desc' });
    expect(names(b)).toEqual(['Alpha', 'Charlie', 'Bravo']);
    expect(b.totalNilai).toBe(600);
    const p2 = await list({ sort: 'nilaiEstimasi', pageSize: '2', page: '2' });
    expect(names(p2)).toEqual(['Alpha']);
    expect(p2.total).toBe(3);
  });
  it('parameter tidak valid → 400', async () => {
    for (const q of [{ bidang: 'X' }, { sort: 'passwordHash' }, { idle: 'lama' }, { from: '15-03-2026' }, { status: 'A,B' }]) {
      expect((await admin.get('/api/materials').query(q)).status, JSON.stringify(q)).toBe(400);
    }
  });
});

describe('dashboard summary', () => {
  it('angka KPI konsisten dengan daftar material', async () => {
    const s = (await operator.get('/api/dashboard/summary')).body;
    const all = (await admin.get('/api/materials').query({ all: '1' })).body;
    expect(s.summary.total).toBe(all.total);
    expect(s.summary.totalNilai).toBe(all.totalNilai);
    const urgent = (await admin.get('/api/materials').query({ urgent: '1', all: '1' })).body;
    expect(s.summary.urgent).toBe(urgent.total);
    expect(s.counts.urgent).toBe(urgent.total);
    expect(s.latest.length).toBeLessThanOrEqual(7);
  });
});

describe('DELETE /materials/:id (D-14, TC-12)', () => {
  it('non-ADMIN → 403; ADMIN → hilang dari daftar, tetap di audit log', async () => {
    const m = await inputMaterial({ namaMaterial: `${TAG} Hapus` });
    expect((await operator.delete(`/api/materials/${m.id}`)).status).toBe(403);
    expect((await akuntansi.delete(`/api/materials/${m.id}`)).status).toBe(403);
    expect((await admin.delete(`/api/materials/${m.id}`)).status).toBe(200);
    expect(names(await list({}))).not.toContain('Hapus');
    expect((await admin.get(`/api/materials/${m.id}`)).status).toBe(404);
    expect((await admin.delete(`/api/materials/${m.id}`)).status).toBe(404);
    const logs = (await admin.get('/api/activity-logs').query({ q: m.kodeMaterial })).body.items;
    expect(logs.map((l: { actionType: string }) => l.actionType)).toEqual(['HAPUS_MATERIAL', 'INPUT_MATERIAL']);
    expect(await prisma.material.findUnique({ where: { id: m.id } })).not.toBeNull(); // soft delete
  });
});

describe('GET /activity-logs (FR-LOG-02/03/06)', () => {
  it('filter peran & jenis aksi, paginasi 25, tanpa endpoint ubah/hapus', async () => {
    const r = await operator.get('/api/activity-logs').query({ actionType: 'VALIDASI_AKUNTANSI' });
    expect(r.status).toBe(200);
    expect(r.body.pageSize).toBe(25);
    expect(r.body.items.every((l: { actionType: string }) => l.actionType === 'VALIDASI_AKUNTANSI')).toBe(true);
    const byRole = (await operator.get('/api/activity-logs').query({ role: 'AKUNTANSI' })).body.items;
    expect(byRole.every((l: { userRole: string }) => l.userRole === 'AKUNTANSI')).toBe(true);
    expect((await operator.get('/api/activity-logs').query({ role: 'BOS' })).status).toBe(400);
    const id = r.body.items[0].id;
    expect((await admin.delete(`/api/activity-logs/${id}`)).status).toBe(404);
    expect((await admin.patch(`/api/activity-logs/${id}`).send({})).status).toBe(404);
  });
});
