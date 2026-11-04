import { describe, expect, it } from 'vitest';
import {
  canAct,
  canTransition,
  hasPendingAction,
  stageProgress,
  summarize,
  waitingRoles,
  WORKFLOW,
  effectiveKlasifikasi,
  formatKodeMaterial,
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
  idleCategory,
  isUrgent,
  materialCreateSchema,
  parseKodeSeq,
  resolveTindakan,
  STATUSES,
} from './index';

describe('transisi status', () => {
  it('hanya mengizinkan jalur sah', () => {
    const sah = [
      ['MENUNGGU_VALIDASI_AKUNTANSI', 'MENUNGGU_APPROVAL'],
      ['MENUNGGU_APPROVAL', 'DISETUJUI'],
      ['MENUNGGU_APPROVAL', 'DITOLAK'],
      ['DISETUJUI', 'SELESAI'],
    ];
    for (const from of STATUSES)
      for (const to of STATUSES)
        expect(canTransition(from, to)).toBe(sah.some(([a, b]) => a === from && b === to));
  });
});

describe('matriks aksi alur', () => {
  it('konsisten dengan transisi & peran §3.3', () => {
    for (const w of Object.values(WORKFLOW)) expect(canTransition(w.from, w.to)).toBe(true);
    expect(canAct('validate', 'AKUNTANSI', 'MENUNGGU_VALIDASI_AKUNTANSI')).toBe(true);
    expect(canAct('validate', 'OPERATOR', 'MENUNGGU_VALIDASI_AKUNTANSI')).toBe(false);
    expect(canAct('approve', 'MANAJEMEN', 'MENUNGGU_VALIDASI_AKUNTANSI')).toBe(false);
    expect(canAct('execute', 'ADMIN', 'DISETUJUI')).toBe(true);
    expect(waitingRoles('SELESAI')).toBeNull();
    expect(hasPendingAction('MANAJEMEN', 'MENUNGGU_APPROVAL')).toBe(true);
    expect(hasPendingAction('ADMIN', 'MENUNGGU_APPROVAL')).toBe(false);
  });
});

describe('tindakan eksekusi', () => {
  it('default per klasifikasi bila kosong', () => {
    expect(resolveTindakan('INVENTORY', '  ')).toBe('Penyesuaian Stock Persediaan / Buffer Stock Gudang Sentral');
    expect(resolveTindakan('ASET_TETAP')).toBe('Usulan Penghapusan Aset Tetap ke PLN IP Kantor Pusat');
    expect(resolveTindakan('LIMBAH_SCRAP', 'Lelang khusus')).toBe('Lelang khusus');
  });
});

describe('idle & klasifikasi', () => {
  it('urgent hanya > 3 bulan dan belum final', () => {
    expect(isUrgent({ lamaIdleBulan: 4, status: 'MENUNGGU_APPROVAL' })).toBe(true);
    expect(isUrgent({ lamaIdleBulan: 3, status: 'MENUNGGU_APPROVAL' })).toBe(false);
    expect(isUrgent({ lamaIdleBulan: 9, status: 'SELESAI' })).toBe(false);
    expect(isUrgent({ lamaIdleBulan: 9, status: 'DITOLAK' })).toBe(false);
  });
  it('kategori umur idle', () => {
    expect([0.5, 1, 3, 3.5].map(idleCategory)).toEqual(['FRESH', 'MEDIUM', 'MEDIUM', 'URGENT']);
  });
  it('klasifikasi efektif', () => {
    expect(effectiveKlasifikasi({ klasifikasiAwal: 'BELUM_DITENTUKAN', klasifikasiFinal: 'INVENTORY' })).toBe('INVENTORY');
    expect(effectiveKlasifikasi({ klasifikasiAwal: 'ASET_TETAP', klasifikasiFinal: null })).toBe('ASET_TETAP');
  });
});

describe('summarize', () => {
  it('menghitung KPI & data grafik dengan klasifikasi efektif dan BR-01', () => {
    const s = summarize([
      { status: 'MENUNGGU_VALIDASI_AKUNTANSI', klasifikasiAwal: 'BELUM_DITENTUKAN', lamaIdleBulan: 4, bidang: 'OPERASI', nilaiEstimasi: 100 },
      { status: 'MENUNGGU_APPROVAL', klasifikasiAwal: 'ASET_TETAP', klasifikasiFinal: 'INVENTORY', lamaIdleBulan: 0.5, bidang: 'PEMELIHARAAN', nilaiEstimasi: 200 },
      { status: 'SELESAI', klasifikasiAwal: 'LIMBAH_SCRAP', klasifikasiFinal: 'LIMBAH_SCRAP', lamaIdleBulan: 9, bidang: 'PEMELIHARAAN', nilaiEstimasi: 300 },
      { status: 'DISETUJUI', klasifikasiAwal: 'ASET_TETAP', klasifikasiFinal: 'ASET_TETAP', lamaIdleBulan: 3, bidang: 'OPERASI', nilaiEstimasi: 400 },
    ]);
    expect(s).toMatchObject({ total: 4, totalNilai: 1000, urgent: 1, urgentNilai: 100, diproses: 2 });
    expect(s.byKlasifikasi).toEqual({ ASET_TETAP: 1, INVENTORY: 1, LIMBAH_SCRAP: 1, BELUM_DITENTUKAN: 1 });
    expect(s.byIdle).toEqual({ FRESH: 1, MEDIUM: 1, URGENT: 2 });
    expect(s.byBidang).toEqual({ PEMELIHARAAN: 2, OPERASI: 2 });
  });
  it('progres sub-tahap', () => {
    expect(stageProgress('DITOLAK').approval).toBeNull();
    expect(Object.values(stageProgress('SELESAI'))).toEqual([100, 100, 100, 100]);
  });
});

describe('kode material', () => {
  it('format & parse', () => {
    expect(formatKodeMaterial(2026, 7)).toBe('MTR-2026-007');
    expect(formatKodeMaterial(2026, 1234)).toBe('MTR-2026-1234');
    expect(parseKodeSeq('MTR-2026-042', 2026)).toBe(42);
    expect(parseKodeSeq('MTR-2025-042', 2026)).toBeNull();
  });
});

describe('format', () => {
  it('rupiah', () => {
    expect(formatRupiah(12000000)).toBe('Rp 12.000.000');
    expect(formatRupiah(0)).toBe('Rp 0');
  });
  it('tanggal WIB', () => {
    expect(formatTanggal('2026-11-04T00:00:00+07:00')).toBe('4 November 2026');
    expect(formatTanggalWaktu('2026-11-04T06:52:00Z')).toBe('4 Nov 2026 13.52');
    expect(formatTanggal('2026-11-03T18:00:00Z')).toBe('4 November 2026'); // 01.00 WIB
  });
});

describe('skema material', () => {
  const valid = {
    kodeMaterial: 'MTR-2026-001',
    namaMaterial: 'Pompa',
    categoryId: 'c1',
    bidang: 'OPERASI',
    locationId: 'l1',
    jumlah: '2',
    satuan: 'Unit',
    kondisi: 'RUSAK_BERAT',
    tanggalInventarisasi: '2026-01-10',
    lamaIdleBulan: '4.5',
    nilaiEstimasi: '1000000',
    klasifikasiAwal: 'ASET_TETAP',
    alasanIdle: 'Rusak',
  };
  it('menerima input valid & isi default', () => {
    const r = materialCreateSchema.parse(valid);
    expect(r.jumlah).toBe(2);
    expect(r.deskripsiKondisi).toBe('Pemeriksaan visual fisik di unit.');
  });
  it('angka kosong = wajib diisi, bukan 0', () => {
    const r = materialCreateSchema.safeParse({ ...valid, nilaiEstimasi: '', jumlah: ' ' });
    expect(r.success).toBe(false);
    const msgs = r.error!.issues.map((i) => i.message);
    expect(msgs).toContain('Estimasi nilai wajib diisi');
    expect(msgs).toContain('Jumlah wajib diisi');
    expect(materialCreateSchema.parse({ ...valid, nilaiEstimasi: '0' }).nilaiEstimasi).toBe(0);
  });
  it('menolak tanggal masa depan & lokasi kosong', () => {
    expect(materialCreateSchema.safeParse({ ...valid, tanggalInventarisasi: '2999-01-01' }).success).toBe(false);
    expect(materialCreateSchema.safeParse({ ...valid, locationId: '' }).success).toBe(false);
    expect(materialCreateSchema.safeParse({ ...valid, locationId: '', lokasiLainnya: 'Dermaga' }).success).toBe(true);
  });
});
