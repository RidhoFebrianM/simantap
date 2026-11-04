import type { Klasifikasi, KlasifikasiFinal, Status } from './enums';

// PRD §4.2 — satu-satunya transisi yang sah.
const TRANSITIONS: Record<Status, readonly Status[]> = {
  MENUNGGU_VALIDASI_AKUNTANSI: ['MENUNGGU_APPROVAL'],
  MENUNGGU_APPROVAL: ['DISETUJUI', 'DITOLAK'],
  DISETUJUI: ['SELESAI'],
  DITOLAK: [],
  SELESAI: [],
};
export const canTransition = (from: Status, to: Status) => TRANSITIONS[from].includes(to);

// FR-VAL-05
export const DEFAULT_TINDAKAN: Record<KlasifikasiFinal, string> = {
  ASET_TETAP: 'Usulan Penghapusan Aset Tetap ke PLN IP Kantor Pusat',
  INVENTORY: 'Penyesuaian Stock Persediaan / Buffer Stock Gudang Sentral',
  LIMBAH_SCRAP: 'Usulan Lelang/Pemusnahan Limbah & Scrap Logam',
};
export const resolveTindakan = (k: KlasifikasiFinal, input?: string | null) => input?.trim() || DEFAULT_TINDAKAN[k];

// BR-01
export const isUrgent = (m: { lamaIdleBulan: number; status: Status }) =>
  m.lamaIdleBulan > 3 && m.status !== 'SELESAI' && m.status !== 'DITOLAK';

// BR-02
export type IdleCategory = 'FRESH' | 'MEDIUM' | 'URGENT';
export const idleCategory = (bulan: number): IdleCategory => (bulan < 1 ? 'FRESH' : bulan <= 3 ? 'MEDIUM' : 'URGENT');

// BR-03
export const effectiveKlasifikasi = (m: { klasifikasiAwal: Klasifikasi; klasifikasiFinal?: Klasifikasi | null }) =>
  m.klasifikasiFinal ?? m.klasifikasiAwal;

// BR-06 — urutan diambil server di dalam transaksi; ini hanya format.
export const formatKodeMaterial = (year: number, seq: number) => `MTR-${year}-${String(seq).padStart(3, '0')}`;
export const parseKodeSeq = (kode: string, year: number) => {
  const m = new RegExp(`^MTR-${year}-(\\d+)$`).exec(kode);
  return m ? Number(m[1]) : null;
};
