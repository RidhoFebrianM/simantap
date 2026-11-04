import type { ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { AppLayout } from './components/layout/AppLayout';
import { Spinner } from './components/ui';
import { ME_KEY, useCurrentUser, useMe } from './hooks/data';
import { ApiError } from './lib/api';
import { canAccess, ROUTES } from './lib/nav';
import { ChangePasswordPage } from './routes/ChangePasswordPage';
import { LoginPage } from './routes/LoginPage';
import { AccessDenied, NotFound, Placeholder } from './routes/misc';

// Sesi berakhir di request mana pun → kembali ke layar login; 403 "wajib ganti password" → muat ulang profil.
const onApiError = (e: Error) => {
  if (!(e instanceof ApiError)) return;
  if (e.status === 401) queryClient.setQueryData(ME_KEY, null);
  if (e.status === 403 && e.message.includes('mengganti password')) queryClient.invalidateQueries({ queryKey: ME_KEY });
};
const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onApiError }),
  mutationCache: new MutationCache({ onError: onApiError }),
  defaultOptions: { queries: { staleTime: 5_000, retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2 } },
});

function Guard({ path, children }: { path: string; children: ReactNode }) {
  const { user } = useCurrentUser();
  return canAccess(path, user.role) ? children : <AccessDenied />;
}

function Root() {
  const me = useMe();
  if (me.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center text-slate-400">
        <Spinner className="size-8" />
      </div>
    );
  }
  if (me.isError) {
    return (
      <div className="grid min-h-dvh place-items-center p-4 text-center">
        <div>
          <AlertTriangle className="mx-auto size-10 text-amber-500" aria-hidden />
          <p className="mt-3 font-semibold">Server tidak dapat dihubungi</p>
          <button onClick={() => me.refetch()} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }
  if (!me.data) return <LoginPage />;
  if (me.data.user.mustChangePassword) return <ChangePasswordPage forced />;

  const page = (path: string, el: ReactNode) => <Route path={path} element={<Guard path={path}>{el}</Guard>} />;
  return (
    <Routes>
      <Route element={<AppLayout />}>
        {page(ROUTES.dashboard, <Placeholder title="Dashboard Inventarisasi Material" subtitle="Ringkasan material idle/rusak PLN IP UBP Kepri" stage={5} />)}
        {page(ROUTES.inventory, <Placeholder title="Formulir Inventarisasi Material Baru" stage={3} />)}
        {page(ROUTES.database, <Placeholder title="Database Material" stage={5} />)}
        {page(ROUTES.validation, <Placeholder eyebrow="Modul Khusus Akuntansi" title="Validasi Klasifikasi Material" stage={4} />)}
        {page(ROUTES.approval, <Placeholder eyebrow="Modul Manajemen Unit" title="Persetujuan (Approval) Usulan Material" stage={4} />)}
        {page(ROUTES.monitoring, <Placeholder title="Monitoring & Tracking Progres Material" stage={5} />)}
        {page(ROUTES.reports, <Placeholder eyebrow="Modul Pelaporan Eksekutif" title="Laporan & Cetak Inventarisasi Material" stage={6} />)}
        {page(ROUTES.notifications, <Placeholder title="Notifikasi & Peringatan Sistem" stage={5} />)}
        {page(ROUTES.logs, <Placeholder eyebrow="Kepatuhan Audit & Transparansi" title="Riwayat Aktivitas & Audit Trail" stage={5} />)}
        {page(ROUTES.master, <Placeholder title="Master Data & Users" stage={6} />)}
        <Route path="/materials/:id" element={<Placeholder title="Detail Material" stage={4} />} />
        <Route path={ROUTES.changePassword} element={<ChangePasswordPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Root />
      </BrowserRouter>
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  );
}
