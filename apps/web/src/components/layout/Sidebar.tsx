import { NavLink } from 'react-router';
import { ArrowRight, X, Zap } from 'lucide-react';
import { useCurrentUser, useNotifications, useSummary } from '../../hooks/data';
import { NAV, type BadgeKey } from '../../lib/nav';
import { cx, initials, RoleBadge } from '../ui';

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useCurrentUser();
  const summary = useSummary().data;
  const unread = useNotifications().data?.unreadCount ?? 0;
  const badges: Record<BadgeKey, number> = {
    validasi: summary?.counts.validasi ?? 0,
    approval: summary?.counts.approval ?? 0,
    urgent: summary?.counts.urgent ?? 0,
    unread,
  };

  return (
    <>
      {/* Overlay drawer < 1024 px */}
      <div className={cx('fixed inset-0 z-40 bg-slate-900/40 lg:hidden', open ? 'block' : 'hidden')} onClick={onClose} aria-hidden />
      <aside
        id="sidebar"
        className={cx(
          'fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-slate-200 bg-white transition-transform',
          'lg:sticky lg:top-16 lg:z-0 lg:h-[calc(100dvh-4rem)] lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Navigasi utama"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="" className="size-8 rounded-lg bg-blue-50 p-1" />
            <div className="leading-tight">
              <p className="font-bold text-slate-900">
                SIMANTAP <span className="text-xs font-medium text-slate-400">v1.0</span>
              </p>
              <p className="text-xs text-slate-500">PLN IP UBP Kepri</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Tutup menu">
            <X className="size-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-3 py-4">
          <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-600 text-sm font-semibold text-white">{initials(user.name)}</div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                <p className="truncate text-xs text-slate-500">{user.skRole || user.position}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <RoleBadge role={user.role} />
              <span className="truncate text-xs text-slate-500">NIP {user.nip}</span>
            </div>
          </div>

          <nav>
            <ul className="space-y-0.5">
              {NAV.filter((n) => n.roles.includes(user.role)).map((n) => {
                const count = n.badge ? badges[n.badge.key] : 0;
                return (
                  <li key={n.path}>
                    <NavLink
                      to={n.path}
                      end={n.path === '/'}
                      onClick={onClose}
                      className={({ isActive }) =>
                        cx(
                          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                          isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                        )
                      }
                    >
                      <n.icon className="size-4 shrink-0" aria-hidden />
                      <span className="flex-1">{n.label}</span>
                      {count > 0 && (
                        <span className={cx('min-w-5 rounded-full px-1.5 text-center text-xs font-semibold text-white', n.badge!.color)}>{count}</span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900">
            <p className="mb-2 flex items-center gap-1 font-semibold">
              <Zap className="size-3.5" aria-hidden /> Alur SIMANTAP
            </p>
            <ol className="space-y-1">
              {['Operasi/Pemeliharaan', 'Validasi Akuntansi', 'Approval Manajemen', 'Eksekusi Aset/Stock/Scrap'].map((s, i, a) => (
                <li key={s} className="flex items-center gap-1">
                  <span className="font-medium">{s}</span>
                  {i < a.length - 1 && <ArrowRight className="size-3 text-blue-400" aria-hidden />}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <p className="mt-auto border-t border-slate-200 px-4 py-3 text-xs text-slate-400">© 2026 PLN IP UBP Kepri</p>
      </aside>
    </>
  );
}
