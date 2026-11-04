import type { ReactNode } from 'react';
import { BrowserRouter, matchPath, Route, Routes, useLocation, useNavigate, type Location } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { AppLayout } from './components/layout/AppLayout';
import { Spinner } from './components/ui';
import { MaterialDetailModal, type DetailTab } from './features/material/MaterialDetailModal';
import { ApprovalPage, ValidationPage } from './features/workflow/QueuePages';
import { useCurrentUser, useMe } from './hooks/data';
import { canAccess, ROUTES } from './lib/nav';
import { queryClient } from './lib/queryClient';
import { ChangePasswordPage } from './routes/ChangePasswordPage';
import { InventoryPage } from './routes/InventoryPage';
import { LoginPage } from './routes/LoginPage';
import { AccessDenied, NotFound, Placeholder } from './routes/misc';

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

  return <AppRoutes />;
}

// /materials/:id = modal detail (M-01) di atas halaman asal; dibuka langsung dari URL → di atas Database Material.
function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { background?: Location; tab?: DetailTab } | null;
  const detail = matchPath('/materials/:id', location.pathname);
  const pageLocation = state?.background ?? (detail ? { ...location, pathname: ROUTES.database } : location);
  const closeDetail = () => (state?.background ? navigate(-1) : navigate(ROUTES.database, { replace: true }));

  const page = (path: string, el: ReactNode) => <Route path={path} element={<Guard path={path}>{el}</Guard>} />;
  return (
    <>
    <Routes location={pageLocation}>
      <Route element={<AppLayout />}>
        {page(ROUTES.dashboard, <Placeholder title="Dashboard Inventarisasi Material" subtitle="Ringkasan material idle/rusak PLN IP UBP Kepri" stage={5} />)}
        {page(ROUTES.inventory, <InventoryPage />)}
        {page(ROUTES.database, <Placeholder title="Database Material" stage={5} />)}
        {page(ROUTES.validation, <ValidationPage />)}
        {page(ROUTES.approval, <ApprovalPage />)}
        {page(ROUTES.monitoring, <Placeholder title="Monitoring & Tracking Progres Material" stage={5} />)}
        {page(ROUTES.reports, <Placeholder eyebrow="Modul Pelaporan Eksekutif" title="Laporan & Cetak Inventarisasi Material" stage={6} />)}
        {page(ROUTES.notifications, <Placeholder title="Notifikasi & Peringatan Sistem" stage={5} />)}
        {page(ROUTES.logs, <Placeholder eyebrow="Kepatuhan Audit & Transparansi" title="Riwayat Aktivitas & Audit Trail" stage={5} />)}
        {page(ROUTES.master, <Placeholder title="Master Data & Users" stage={6} />)}
        <Route path={ROUTES.changePassword} element={<ChangePasswordPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    {detail && <MaterialDetailModal key={detail.params.id} id={detail.params.id!} initialTab={state?.tab} onClose={closeDetail} />}
    </>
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
