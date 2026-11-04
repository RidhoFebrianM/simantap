import {
  Activity,
  BadgeCheck,
  Bell,
  Calculator,
  ClipboardPlus,
  Database,
  FileText,
  History,
  LayoutDashboard,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@simantap/shared';

// Satu konstanta route per halaman (D-04). Dipakai router, sidebar, dan semua navigasi.
export const ROUTES = {
  dashboard: '/',
  inventory: '/inventarisasi',
  database: '/database',
  validation: '/validasi',
  approval: '/approval',
  monitoring: '/monitoring',
  reports: '/laporan',
  notifications: '/notifikasi',
  logs: '/audit-trail',
  master: '/master-data',
  changePassword: '/ganti-password',
  material: (id: string) => `/materials/${id}`,
} as const;

export type BadgeKey = 'validasi' | 'approval' | 'urgent' | 'unread';

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  roles: readonly Role[];
  badge?: { key: BadgeKey; color: string };
}

const ALL: readonly Role[] = ['OPERATOR', 'AKUNTANSI', 'MANAJEMEN', 'ADMIN'];

// Matriks akses menu PRD §3.2. Server tetap menjaga setiap aksi (§3.3).
export const NAV: NavItem[] = [
  { path: ROUTES.dashboard, label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
  { path: ROUTES.inventory, label: 'Inventarisasi Material', icon: ClipboardPlus, roles: ['OPERATOR', 'ADMIN'] },
  { path: ROUTES.database, label: 'Database Material', icon: Database, roles: ALL },
  { path: ROUTES.validation, label: 'Validasi Akuntansi', icon: Calculator, roles: ['AKUNTANSI', 'MANAJEMEN', 'ADMIN'], badge: { key: 'validasi', color: 'bg-amber-500' } },
  { path: ROUTES.approval, label: 'Approval Manajemen', icon: BadgeCheck, roles: ['AKUNTANSI', 'MANAJEMEN', 'ADMIN'], badge: { key: 'approval', color: 'bg-purple-600' } },
  { path: ROUTES.monitoring, label: 'Monitoring & Tracking', icon: Activity, roles: ALL, badge: { key: 'urgent', color: 'bg-red-600' } },
  { path: ROUTES.reports, label: 'Laporan', icon: FileText, roles: ALL },
  { path: ROUTES.notifications, label: 'Notifikasi', icon: Bell, roles: ALL, badge: { key: 'unread', color: 'bg-blue-600' } },
  { path: ROUTES.logs, label: 'Activity Log', icon: History, roles: ALL },
  { path: ROUTES.master, label: 'Master Data & Users', icon: Users, roles: ['MANAJEMEN', 'ADMIN'] },
];

export const canAccess = (path: string, role: Role) => NAV.find((n) => n.path === path)?.roles.includes(role) ?? true;
