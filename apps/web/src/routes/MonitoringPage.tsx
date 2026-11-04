import { useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Activity, ArrowRight, Check, X } from 'lucide-react';
import { formatRupiah, STATUS, stageProgress } from '@simantap/shared';
import { Pagination, SearchBox, setParam } from '../components/controls';
import { cx, EmptyState, IdleChip, lokasiLabel, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { useOpenMaterial, useSummary } from '../hooks/data';
import { api } from '../lib/api';
import type { MaterialListItem, Page } from '../lib/types';

// FR-MON-02: tab → filter server.
const TABS = [
  { id: 'all', label: 'Semua Material', query: {} },
  { id: 'proses', label: 'Dalam Proses', query: { status: 'MENUNGGU_VALIDASI_AKUNTANSI,MENUNGGU_APPROVAL,DISETUJUI' } },
  { id: 'idle', label: '⚠️ Idle > 3 Bulan', query: { urgent: '1' } },
  { id: 'selesai', label: 'Selesai', query: { status: 'SELESAI' } },
] as const;
type TabId = (typeof TABS)[number]['id'];

const STAGES = [
  { key: 'inventarisasi', label: 'Inventarisasi' },
  { key: 'validasi', label: 'Validasi' },
  { key: 'approval', label: 'Approval' },
  { key: 'eksekusi', label: 'Eksekusi' },
] as const;

function MonitorCard({ m }: { m: MaterialListItem }) {
  const openMaterial = useOpenMaterial();
  const s = STATUS[m.status];
  const stages = stageProgress(m.status);
  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-blue-700">{m.kodeMaterial}</span>
        <StatusBadge status={m.status} />
        {m.lamaIdleBulan > 3 && m.status !== 'SELESAI' && m.status !== 'DITOLAK' && <IdleChip bulan={m.lamaIdleBulan} />}
      </div>
      <p className="mt-1 font-semibold text-slate-900">{m.namaMaterial}</p>
      <p className="text-xs text-slate-500">
        {lokasiLabel(m)} · {formatRupiah(m.nilaiEstimasi)}
      </p>

      <div className="mt-3">
        <div className="mb-1 flex justify-between text-xs">
          <span className="text-slate-500">Progres</span>
          <span className="font-semibold text-slate-900">{s.progress}%</span>
        </div>
        <div className="h-2 rounded-full bg-slate-100" role="progressbar" aria-valuenow={s.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progres ${m.kodeMaterial}`}>
          <div className={cx('h-full rounded-full', m.status === 'DITOLAK' ? 'bg-rose-500' : m.status === 'SELESAI' ? 'bg-emerald-500' : 'bg-blue-600')} style={{ width: `${s.progress}%` }} />
        </div>
      </div>

      <ol className="mt-3 grid grid-cols-4 gap-1.5">
        {STAGES.map((st) => {
          const v = stages[st.key];
          return (
            <li key={st.key} className="text-center">
              <span
                className={cx(
                  'mx-auto grid size-7 place-items-center rounded-full text-[10px] font-bold',
                  v === null ? 'bg-rose-500 text-white' : v === 100 ? 'bg-emerald-500 text-white' : v > 0 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500',
                )}
              >
                {v === null ? <X className="size-3.5" aria-hidden /> : v === 100 ? <Check className="size-3.5" aria-hidden /> : `${v}%`}
              </span>
              <span className="mt-1 block text-[11px] leading-tight text-slate-600">{st.label}</span>
              <span className="sr-only">{v === null ? 'ditolak' : `${v}%`}</span>
            </li>
          );
        })}
      </ol>

      <button onClick={() => openMaterial(m.id, 'action')} className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
        Detail &amp; Aksi <ArrowRight className="size-4" aria-hidden />
      </button>
    </li>
  );
}

export function MonitoringPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'all') as TabId;
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 1);
  const s = useSummary().data?.summary;
  const counts: Record<TabId, number | undefined> = {
    all: s?.total,
    proses: s && s.byStatus.MENUNGGU_VALIDASI_AKUNTANSI + s.byStatus.MENUNGGU_APPROVAL + s.byStatus.DISETUJUI,
    idle: s?.urgent,
    selesai: s?.byStatus.SELESAI,
  };

  const query = new URLSearchParams({ ...TABS.find((t) => t.id === tab)!.query, ...(q && { q }), page: String(page), pageSize: '12', sort: 'lamaIdleBulan', order: 'desc' });
  const list = useQuery({
    queryKey: ['materials', 'monitoring', query.toString()],
    queryFn: () => api<Page<MaterialListItem>>(`/materials?${query}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="Monitoring & Tracking Progres Material" subtitle="Pantau posisi setiap material pada alur inventarisasi → validasi → approval → eksekusi." />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setParams(setParam(params, 'tab', t.id === 'all' ? '' : t.id))}
              className={cx('rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap', tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100')}
            >
              {t.label} <span className={cx('ml-1 text-xs', tab === t.id ? 'text-blue-100' : 'text-slate-400')}>{counts[t.id] ?? '…'}</span>
            </button>
          ))}
        </div>
        <SearchBox value={q} onChange={(v) => setParams(setParam(params, 'q', v))} placeholder="Cari kode, nama, lokasi" className="lg:w-72" />
      </div>

      {list.isPending ? (
        <p className="flex items-center gap-2 py-10 text-sm text-slate-500">
          <Spinner /> Memuat…
        </p>
      ) : list.isError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {list.error.message}
        </p>
      ) : list.data.total === 0 ? (
        <EmptyState icon={<Activity className="size-10 text-slate-300" aria-hidden />} title="Tidak ada material pada tab ini" />
      ) : (
        <div className={cx('space-y-4', list.isPlaceholderData && 'opacity-60')}>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.data.items.map((m) => (
              <MonitorCard key={m.id} m={m} />
            ))}
          </ul>
          <Pagination page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => setParams(setParam(params, 'page', String(p)))} noun="material" />
        </div>
      )}
    </>
  );
}
