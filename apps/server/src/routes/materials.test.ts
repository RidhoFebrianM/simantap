import { existsSync, readdirSync } from 'node:fs';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { env } from '../env';
import { prisma } from '../lib/prisma';
import { loginAs } from '../test/helpers';

// PNG 1×1 & PDF minimal sebagai lampiran uji.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const PDF = Buffer.from('%PDF-1.4\n%%EOF\n');

let categoryId = '';
let locationId = '';
beforeAll(async () => {
  categoryId = (await prisma.category.create({ data: { code: 'MEK', name: 'Mekanikal' } })).id;
  locationId = (await prisma.location.create({ data: { code: 'TKSM-BLR', name: 'Area Boiler', unit: 'PLTU Tanjung Kasam' } })).id;
});

const fields = (over: Record<string, string> = {}) => ({
  kodeMaterial: 'MTR-2026-001',
  namaMaterial: 'Pompa Sirkulasi Air Pendingin',
  categoryId,
  bidang: 'PEMELIHARAAN',
  locationId,
  jumlah: '2',
  satuan: 'Unit',
  kondisi: 'RUSAK_BERAT',
  tanggalInventarisasi: '2026-01-15',
  lamaIdleBulan: '4',
  nilaiEstimasi: '125000000',
  klasifikasiAwal: 'ASET_TETAP',
  alasanIdle: 'Bearing aus, menunggu penggantian unit',
  catatanOperator: 'Disimpan di gudang sementara',
  ...over,
});

type Agent = Awaited<ReturnType<typeof loginAs>>['agent'];
function post(agent: Agent, over: Record<string, string> = {}, attach: { foto?: boolean; dokumen?: boolean; fotoName?: string; fotoType?: string; fotoBuf?: Buffer } = { foto: true }) {
  let r = agent.post('/api/materials');
  for (const [k, v] of Object.entries(fields(over))) r = r.field(k, v);
  if (attach.foto) r = r.attach('foto', attach.fotoBuf ?? PNG, { filename: attach.fotoName ?? 'foto.png', contentType: attach.fotoType ?? 'image/png' });
  if (attach.dokumen) r = r.attach('dokumen', PDF, { filename: 'BA-001.pdf', contentType: 'application/pdf' });
  return r;
}

const uploadCount = () => (existsSync(env.uploadDir) ? readdirSync(env.uploadDir).length : 0);

describe('POST /api/materials', () => {
  it('TC-02: tanpa foto → 400 pesan foto, tidak ada file tersisa', async () => {
    const { agent } = await loginAs('OPERATOR');
    const r = await post(agent, {}, {});
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/^Foto material wajib diunggah/);
    expect(r.body.fields[0].path).toBe('foto');
  });

  it('TC-03: idle 4 bulan → status, timeline, 2 notifikasi, 1 log, urgent', async () => {
    const { agent, user } = await loginAs('OPERATOR');
    const r = await post(agent, {}, { foto: true, dokumen: true });
    expect(r.status).toBe(201);
    const m = r.body;
    expect(m.status).toBe('MENUNGGU_VALIDASI_AKUNTANSI');
    expect(m.kodeMaterial).toMatch(/^MTR-\d{4}-\d{3,}$/);
    expect(m.inputBy.id).toBe(user.id);
    expect(m.nilaiEstimasi).toBe(125000000);
    expect(m.timeline.map((t: { status: string }) => t.status)).toEqual(['COMPLETED', 'COMPLETED', 'IN_PROGRESS', 'PENDING', 'PENDING', 'PENDING']);
    expect(m.timeline[0].notes).toContain('Area Boiler');
    expect(m.files.map((f: { kind: string }) => f.kind).sort()).toEqual(['DOKUMEN', 'FOTO_UTAMA']);

    const notifs = await prisma.notification.findMany({ where: { materialId: m.id } });
    expect(notifs.map((n) => n.type).sort()).toEqual(['INFO', 'URGENT']);
    expect(JSON.parse(notifs.find((n) => n.type === 'INFO')!.targetRoles)).toEqual(['AKUNTANSI', 'ADMIN']);
    const logs = await prisma.activityLog.findMany({ where: { materialId: m.id } });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ actionType: 'INPUT_MATERIAL', userId: user.id, statusSesudah: 'MENUNGGU_VALIDASI_AKUNTANSI' });

    const s = (await agent.get('/api/dashboard/summary')).body;
    expect(s.urgent.items.some((x: { id: string }) => x.id === m.id) || s.urgent.count > 4).toBe(true);

    // File tersaji lewat endpoint terautentikasi.
    const foto = m.files.find((f: { kind: string }) => f.kind === 'FOTO_UTAMA');
    const got = await agent.get(`/api/files/${foto.id}`);
    expect(got.status).toBe(200);
    expect(got.headers['content-type']).toBe('image/png');
    expect((await request((await import('../test/helpers')).app).get(`/api/files/${foto.id}`)).status).toBe(401);
  });

  it('idle ≤ 3 bulan → hanya notifikasi INFO', async () => {
    const { agent } = await loginAs('ADMIN');
    const r = await post(agent, { lamaIdleBulan: '3' });
    expect(r.status).toBe(201);
    expect(await prisma.notification.count({ where: { materialId: r.body.id } })).toBe(1);
  });

  it('TC-11: dua penyimpanan bersamaan → kode berbeda', async () => {
    const { agent } = await loginAs('OPERATOR');
    const [a, b] = await Promise.all([post(agent), post(agent)]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.kodeMaterial).not.toBe(b.body.kodeMaterial);
  });

  it('kode kustom: dipakai apa adanya; duplikat → 409', async () => {
    const { agent } = await loginAs('OPERATOR');
    const kode = `PLTU-X-${Date.now()}`;
    const r1 = await post(agent, { kodeMaterial: kode });
    expect(r1.body.kodeMaterial).toBe(kode);
    const before = uploadCount();
    const r2 = await post(agent, { kodeMaterial: kode });
    expect(r2.status).toBe(409);
    expect(uploadCount()).toBe(before); // foto request gagal dihapus
  });

  it('next-code: saran berikutnya belum terpakai', async () => {
    const { agent } = await loginAs('OPERATOR');
    const { kode } = (await agent.get('/api/materials/next-code')).body;
    expect(kode).toMatch(/^MTR-\d{4}-\d{3,}$/);
    expect(await prisma.material.findUnique({ where: { kodeMaterial: kode } })).toBeNull();
  });

  it('peran AKUNTANSI/MANAJEMEN → 403', async () => {
    for (const role of ['AKUNTANSI', 'MANAJEMEN'] as const) {
      const { agent } = await loginAs(role);
      expect((await post(agent)).status).toBe(403);
      expect((await agent.get('/api/materials/next-code')).status).toBe(403);
    }
  });

  it('validasi: field wajib, tanggal masa depan, kategori tak dikenal → 400 tanpa sisa file', async () => {
    const { agent } = await loginAs('OPERATOR');
    const before = uploadCount();
    const cases: Record<string, string>[] = [{ namaMaterial: '' }, { tanggalInventarisasi: '2999-01-01' }, { jumlah: '0' }, { categoryId: 'tidak-ada' }, { lamaIdleBulan: '1.3' }];
    for (const over of cases) {
      const r = await post(agent, over);
      expect(r.status, JSON.stringify(over)).toBe(400);
    }
    expect(uploadCount()).toBe(before);
  });

  it('file: tipe salah & melebihi batas → 400', async () => {
    const { agent } = await loginAs('OPERATOR');
    const bad = await post(agent, {}, { foto: true, fotoName: 'x.html', fotoType: 'text/html', fotoBuf: Buffer.from('<script>') });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toMatch(/JPG, PNG, atau WebP/);
    const mismatch = await post(agent, {}, { foto: true, fotoName: 'x.html', fotoType: 'image/png' });
    expect(mismatch.status).toBe(400);
    const big = await post(agent, {}, { foto: true, fotoBuf: Buffer.alloc(1024 * 1024 + 1) });
    expect(big.status).toBe(400);
    expect(big.body.error).toMatch(/maksimal 1 MB/);
  });

  it('GET /materials/:id → detail; tidak ada → 404', async () => {
    const { agent } = await loginAs('MANAJEMEN');
    const op = await loginAs('OPERATOR');
    const m = (await post(op.agent)).body;
    const r = await agent.get(`/api/materials/${m.id}`);
    expect(r.status).toBe(200);
    expect(r.body.timeline).toHaveLength(6);
    expect((await agent.get('/api/materials/tidak-ada')).status).toBe(404);
  });
});
