import { useNavigate } from 'react-router';
import { Bell, CheckCheck, Eye } from 'lucide-react';
import { formatTanggalWaktu } from '@simantap/shared';
import { Button } from '../components/controls';
import { NotifIcon } from '../components/layout/Header';
import { cx, EmptyState, PageHeader, Spinner } from '../components/ui';
import { useMarkRead, useNotifications, useOpenMaterial } from '../hooks/data';
import { ROUTES } from '../lib/nav';

// P-08 (FR-NTF-01..03): daftar notifikasi untuk peran pengguna; status baca per pengguna.
export function NotificationsPage() {
  const q = useNotifications(200);
  const mark = useMarkRead();
  const openMaterial = useOpenMaterial();
  const navigate = useNavigate();
  const unread = q.data?.unreadCount ?? 0;

  return (
    <>
      <PageHeader
        title="Notifikasi & Peringatan Sistem"
        subtitle={`${unread} notifikasi belum dibaca`}
        actions={
          <Button onClick={() => mark.mutate('all')} disabled={!unread || mark.isPending}>
            <CheckCheck className="size-4" aria-hidden /> Tandai Semua Dibaca
          </Button>
        }
      />
      {q.isPending ? (
        <p className="flex items-center gap-2 py-10 text-sm text-slate-500">
          <Spinner /> Memuat notifikasi…
        </p>
      ) : q.isError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {q.error.message}
        </p>
      ) : q.data.items.length === 0 ? (
        <EmptyState icon={<Bell className="size-10 text-slate-300" aria-hidden />} title="Belum ada notifikasi" />
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {q.data.items.map((n) => (
            <li key={n.id} className={cx('flex flex-col gap-3 p-4 sm:flex-row sm:items-center', !n.readAt && 'bg-blue-50/50')}>
              <div className="flex min-w-0 flex-1 gap-3">
                <NotifIcon type={n.type} />
                <div className="min-w-0">
                  <p className={cx('flex items-center gap-2 text-sm', n.readAt ? 'text-slate-700' : 'font-semibold text-slate-900')}>
                    {!n.readAt && <span className="size-2 shrink-0 rounded-full bg-blue-600" aria-label="Belum dibaca" />}
                    {n.title}
                  </p>
                  <p className="text-sm text-slate-600">{n.message}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{formatTanggalWaktu(n.createdAt)}</p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2 pl-11 sm:pl-0">
                <Button
                  onClick={() => {
                    if (!n.readAt) mark.mutate(n.id);
                    if (n.materialId) openMaterial(n.materialId);
                    else navigate(ROUTES.monitoring);
                  }}
                >
                  <Eye className="size-4" aria-hidden /> Lihat
                </Button>
                {!n.readAt && (
                  <Button onClick={() => mark.mutate(n.id)} disabled={mark.isPending}>
                    Tandai dibaca
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
