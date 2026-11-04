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

// Agent supertest yang menyimpan cookie sesi.
export async function loginAs(role: Role, opts?: Parameters<typeof createUser>[1]) {
  const user = await createUser(role, opts);
  const agent = request.agent(app);
  const r = await agent.post('/api/auth/login').send({ identifier: user.email, password: PASSWORD });
  if (r.status !== 200) throw new Error(`login gagal: ${r.status} ${JSON.stringify(r.body)}`);
  return { agent, user };
}
