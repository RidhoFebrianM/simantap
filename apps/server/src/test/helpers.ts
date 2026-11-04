import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import type { Role } from '@simantap/shared';
import { createApp } from '../app';
import { prisma } from '../lib/prisma';

export const app = createApp();
export const PASSWORD = 'password-uji-123';
const hash = bcrypt.hashSync(PASSWORD, 4);

// Setiap test membuat pengguna unik supaya file test tidak saling mengganggu.
export async function createUser(role: Role, opts: { mustChangePassword?: boolean; isActive?: boolean } = {}) {
  const id = randomUUID().slice(0, 8);
  return prisma.user.create({
    data: {
      role,
      name: `Uji ${role} ${id}`,
      nip: `T${id}`,
      email: `uji-${id}@example.com`,
      passwordHash: hash,
      mustChangePassword: opts.mustChangePassword ?? false,
      isActive: opts.isActive ?? true,
    },
  });
}

export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

// Material baru lewat API (alur nyata), sebagai OPERATOR baru. Mengembalikan detail material.
export async function inputMaterial(over: Record<string, string> = {}) {
  const category = (await prisma.category.findFirst()) ?? (await prisma.category.create({ data: { name: 'Uji' } }));
  const { agent } = await loginAs('OPERATOR');
  const fields: Record<string, string> = {
    kodeMaterial: 'MTR-2026-001',
    namaMaterial: 'Material Uji Alur',
    categoryId: category.id,
    bidang: 'OPERASI',
    lokasiLainnya: 'Dermaga',
    jumlah: '1',
    satuan: 'Unit',
    kondisi: 'RUSAK_BERAT',
    tanggalInventarisasi: '2026-01-10',
    lamaIdleBulan: '4',
    nilaiEstimasi: '1000000',
    klasifikasiAwal: 'BELUM_DITENTUKAN',
    alasanIdle: 'Uji alur',
    ...over,
  };
  let r = agent.post('/api/materials');
  for (const [k, v] of Object.entries(fields)) r = r.field(k, v);
  const res = await r.attach('foto', PNG, { filename: 'f.png', contentType: 'image/png' });
  if (res.status !== 201) throw new Error(`input material gagal: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body as { id: string; kodeMaterial: string };
}

// Agent supertest yang menyimpan cookie sesi.
export async function loginAs(role: Role, opts?: Parameters<typeof createUser>[1]) {
  const user = await createUser(role, opts);
  const agent = request.agent(app);
  const r = await agent.post('/api/auth/login').send({ identifier: user.email, password: PASSWORD });
  if (r.status !== 200) throw new Error(`login gagal: ${r.status} ${JSON.stringify(r.body)}`);
  return { agent, user };
}
