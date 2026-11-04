import type { BidangMaterial, FileKind, Klasifikasi, KlasifikasiFinal, Kondisi, MaterialSummary, NotifType, Role, Status, TimelineStatus } from '@simantap/shared';

export interface User {
  id: string;
  name: string;
  nip: string;
  email: string;
  role: Role;
  bidang: string;
  position: string;
  skRole: string;
  skNomor: string;
  isActive: boolean;
  mustChangePassword: boolean;
}

export interface Me {
  user: User;
  config: { syncIntervalMs: number; demoMode: boolean; maxUploadMb: number };
}

export interface MasterItem {
  id: string;
  code: string;
  name: string;
  description: string;
  unit?: string;
  isActive: boolean;
}

export interface Summary {
  summary: MaterialSummary;
  latest: MaterialListItem[];
  counts: { validasi: number; approval: number; urgent: number };
  urgent: {
    count: number;
    totalNilai: number;
    items: { id: string; kodeMaterial: string; namaMaterial: string; nilaiEstimasi: number; lamaIdleBulan: number }[];
  };
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotifType;
  materialId: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface PersonRef {
  id: string;
  name: string;
  nip: string;
  role: Role;
}

// Bentuk material dari GET /materials (daftar). Semua kolom skalar + relasi ringkas.
export interface MaterialListItem {
  id: string;
  kodeMaterial: string;
  namaMaterial: string;
  nomorAset: string | null;
  bidang: BidangMaterial;
  lokasiLainnya: string | null;
  jumlah: number;
  satuan: string;
  kondisi: Kondisi;
  tanggalInventarisasi: string;
  lamaIdleBulan: number;
  nilaiEstimasi: number;
  klasifikasiAwal: Klasifikasi;
  klasifikasiFinal: KlasifikasiFinal | null;
  alasanIdle: string;
  deskripsiKondisi: string;
  dokumenPendukungNama: string | null;
  catatanOperator: string | null;
  catatanAkuntansi: string | null;
  catatanManajemen: string | null;
  alasanPenolakan: string | null;
  tindakanEksekusi: string | null;
  nomorSuratEksekusi: string | null;
  catatanEksekusi: string | null;
  status: Status;
  validatedAt: string | null;
  decidedAt: string | null;
  executedAt: string | null;
  createdAt: string;
  location: { name: string; unit: string; code?: string } | null;
  category: { name: string; code?: string };
  inputBy: { name: string; nip: string };
  files: { id: string }[];
}

export interface TimelineStep {
  id: string;
  stepCode: string;
  title: string;
  order: number;
  status: TimelineStatus;
  timestamp: string | null;
  actorName: string | null;
  actorRole: string | null;
  notes: string | null;
}

export interface MaterialFile {
  id: string;
  kind: FileKind;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

// GET /materials/:id
export interface MaterialDetail extends Omit<MaterialListItem, 'files' | 'inputBy'> {
  inputBy: PersonRef;
  validatedBy: PersonRef | null;
  decidedBy: PersonRef | null;
  executedBy: PersonRef | null;
  files: MaterialFile[];
  timeline: TimelineStep[];
}

export interface Page<T> {
  items: T[];
  total: number;
  totalNilai: number;
  page: number;
  pageSize: number;
}
