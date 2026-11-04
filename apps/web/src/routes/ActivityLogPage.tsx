import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowRight, FileSpreadsheet, History, RotateCcw } from 'lucide-react';
import { ACTION_TYPE, formatTanggalWaktu, ROLE, ROLES, STATUS, type ActionType, type Role, type Status } from '@simantap/shared';
import { Button, Pagination, SearchBox, Select, setParam } from '../components/controls';
import { cx, EmptyState, PageHeader, RoleBadge, Spinner } from '../components/ui';
import { useOpenMaterial } from '../hooks/data';
import { api } from '../lib/api';
import { dateStamp, exportExcel } from '../lib/export';

interface Log {
  id: string;
  timestamp: string;
  userName: string;
  userRole: Role;
  actionType: ActionType;
  activity: string;
  materialId: string | null;
  materialKode: string | null;
  materialNama: string | null;
  statusSebelum: Status | null;
  statusSesudah: Status | null;
  catatan: string | null;
  material: { deletedAt: string | null } | null;
}
type LogPage = { items: Log[]; total: number; page: number; pageSize: number };

const FILTER_KEYS = ['q', 'role', 'actionType'];
const statusLabel = (s: Status | null) => (s ? STATUS[s].label : '–');

export function ActivityLogPage() {
  const [params, setParams] = useSearchParams();
  const openMaterial = useOpenMaterial();
  const [exporting, setExporting] = useState(false);
  const page = Number(params.get('page') ?? 1);
  const list = useQuery({
    queryKey: ['activity-logs', params.toString()],
    queryFn: () => api<LogPage>(`/activity-logs?${params}`),
    placeholderData: keepPreviousData,
  });
  const update = (k: string, v: string) => setParams(setParam(params, k, v));
  const hasFilter = FILTER_KEYS.some((k) => params.get(k));

  // FR-LOG-04
  const exportXlsx = async () => {
    setExporting(true);
    try {
      const p = new URLSearchParams(params);
      p.delete('page');
      p.set('all', '1');
      const { items } = await api<LogPage>(`/activity-logs?${p}`);
      await exportExcel({
        filename: `SIMANTAP_Audit_Trail_${dateStamp()}.xlsx`,
        sheet: 'Audit Trail',
        title: ['PLN INDONESIA POWER - UBP KEPULAUAN RIAU', 'RIWAYAT AKTIVITAS & AUDIT TRAIL (SIMANTAP)', `Dicetak ${formatTanggalWaktu(new Date())} WIB · ${items.length} entri`],
        rows: items,
        columns: [
          { header: 'No', value: (_l, i) => i + 1, width: 6 },
          { header: 'Waktu (WIB)', value: (l) => formatTanggalWaktu(l.timestamp), width: 20 },
          { header: 'Kode Material', value: (l) => l.materialKode ?? '', width: 16 },
          { header: 'Nama Material', value: (l) => l.materialNama ?? '', width: 32 },
          { header: 'Aksi', value: (l) => l.activity, width: 32 },
          { header: 'Jenis Aksi', value: (l) => ACTION_TYPE[l.actionType], width: 18 },
          { header: 'Petugas', value: (l) => l.userName, width: 22 },
          { header: 'Peran', value: (l) => ROLE[l.userRole]?.label ?? l.userRole, width: 12 },
          { header: 'Status Sebelum', value: (l) => (l.statusSebelum ? STATUS[l.statusSebelum].label : ''), width: 26 },
          { header: 'Status Sesudah', value: (l) => (l.statusSesudah ? STATUS[l.statusSesudah].label : ''), width: 26 },
          { header: 'Rincian', value: (l) => l.catatan ?? '', width: 40 },
        ],
      });
      toast.success(`${items.length} entri audit diekspor`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Ekspor gagal');
    } finally {
      setExporting(false);
    }
  };

  const KodeCell = ({ l }: { l: Log }) =>
    !l.materialKode ? (
      <span className="text-slate-400">–</span>
    ) : l.materialId && !l.material?.deletedAt ? (
      <button onClick={() => openMaterial(l.materialId!)} className="font-semibold text-blue-700 hover:underline">
        {l.materialKode}
      </button>
    ) : (
      <span className="font-semibold text-slate-500" title="Material sudah dihapus">
        {l.materialKode} <span className="text-xs font-normal">(dihapus)</span>
      </span>
    );

  return (
    <>
      <PageHeader
        eyebrow="Kepatuhan Audit & Transparansi"
        title="Riwayat Aktivitas & Audit Trail"
        subtitle="Setiap perubahan tercatat dengan pelaku dan waktu; log tidak dapat diubah atau dihapus."
        actions={
          <Button onClick={exportXlsx} disabled={exporting || !list.data?.total}>
            {exporting ? <Spinner /> : <FileSpreadsheet className="size-4 text-emerald-600" aria-hidden />} Ekspor Excel
          </Button>
        }
      />
      <div className="mb-4 grid gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <SearchBox value={params.get('q') ?? ''} onChange={(v) => update('q', v)} placeholder="Cari kode material, petugas, rincian" className="sm:col-span-2 lg:col-span-1" />
        <Select label="Peran" value={params.get('role') ?? ''} onChange={(v) => update('role', v)} options={ROLES.map((r) => ({ value: r, label: ROLE[r].label }))} />
        <Select label="Jenis Aksi" value={params.get('actionType') ?? ''} onChange={(v) => update('actionType', v)} options={Object.entries(ACTION_TYPE).map(([value, label]) => ({ value, label }))} />
        <Button onClick={() => setParams(new URLSearchParams())} disabled={!hasFilter}>
          <RotateCcw className="size-4" aria-hidden /> Reset
        </Button>
      </div>

      {list.isPending ? (
        <p className="flex items-center gap-2 py-10 text-sm text-slate-500">
          <Spinner /> Memuat audit trail…
        </p>
      ) : list.isError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {list.error.message}
        </p>
      ) : list.data.total === 0 ? (
        <EmptyState icon={<History className="size-10 text-slate-300" aria-hidden />} title={hasFilter ? 'Tidak ada aktivitas yang cocok' : 'Belum ada aktivitas tercatat'} />
      ) : (
        <div className={cx('space-y-3', list.isPlaceholderData && 'opacity-60')}>
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  {['Waktu', 'Kode Material', 'Aksi', 'Petugas', 'Status', 'Rincian'].map((h) => (
                    <th key={h} className="px-3 py-2.5 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data.items.map((l) => (
                  <tr key={l.id} className="align-top hover:bg-slate-50">
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{formatTanggalWaktu(l.timestamp)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap"><KodeCell l={l} /></td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-slate-900">{l.activity}</span>
                      <span className="block text-xs text-slate-500">{ACTION_TYPE[l.actionType]}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="block whitespace-nowrap">{l.userName}</span>
                      {l.userRole in ROLE && <RoleBadge role={l.userRole} />}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {l.statusSebelum || l.statusSesudah ? (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          {statusLabel(l.statusSebelum)} <ArrowRight className="size-3" aria-label="menjadi" /> {statusLabel(l.statusSesudah)}
                        </span>
                      ) : (
                        '–'
                      )}
                    </td>
                    <td className="max-w-72 px-3 py-2.5 text-slate-600">{l.catatan ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden">
            {list.data.items.map((l) => (
              <li key={l.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <KodeCell l={l} />
                  <span className="text-xs text-slate-500">{formatTanggalWaktu(l.timestamp)}</span>
                </div>
                <p className="mt-1 font-medium text-slate-900">{l.activity}</p>
                <p className="text-xs text-slate-500">
                  {l.userName} · {ROLE[l.userRole]?.label}
                </p>
                {(l.statusSebelum || l.statusSesudah) && (
                  <p className="mt-1 text-xs text-slate-600">
                    {statusLabel(l.statusSebelum)} → {statusLabel(l.statusSesudah)}
                  </p>
                )}
                {l.catatan && <p className="mt-1 text-slate-600">{l.catatan}</p>}
              </li>
            ))}
          </ul>
          <Pagination page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => setParams(setParam(params, 'page', String(p)))} noun="entri" />
        </div>
      )}
    </>
  );
}
