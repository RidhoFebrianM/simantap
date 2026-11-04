// Satu sumber kebenaran untuk enum, label UI, dan kelas warna Tailwind (PRD §4.2, §11.2).

const keys = <T extends Record<string, unknown>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const ROLE = {
  OPERATOR: { label: 'Operator', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  AKUNTANSI: { label: 'Akuntansi', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  MANAJEMEN: { label: 'Manajemen', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  ADMIN: { label: 'Admin', color: 'bg-rose-100 text-rose-800 border-rose-200' },
} as const;
export type Role = keyof typeof ROLE;
export const ROLES = keys(ROLE);

export const STATUS = {
  MENUNGGU_VALIDASI_AKUNTANSI: { label: 'Menunggu Validasi Akuntansi', progress: 40, color: 'bg-amber-50 text-amber-700 border-amber-200' },
  MENUNGGU_APPROVAL: { label: 'Menunggu Approval Manajemen', progress: 70, color: 'bg-purple-50 text-purple-700 border-purple-200' },
  DISETUJUI: { label: 'Disetujui Manajemen (proses eksekusi)', progress: 85, color: 'bg-teal-50 text-teal-700 border-teal-200' },
  DITOLAK: { label: 'Ditolak', progress: 50, color: 'bg-rose-50 text-rose-700 border-rose-200' },
  SELESAI: { label: 'Selesai', progress: 100, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
} as const;
export type Status = keyof typeof STATUS;
export const STATUSES = keys(STATUS);

export const KONDISI = {
  BAIK: { label: 'Baik (Layak Operasi)', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RUSAK_RINGAN: { label: 'Rusak Ringan', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  RUSAK_BERAT: { label: 'Rusak Berat', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  TIDAK_LAYAK: { label: 'Tidak Layak (Scrap/Limbah)', color: 'bg-rose-50 text-rose-700 border-rose-200' },
} as const;
export type Kondisi = keyof typeof KONDISI;
export const KONDISIS = keys(KONDISI);

export const KLASIFIKASI = {
  ASET_TETAP: { label: 'Aset Tetap', hint: 'Usulan Penghapusan Aset', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  INVENTORY: { label: 'Inventory', hint: 'Stock/Buffer Gudang', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LIMBAH_SCRAP: { label: 'Limbah/Scrap', hint: 'Lelang Scrap Industri', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  BELUM_DITENTUKAN: { label: 'Belum Ditentukan', hint: 'Butuh telaah akuntansi', color: 'bg-slate-50 text-slate-700 border-slate-200' },
} as const;
export type Klasifikasi = keyof typeof KLASIFIKASI;
export const KLASIFIKASIS = keys(KLASIFIKASI);
export const KLASIFIKASI_FINALS = ['ASET_TETAP', 'INVENTORY', 'LIMBAH_SCRAP'] as const;
export type KlasifikasiFinal = (typeof KLASIFIKASI_FINALS)[number];

export const BIDANG_MATERIAL = { PEMELIHARAAN: 'Pemeliharaan', OPERASI: 'Operasi' } as const;
export type BidangMaterial = keyof typeof BIDANG_MATERIAL;
export const BIDANG_MATERIALS = keys(BIDANG_MATERIAL);

export const BIDANG_USER = [
  'Pemeliharaan',
  'Operasi',
  'Keuangan & Akuntansi',
  'Logistik & Pergudangan',
  'Manajemen Unit',
  'Sistem Informasi & IT',
] as const;

export const SATUANS = ['Unit', 'Set', 'Pcs', 'Batang', 'Meter', 'Kg', 'Lot'] as const;

export const UNIT_PEMBANGKIT = [
  'PLTU Tanjung Kasam',
  'PLTD Baloi',
  'PLTD Air Raja',
  'PLTD Sekupang',
  'UBP Kepri Logistik Sentral',
] as const;

export const NOTIF_TYPE = {
  INFO: { color: 'text-blue-600 bg-blue-50' },
  WARNING: { color: 'text-amber-600 bg-amber-50' },
  SUCCESS: { color: 'text-emerald-600 bg-emerald-50' },
  URGENT: { color: 'text-red-600 bg-red-50' },
} as const;
export type NotifType = keyof typeof NOTIF_TYPE;

export const ACTION_TYPE = {
  INPUT_MATERIAL: 'Input Material Baru',
  VALIDASI_AKUNTANSI: 'Validasi Akuntansi',
  APPROVAL_MANAJEMEN: 'Approval Manajemen',
  PENOLAKAN_MANAJEMEN: 'Penolakan Manajemen',
  EKSEKUSI_SELESAI: 'Eksekusi Selesai',
  UPDATE_MATERIAL: 'Ubah Data',
  HAPUS_MATERIAL: 'Hapus Data',
  KELOLA_USER: 'Kelola Pengguna',
  KELOLA_MASTER: 'Kelola Master Data',
} as const;
export type ActionType = keyof typeof ACTION_TYPE;

export const TIMELINE_STEPS = [
  { stepCode: 'TL-1', title: 'Material Terdeteksi' },
  { stepCode: 'TL-2', title: 'Inventarisasi' },
  { stepCode: 'TL-3', title: 'Validasi Akuntansi' },
  { stepCode: 'TL-4', title: 'Approval Manajemen' },
  { stepCode: 'TL-5', title: 'Eksekusi Usulan' },
  { stepCode: 'TL-6', title: 'Selesai' },
] as const;
export type TimelineStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED';

export const FILE_KIND = ['FOTO_UTAMA', 'FOTO_TAMBAHAN', 'DOKUMEN'] as const;
export type FileKind = (typeof FILE_KIND)[number];
