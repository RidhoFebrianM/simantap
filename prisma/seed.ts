// Seed master data + 4 akun (PRD §8.1). Idempoten: aman dijalankan ulang.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const SK = 'SK.0024.K/UBP-KPR/2026';

const locations = [
  { code: 'TKSM-BLR', name: 'Area Boiler', unit: 'PLTU Tanjung Kasam' },
  { code: 'TKSM-TRB', name: 'Turbine Hall', unit: 'PLTU Tanjung Kasam' },
  { code: 'ARJ-ENG', name: 'Engine Room', unit: 'PLTD Air Raja' },
  { code: 'BLOI-SWG', name: 'Switchgear Yard', unit: 'PLTD Baloi' },
  { code: 'GDG-STB', name: 'Gudang Sentral Logistik Batu Hitam', unit: 'UBP Kepri Logistik Sentral' },
  { code: 'WTP-TKSM', name: 'Water Treatment Plant', unit: 'PLTU Tanjung Kasam' },
];

const categories = [
  { code: 'MEK', name: 'Mekanikal & Rotating Equipment' },
  { code: 'ELK', name: 'Elektrikal & Switchgear' },
  { code: 'INS', name: 'Instrumentasi & Kontrol (I&C)' },
  { code: 'PVF', name: 'Piping, Valve & Fittings' },
  { code: 'CSF', name: 'Consumable & Filter' },
  { code: 'CHM', name: 'Bahan Kimia & Pelumas' },
];

const users = [
  { role: 'OPERATOR', name: 'Operator Pemeliharaan', nip: '9000000001', email: 'operator@example.com', bidang: 'Pemeliharaan', position: 'Supervisor Pemeliharaan', skRole: 'Anggota Tim Teknis' },
  { role: 'AKUNTANSI', name: 'Officer Akuntansi', nip: '9000000002', email: 'akuntansi@example.com', bidang: 'Keuangan & Akuntansi', position: 'Officer Akuntansi', skRole: 'Sekretaris Tim' },
  { role: 'MANAJEMEN', name: 'Senior Manager', nip: '9000000003', email: 'manajemen@example.com', bidang: 'Manajemen Unit', position: 'Senior Manager', skRole: 'Ketua Tim' },
  { role: 'ADMIN', name: 'Administrator', nip: '9000000004', email: 'admin@example.com', bidang: 'Sistem Informasi & IT', position: 'Officer IT', skRole: 'Sekretariat IT & Tata Usaha' },
];

async function main() {
  const password = process.env.SEED_DEFAULT_PASSWORD;
  if (!password || password.length < 8) throw new Error('SEED_DEFAULT_PASSWORD di .env wajib diisi (min. 8 karakter)');
  const passwordHash = await bcrypt.hash(password, 12);

  for (const l of locations) {
    if (!(await prisma.location.findFirst({ where: { code: l.code } }))) await prisma.location.create({ data: l });
  }
  for (const c of categories) {
    if (!(await prisma.category.findFirst({ where: { code: c.code } }))) await prisma.category.create({ data: c });
  }
  for (const u of users) {
    // update kosong: akun yang sudah ada (dan password-nya) tidak ditimpa.
    await prisma.user.upsert({ where: { email: u.email }, update: {}, create: { ...u, skNomor: SK, passwordHash } });
  }
  console.log(`Seed selesai: ${locations.length} lokasi, ${categories.length} kategori, ${users.length} akun.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
