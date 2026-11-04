import type { Klasifikasi, KlasifikasiFinal, Role, Status } from './enums';

// PRD §3.3 — aksi alur: peran yang diizinkan, status asal, status tujuan. Dipakai server (otorisasi) & UI (tombol).
export const WORKFLOW = {
  validate: { roles: ['AKUNTANSI'], from: 'MENUNGGU_VALIDASI_AKUNTANSI', to: 'MENUNGGU_APPROVAL' },
  approve: { roles: ['MANAJEMEN'], from: 'MENUNGGU_APPROVAL', to: 'DISETUJUI' },
  reject: { roles: ['MANAJEMEN'], from: 'MENUNGGU_APPROVAL', to: 'DITOLAK' },
  execute: { roles: ['AKUNTANSI', 'ADMIN'], from: 'DISETUJUI', to: 'SELESAI' },
} as const satisfies Record<string, { roles: readonly Role[]; from: Status; to: Status }>;
export type WorkflowAction = keyof typeof WORKFLOW;

// Peran yang sedang ditunggu untuk status tertentu (null = status final).
export const waitingRoles = (status: Status): readonly Role[] | null =>
  Object.values(WORKFLOW).find((w) => w.from === status)?.roles ?? null;

export const canAct = (action: WorkflowAction, role: Role, status: Status) =>
  (WORKFLOW[action].roles as readonly Role[]).includes(role) && WORKFLOW[action].from === status;

// FR-DTL-05: pengguna punya tindakan tertunda pada material ini.
export const hasPendingAction = (role: Role, status: Status) => waitingRoles(status)?.includes(role) ?? false;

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

type SummaryRow = {
  status: Status;
  klasifikasiAwal: Klasifikasi;
  klasifikasiFinal?: Klasifikasi | null;
  lamaIdleBulan: number;
  bidang: 'PEMELIHARAAN' | 'OPERASI';
  nilaiEstimasi: number;
};

// Satu perhitungan ringkasan untuk dashboard, monitoring, dan laporan (§18: angka harus konsisten).
export function summarize(rows: SummaryRow[]) {
  const count = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  const byStatus = count(['MENUNGGU_VALIDASI_AKUNTANSI', 'MENUNGGU_APPROVAL', 'DISETUJUI', 'DITOLAK', 'SELESAI'] as const);
  const byKlasifikasi = count(['ASET_TETAP', 'INVENTORY', 'LIMBAH_SCRAP', 'BELUM_DITENTUKAN'] as const);
  const byIdle = count(['FRESH', 'MEDIUM', 'URGENT'] as const);
  const byBidang = count(['PEMELIHARAAN', 'OPERASI'] as const);
  let totalNilai = 0;
  let urgent = 0;
  let urgentNilai = 0;
  for (const r of rows) {
    byStatus[r.status]++;
    byKlasifikasi[effectiveKlasifikasi(r)]++;
    byIdle[idleCategory(r.lamaIdleBulan)]++;
    byBidang[r.bidang]++;
    totalNilai += r.nilaiEstimasi;
    if (isUrgent(r)) {
      urgent++;
      urgentNilai += r.nilaiEstimasi;
    }
  }
  return {
    total: rows.length,
    totalNilai,
    urgent,
    urgentNilai,
    diproses: byStatus.DISETUJUI + byStatus.SELESAI,
    byStatus,
    byKlasifikasi,
    byIdle,
    byBidang,
  };
}
export type MaterialSummary = ReturnType<typeof summarize>;

// FR-MON-03: persen per sub-tahap. null = tahap ditolak.
export function stageProgress(status: Status): { inventarisasi: number; validasi: number; approval: number | null; eksekusi: number } {
  switch (status) {
    case 'MENUNGGU_VALIDASI_AKUNTANSI':
      return { inventarisasi: 100, validasi: 50, approval: 0, eksekusi: 0 };
    case 'MENUNGGU_APPROVAL':
      return { inventarisasi: 100, validasi: 100, approval: 50, eksekusi: 0 };
    case 'DISETUJUI':
      return { inventarisasi: 100, validasi: 100, approval: 100, eksekusi: 50 };
    case 'DITOLAK':
      return { inventarisasi: 100, validasi: 100, approval: null, eksekusi: 0 };
    case 'SELESAI':
      return { inventarisasi: 100, validasi: 100, approval: 100, eksekusi: 100 };
  }
}

// BR-06 — urutan diambil server di dalam transaksi; ini hanya format.
export const formatKodeMaterial = (year: number, seq: number) => `MTR-${year}-${String(seq).padStart(3, '0')}`;
export const parseKodeSeq = (kode: string, year: number) => {
  const m = new RegExp(`^MTR-${year}-(\\d+)$`).exec(kode);
  return m ? Number(m[1]) : null;
};
