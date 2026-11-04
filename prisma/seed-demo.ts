// Data demo untuk pengujian (PRD §8.1): 12 material mencakup semua status, dibuat lewat service alur
// yang sama dengan aplikasi (timeline, log, notifikasi ikut terbentuk). Hanya berjalan bila belum ada material.
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { env } from '../apps/server/src/env';
import { prisma } from '../apps/server/src/lib/prisma';
import { createMaterial } from '../apps/server/src/services/materials';
import { approveMaterial, executeMaterial, rejectMaterial, validateMaterial } from '../apps/server/src/services/workflow';
import type { BidangMaterial, Klasifikasi, KlasifikasiFinal, Kondisi } from '@simantap/shared';

// PNG polos berwarna sebagai foto placeholder (tanpa aset pihak ketiga, FR-INV-04).
function placeholderPng([r, g, b]: [number, number, number]) {
  const w = 320, h = 240;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      const shade = 0.75 + (0.25 * (x + y)) / (w + h);
      raw[o] = r * shade; raw[o + 1] = g * shade; raw[o + 2] = b * shade;
    }
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf: Buffer) => { let c = 0xffffffff; for (const x of buf) c = table[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const td = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

type Stage = 'INPUT' | 'VALID' | 'APPROVED' | 'REJECTED' | 'DONE';
interface Demo {
  nama: string; kat: string; loc: string | null; lainnya?: string; bidang: BidangMaterial; kondisi: Kondisi; jumlah: number; satuan: string;
  idle: number; nilai: number; awal: Klasifikasi; final?: KlasifikasiFinal; aset?: string; hariLalu: number; alasan: string; stage: Stage; color: [number, number, number];
}

const DEMO: Demo[] = [
  { nama: 'Pompa Sirkulasi Air Pendingin Unit 2', kat: 'MEK', loc: 'TKSM-BLR', bidang: 'PEMELIHARAAN', kondisi: 'RUSAK_BERAT', jumlah: 1, satuan: 'Unit', idle: 5, nilai: 125_000_000, awal: 'ASET_TETAP', aset: '100045123', hariLalu: 150, alasan: 'Bearing aus, unit cadangan sudah terpasang', stage: 'INPUT', color: [37, 99, 235] },
  { nama: 'Filter Udara Engine Cummins (set)', kat: 'CSF', loc: 'ARJ-ENG', bidang: 'OPERASI', kondisi: 'TIDAK_LAYAK', jumlah: 24, satuan: 'Pcs', idle: 0.5, nilai: 3_600_000, awal: 'LIMBAH_SCRAP', hariLalu: 12, alasan: 'Filter bekas penggantian rutin', stage: 'INPUT', color: [217, 119, 6] },
  { nama: 'Kabel Power NYY 4x95 mm²', kat: 'ELK', loc: null, lainnya: 'Dermaga Bongkar PLTU Tanjung Kasam', bidang: 'PEMELIHARAAN', kondisi: 'RUSAK_RINGAN', jumlah: 120, satuan: 'Meter', idle: 2, nilai: 18_000_000, awal: 'BELUM_DITENTUKAN', hariLalu: 60, alasan: 'Sisa proyek penggantian feeder', stage: 'INPUT', color: [71, 85, 105] },
  { nama: 'Transmitter Tekanan Rosemount 3051', kat: 'INS', loc: 'TKSM-TRB', bidang: 'PEMELIHARAAN', kondisi: 'RUSAK_BERAT', jumlah: 3, satuan: 'Unit', idle: 7, nilai: 42_000_000, awal: 'ASET_TETAP', final: 'ASET_TETAP', aset: '100051877', hariLalu: 210, alasan: 'Sensor drift, tidak dapat dikalibrasi', stage: 'VALID', color: [124, 58, 237] },
  { nama: 'Gate Valve DN150 PN16', kat: 'PVF', loc: 'WTP-TKSM', bidang: 'OPERASI', kondisi: 'BAIK', jumlah: 6, satuan: 'Unit', idle: 3, nilai: 27_000_000, awal: 'INVENTORY', final: 'INVENTORY', hariLalu: 95, alasan: 'Kelebihan stok proyek WTP', stage: 'VALID', color: [13, 148, 136] },
  { nama: 'Circuit Breaker 20 kV (bekas)', kat: 'ELK', loc: 'BLOI-SWG', bidang: 'PEMELIHARAAN', kondisi: 'RUSAK_BERAT', jumlah: 2, satuan: 'Unit', idle: 4, nilai: 210_000_000, awal: 'ASET_TETAP', final: 'ASET_TETAP', aset: '100038412', hariLalu: 130, alasan: 'Diganti CB vakum baru', stage: 'APPROVED', color: [225, 29, 72] },
  { nama: 'Oli Pelumas Turbin (drum, kedaluwarsa)', kat: 'CHM', loc: 'GDG-STB', bidang: 'OPERASI', kondisi: 'TIDAK_LAYAK', jumlah: 8, satuan: 'Set', idle: 1.5, nilai: 9_600_000, awal: 'LIMBAH_SCRAP', final: 'LIMBAH_SCRAP', hariLalu: 45, alasan: 'Melewati masa simpan', stage: 'APPROVED', color: [161, 98, 7] },
  { nama: 'Impeller Pompa Feed Water', kat: 'MEK', loc: 'TKSM-BLR', bidang: 'PEMELIHARAAN', kondisi: 'RUSAK_RINGAN', jumlah: 1, satuan: 'Unit', idle: 9, nilai: 65_000_000, awal: 'ASET_TETAP', final: 'INVENTORY', hariLalu: 270, alasan: 'Cadangan lama, masih dapat direkondisi', stage: 'REJECTED', color: [30, 64, 175] },
  { nama: 'Pipa Baja Karbon 6 inch Sch 40', kat: 'PVF', loc: 'GDG-STB', bidang: 'OPERASI', kondisi: 'BAIK', jumlah: 40, satuan: 'Batang', idle: 6, nilai: 32_000_000, awal: 'INVENTORY', final: 'INVENTORY', hariLalu: 180, alasan: 'Sisa material overhaul', stage: 'DONE', color: [100, 116, 139] },
  { nama: 'Scrap Besi Bekas Overhaul Boiler', kat: 'MEK', loc: 'TKSM-BLR', bidang: 'PEMELIHARAAN', kondisi: 'TIDAK_LAYAK', jumlah: 3, satuan: 'Lot', idle: 10, nilai: 15_000_000, awal: 'LIMBAH_SCRAP', final: 'LIMBAH_SCRAP', hariLalu: 300, alasan: 'Potongan pipa & plat hasil overhaul', stage: 'DONE', color: [120, 53, 15] },
  { nama: 'Panel Kontrol Lama Unit 1', kat: 'INS', loc: 'TKSM-TRB', bidang: 'OPERASI', kondisi: 'RUSAK_BERAT', jumlah: 1, satuan: 'Unit', idle: 12, nilai: 85_000_000, awal: 'ASET_TETAP', final: 'ASET_TETAP', aset: '100022905', hariLalu: 365, alasan: 'Diganti sistem DCS baru', stage: 'DONE', color: [55, 65, 81] },
  { nama: 'Resin Penukar Ion (karung)', kat: 'CHM', loc: 'WTP-TKSM', bidang: 'OPERASI', kondisi: 'RUSAK_RINGAN', jumlah: 15, satuan: 'Kg', idle: 3.5, nilai: 7_500_000, awal: 'BELUM_DITENTUKAN', hariLalu: 110, alasan: 'Kapasitas tukar menurun', stage: 'INPUT', color: [5, 150, 105] },
];

async function main() {
  if ((await prisma.material.count()) > 0) {
    console.log('Database sudah berisi material; seed:demo dilewati (hanya untuk database kosong).');
    return;
  }
  const byEmail = async (email: string) => {
    const u = await prisma.user.findUnique({ where: { email } });
    if (!u) throw new Error(`Akun ${email} tidak ada. Jalankan "npm run db:seed" dulu.`);
    return u;
  };
  const [operator, akuntansi, manajemen, admin] = await Promise.all(
    ['operator@example.com', 'akuntansi@example.com', 'manajemen@example.com', 'admin@example.com'].map(byEmail),
  );
  const cats = new Map((await prisma.category.findMany()).map((c) => [c.code, c.id]));
  const locs = new Map((await prisma.location.findMany()).map((l) => [l.code, l.id]));
  mkdirSync(env.uploadDir, { recursive: true });

  for (const [i, d] of DEMO.entries()) {
    const file = `${randomUUID()}.png`;
    const png = placeholderPng(d.color);
    writeFileSync(resolve(env.uploadDir, file), png);
    const tgl = new Date(Date.now() - d.hariLalu * 86_400_000).toISOString().slice(0, 10);
    const m = await createMaterial(
      i % 4 === 3 ? admin : operator,
      {
        kodeMaterial: 'MTR-0000-0', namaMaterial: d.nama, nomorAset: d.aset ?? null, categoryId: cats.get(d.kat)!, bidang: d.bidang,
        locationId: d.loc ? locs.get(d.loc)! : null, lokasiLainnya: d.lainnya ?? null, jumlah: d.jumlah, satuan: d.satuan as never, kondisi: d.kondisi,
        tanggalInventarisasi: tgl, lamaIdleBulan: d.idle, nilaiEstimasi: d.nilai, klasifikasiAwal: d.awal, alasanIdle: d.alasan,
        deskripsiKondisi: 'Pemeriksaan visual fisik di unit.', dokumenPendukungNama: null, catatanOperator: null,
      },
      { foto: { path: file, originalName: `${d.nama}.png`, mimeType: 'image/png', sizeBytes: png.length } },
    );
    if (d.stage === 'INPUT') continue;
    await validateMaterial(akuntansi, m.id, { klasifikasiFinal: d.final!, catatanAkuntansi: 'Telaah dokumen & nilai buku sesuai.' });
    if (d.stage === 'VALID') continue;
    if (d.stage === 'REJECTED') {
      await rejectMaterial(manajemen, m.id, { alasanPenolakan: 'Masih dapat direkondisi untuk kebutuhan unit lain.' });
      continue;
    }
    await approveMaterial(manajemen, m.id, { catatanManajemen: 'Disetujui untuk diproses ke Kantor Pusat / Eksekusi' });
    if (d.stage === 'DONE') await executeMaterial(akuntansi, m.id, { nomorSurat: `BA-${String(i + 1).padStart(3, '0')}/UBP-KPR/2026`, catatan: 'Eksekusi sesuai tindakan.' });
  }
  console.log(`seed:demo selesai: ${DEMO.length} material contoh dibuat.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
