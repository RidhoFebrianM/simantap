import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { AlertTriangle, Bell, CheckCircle2, ChevronDown, Info, KeyRound, LogOut, Menu, Search, Siren, X } from 'lucide-react';
import { formatJam, formatTanggalWaktu, NOTIF_TYPE, type NotifType } from '@simantap/shared';
import { useCurrentUser, useLogout, useMarkRead, useNotifications, useOpenMaterial, useSync } from '../../hooks/data';
import { ROUTES } from '../../lib/nav';
import type { Notification } from '../../lib/types';
import { cx, initials, RoleBadge, useDismiss } from '../ui';
import { GlobalSearch } from './GlobalSearch';

export function Header({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const [mobileSearch, setMobileSearch] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <button onClick={onMenu} className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Buka menu" aria-expanded={menuOpen} aria-controls="sidebar">
          <Menu className="size-5" />
        </button>
        <div className="min-w-0 flex-1 lg:max-w-sm xl:max-w-md">
          <p className="truncate text-sm font-semibold text-slate-900">
            <span className="hidden xl:inline">PLN Indonesia Power — UBP Kepulauan Riau</span>
            <span className="xl:hidden">PLN IP UBP Kepri</span>
          </p>
          <p className="hidden truncate text-xs text-slate-500 sm:block">Tanjung Kasam – Baloi – Air Raja</p>
        </div>
        <div className="hidden flex-1 md:block md:max-w-md">
          <GlobalSearch />
        </div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <button onClick={() => setMobileSearch((v) => !v)} className="rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Cari material" aria-expanded={mobileSearch}>
            {mobileSearch ? <X className="size-5" /> : <Search className="size-5" />}
          </button>
          <SyncIndicator />
          <NotificationBell />
          <ProfileMenu />
        </div>
      </div>
      {mobileSearch && (
        <div className="border-t border-slate-200 p-3 md:hidden">
          <GlobalSearch autoFocus onDone={() => setMobileSearch(false)} />
        </div>
      )}
    </header>
  );
}

function SyncIndicator() {
  const { config } = useCurrentUser();
  const sync = useSync(config.syncIntervalMs);
  const [label, dot] = sync.isError
    ? ['Offline Mode', 'bg-slate-400']
    : sync.isFetching
      ? ['Sinkronisasi...', 'bg-amber-500 animate-pulse']
      : ['Database Live', 'bg-emerald-500'];
  return (
    <div className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs text-slate-600" role="status" title={label}>
      <span className={cx('size-2 rounded-full', dot)} aria-hidden />
      <span className="hidden lg:inline">{label}</span>
      {sync.dataUpdatedAt > 0 && <span className="hidden text-slate-400 xl:inline">{formatJam(sync.dataUpdatedAt)}</span>}
      <span className="sr-only lg:hidden">{label}</span>
    </div>
  );
}

const NOTIF_ICON: Record<NotifType, typeof Info> = { INFO: Info, WARNING: AlertTriangle, SUCCESS: CheckCircle2, URGENT: Siren };

export const NotifIcon = ({ type }: { type: NotifType }) => {
  const Icon = NOTIF_ICON[type];
  return (
    <span className={cx('grid size-8 shrink-0 place-items-center rounded-full', NOTIF_TYPE[type].color)}>
      <Icon className="size-4" aria-hidden />
    </span>
  );
};

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  const navigate = useNavigate();
  const openMaterial = useOpenMaterial();
  const { data } = useNotifications();
  const mark = useMarkRead();
  const unread = data?.unreadCount ?? 0;

  const openItem = (n: Notification) => {
    if (!n.readAt) mark.mutate(n.id);
    close();
    if (n.materialId) openMaterial(n.materialId);
    else navigate(ROUTES.monitoring);
  };

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="relative rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label={`Notifikasi, ${unread} belum dibaca`} aria-expanded={open}>
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-blue-600 px-1 text-center text-[10px] leading-5 font-bold text-white">{unread > 99 ? '99+' : unread}</span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-16 z-50 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <p className="text-sm font-semibold">Notifikasi</p>
            <button onClick={() => mark.mutate('all')} disabled={!unread || mark.isPending} className="text-xs font-medium text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline">
              Tandai Semua Dibaca
            </button>
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {!data?.items.length && <li className="p-6 text-center text-sm text-slate-500">Belum ada notifikasi</li>}
            {data?.items.slice(0, 10).map((n) => (
              <li key={n.id}>
                <button onClick={() => openItem(n)} className={cx('flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50', !n.readAt && 'bg-blue-50/50')}>
                  <NotifIcon type={n.type} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className={cx('text-sm', n.readAt ? 'text-slate-700' : 'font-semibold text-slate-900')}>{n.title}</span>
                      {!n.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-600" aria-label="Belum dibaca" />}
                    </span>
                    <span className="line-clamp-2 text-xs text-slate-500">{n.message}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-400">{formatTanggalWaktu(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link to={ROUTES.notifications} onClick={close} className="block border-t border-slate-200 px-4 py-2.5 text-center text-xs font-medium text-blue-600 hover:bg-slate-50">
            Lihat semua notifikasi
          </Link>
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  const { user } = useCurrentUser();
  const logout = useLogout();

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-lg p-1 hover:bg-slate-100" aria-label="Menu profil" aria-expanded={open}>
        <span className="grid size-8 place-items-center rounded-full bg-blue-600 text-xs font-semibold text-white">{initials(user.name)}</span>
        <span className="hidden max-w-36 truncate text-sm font-medium text-slate-700 lg:block">{user.name}</span>
        <ChevronDown className="hidden size-4 text-slate-400 lg:block" aria-hidden />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-50 mt-1 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          <div className="border-b border-slate-200 px-2 pt-1 pb-3">
            <p className="font-semibold text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">{user.skRole}</p>
            <div className="mt-2 flex items-center gap-2">
              <RoleBadge role={user.role} />
              <span className="text-xs text-slate-500">NIP {user.nip}</span>
            </div>
          </div>
          <Link to={ROUTES.changePassword} onClick={close} className="mt-1 flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-100">
            <KeyRound className="size-4" aria-hidden /> Ganti Password
          </Link>
          <button
            onClick={() => logout.mutate(undefined, { onSuccess: () => toast.success('Anda telah keluar') })}
            disabled={logout.isPending}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="size-4" aria-hidden /> Keluar
          </button>
        </div>
      )}
    </div>
  );
}
