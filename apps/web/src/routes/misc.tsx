import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Construction, ShieldX } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { ROUTES } from '../lib/nav';

// shortcut: kerangka halaman selama pengembangan bertahap (PRD §14); tiap halaman diganti modul aslinya di tahap yang disebut.
export const Placeholder = ({ eyebrow, title, subtitle, stage }: { eyebrow?: string; title: string; subtitle?: string; stage: number }) => (
  <>
    <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <Construction className="size-10 text-slate-300" aria-hidden />
      <p className="mt-3 text-sm text-slate-500">Modul ini dibangun pada Tahap {stage} pengembangan SIMANTAP.</p>
    </div>
  </>
);

const Message = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
    {icon}
    <h1 className="mt-3 text-lg font-semibold text-slate-900">{title}</h1>
    <p className="mt-1 text-sm text-slate-500">{children}</p>
    <Link to={ROUTES.dashboard} className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
      Kembali ke Dashboard
    </Link>
  </div>
);

export const AccessDenied = () => (
  <Message icon={<ShieldX className="size-10 text-rose-400" aria-hidden />} title="Akses Ditolak">
    Peran Anda tidak memiliki akses ke halaman ini.
  </Message>
);

export const NotFound = () => (
  <Message icon={<Construction className="size-10 text-slate-300" aria-hidden />} title="Halaman Tidak Ditemukan">
    Alamat yang Anda buka tidak tersedia.
  </Message>
);
