import type { NotifType, Role, Status } from '@simantap/shared';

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
  config: { syncIntervalMs: number; demoMode: boolean };
}

export interface Summary {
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

export interface MaterialListItem {
  id: string;
  kodeMaterial: string;
  namaMaterial: string;
  nomorAset: string | null;
  bidang: 'OPERASI' | 'PEMELIHARAAN';
  lokasiLainnya: string | null;
  status: Status;
  location: { name: string; unit: string } | null;
  inputBy: { name: string; nip: string };
  files: { id: string }[];
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
