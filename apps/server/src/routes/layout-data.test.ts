import { describe, expect, it } from 'vitest';
import { prisma } from '../lib/prisma';
import { loginAs } from '../test/helpers';

async function makeMaterial(inputById: string, data: { status: string; lamaIdleBulan: number; nilaiEstimasi: number; kode: string }) {
  const category = (await prisma.category.findFirst()) ?? (await prisma.category.create({ data: { name: 'Uji' } }));
  return prisma.material.create({
    data: {
      kodeMaterial: data.kode,
      namaMaterial: `Material ${data.kode}`,
      categoryId: category.id,
      bidang: 'OPERASI',
      lokasiLainnya: 'Dermaga Uji',
      jumlah: 1,
      satuan: 'Unit',
      kondisi: 'RUSAK_BERAT',
      tanggalInventarisasi: new Date(),
      lamaIdleBulan: data.lamaIdleBulan,
      nilaiEstimasi: data.nilaiEstimasi,
      klasifikasiAwal: 'ASET_TETAP',
      alasanIdle: 'Uji',
      deskripsiKondisi: 'Uji',
      status: data.status,
      inputById,
    },
  });
}

describe('data layout', () => {
  it('ringkasan: badge & banner urgent mengikuti BR-01, abaikan soft delete', async () => {
    const { agent, user } = await loginAs('AKUNTANSI');
    const before = (await agent.get('/api/dashboard/summary')).body;
    const tag = Date.now();
    await makeMaterial(user.id, { kode: `U1-${tag}`, status: 'MENUNGGU_VALIDASI_AKUNTANSI', lamaIdleBulan: 4, nilaiEstimasi: 1_000_000 });
    await makeMaterial(user.id, { kode: `U2-${tag}`, status: 'MENUNGGU_APPROVAL', lamaIdleBulan: 3, nilaiEstimasi: 5 });
    await makeMaterial(user.id, { kode: `U3-${tag}`, status: 'DITOLAK', lamaIdleBulan: 12, nilaiEstimasi: 5 });
    const del = await makeMaterial(user.id, { kode: `U4-${tag}`, status: 'MENUNGGU_APPROVAL', lamaIdleBulan: 9, nilaiEstimasi: 5 });
    await prisma.material.update({ where: { id: del.id }, data: { deletedAt: new Date() } });

    const s = (await agent.get('/api/dashboard/summary')).body;
    expect(s.counts.validasi - before.counts.validasi).toBe(1);
    expect(s.counts.approval - before.counts.approval).toBe(1);
    expect(s.urgent.count - before.urgent.count).toBe(1);
    expect(s.urgent.totalNilai - before.urgent.totalNilai).toBe(1_000_000);
    expect(s.urgent.items.length).toBeLessThanOrEqual(4);
  });

  it('pencarian material: kode/nama/lokasi, tanpa yang terhapus', async () => {
    const { agent, user } = await loginAs('OPERATOR');
    const tag = `CARI${Date.now()}`;
    await makeMaterial(user.id, { kode: `${tag}-A`, status: 'MENUNGGU_APPROVAL', lamaIdleBulan: 1, nilaiEstimasi: 1 });
    const r = await agent.get('/api/materials').query({ q: tag.toLowerCase(), pageSize: 8 });
    expect(r.status).toBe(200);
    expect(r.body.items.map((m: { kodeMaterial: string }) => m.kodeMaterial)).toEqual([`${tag}-A`]);
    expect((await agent.get('/api/materials').query({ q: 'tidak-ada-xyz' })).body.total).toBe(0);
  });

  it('TC-13: status baca notifikasi per pengguna, sesuai peran target', async () => {
    const a = await loginAs('AKUNTANSI');
    const b = await loginAs('AKUNTANSI');
    const op = await loginAs('OPERATOR');
    const n = await prisma.notification.create({
      data: { title: 'Uji', message: 'Pesan uji', type: 'INFO', targetRoles: JSON.stringify(['AKUNTANSI', 'ADMIN']) },
    });
    // Cek notifikasi ini saja: file test lain berjalan paralel dan ikut membuat notifikasi.
    const readAtOf = async (agent: typeof a.agent) =>
      (await agent.get('/api/notifications?limit=200')).body.items.find((x: { id: string }) => x.id === n.id)?.readAt;

    expect((await a.agent.post(`/api/notifications/${n.id}/read`)).status).toBe(200);
    expect(await readAtOf(a.agent)).not.toBeNull();
    expect(await readAtOf(b.agent)).toBeNull();

    // Peran di luar target tidak melihat & tidak bisa menandai.
    expect((await op.agent.get('/api/notifications')).body.items.some((x: { id: string }) => x.id === n.id)).toBe(false);
    expect((await op.agent.post(`/api/notifications/${n.id}/read`)).status).toBe(404);

    await b.agent.post('/api/notifications/read-all');
    expect(await readAtOf(b.agent)).not.toBeNull();
  });

  it('sync version berubah saat data berubah', async () => {
    const { agent } = await loginAs('ADMIN');
    const v1 = (await agent.get('/api/sync/version')).body.version;
    await prisma.notification.create({ data: { title: 'x', message: 'x', type: 'INFO', targetRoles: '["ADMIN"]' } });
    const v2 = (await agent.get('/api/sync/version')).body.version;
    expect(v2).not.toBe(v1);
  });
});
