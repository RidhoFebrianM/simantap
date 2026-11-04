import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, ArrowUpDown, Eye, FileSpreadsheet, FileText, Package, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';
import {
  BIDANG_MATERIAL,
  BIDANG_MATERIALS,
  effectiveKlasifikasi,
  formatRupiah,
  formatTanggal,
  KLASIFIKASI,
  KLASIFIKASIS,
  KONDISI,
  KONDISIS,
  STATUS,
  STATUSES,
} from '@simantap/shared';
import { Button, Pagination, SearchBox, Select, setParam } from '../components/controls';
import { Modal } from '../components/Modal';
import { cx, EmptyState, IdleChip, KlasifikasiBadge, KondisiBadge, lokasiLabel, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { exportMaterialsExcel, exportMaterialsPdf } from '../features/material/materialExport';
import { invalidateData, useCurrentUser, useOpenMaterial } from '../hooks/data';
import { api } from '../lib/api';
import { ROUTES } from '../lib/nav';
import type { MaterialListItem, Page } from '../lib/types';

const FILTERS = [
  { key: 'status', label: 'Status', options: STATUSES.map((s) => ({ value: s, label: STATUS[s].label })) },
  { key: 'bidang', label: 'Bidang', options: BIDANG_MATERIALS.map((b) => ({ value: b, label: BIDANG_MATERIAL[b] })) },
  { key: 'klasifikasi', label: 'Klasifikasi', options: KLASIFIKASIS.map((k) => ({ value: k, label: KLASIFIKASI[k].label })) },
  { key: 'kondisi', label: 'Kondisi', options: KONDISIS.map((k) => ({ value: k, label: KONDISI[k].label })) },
  {
    key: 'idle',
    label: 'Umur Idle',
    options: [
      { value: 'fresh', label: '< 1 bulan' },
      { value: 'medium', label: '1–3 bulan' },
      { value: 'urgent', label: '> 3 bulan' },
    ],
  },
];
const FILTER_KEYS = ['q', ...FILTERS.map((f) => f.key)];

// Ringkasan filter aktif untuk kepala PDF.
const describeFilters = (p: URLSearchParams) =>
  [p.get('q') && `Cari "${p.get('q')}"`, ...FILTERS.map((f) => p.get(f.key) && `${f.label}: ${f.options.find((o) => o.value === p.get(f.key))?.label}`)].filter(Boolean).join(' · ');

function SortHeader({ field, label, params, onSort }: { field: string; label: string; params: URLSearchParams; onSort: (f: string, o: string) => void }) {
  const active = (params.get('sort') ?? 'createdAt') === field;
  const order = params.get('order') ?? (params.get('sort') ? 'asc' : 'desc');
  const Icon = !active ? ArrowUpDown : order === 'asc' ? ArrowUp : ArrowDown;
  return (
    <button onClick={() => onSort(field, active && order === 'asc' ? 'desc' : 'asc')} className="inline-flex items-center gap-1 font-semibold hover:text-slate-900" aria-label={`Urutkan ${label}`}>
      {label} <Icon className={cx('size-3.5', active ? 'text-blue-600' : 'text-slate-400')} aria-hidden />
    </button>
  );
}

export function DatabasePage() {
  const { user } = useCurrentUser();
  const [params, setParams] = useSearchParams();
  const openMaterial = useOpenMaterial();
  const qc = useQueryClient();
  const [toDelete, setToDelete] = useState<MaterialListItem | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const page = Number(params.get('page') ?? 1);

  const list = useQuery({
    queryKey: ['materials', 'list', params.toString()],
    queryFn: () => api<Page<MaterialListItem>>(`/materials?${params}`),
    placeholderData: keepPreviousData,
  });

  const del = useMutation({
    mutationFn: (id: string) => api(`/materials/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(`Material ${toDelete?.kodeMaterial} dihapus dari daftar aktif`);
      setToDelete(null);
      invalidateData(qc);
    },
    onError: (e) => toast.error(e.message),
  });

  const runExport = async (kind: 'excel' | 'pdf' | 'print') => {
    setExporting(kind);
    try {
      const n = kind === 'excel' ? await exportMaterialsExcel(params) : await exportMaterialsPdf(params, describeFilters(params), kind === 'print');
      if (kind !== 'print') toast.success(`${n} baris diekspor ke ${kind === 'excel' ? 'Excel' : 'PDF'}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Ekspor gagal');
    } finally {
      setExporting(null);
    }
  };

  const update = (key: string, value: string) => setParams(setParam(params, key, value));
  const onSort = (sort: string, order: string) => setParams(setParam(setParam(params, 'sort', sort), 'order', order));
  const hasFilter = FILTER_KEYS.some((k) => params.get(k));
  const canInput = user.role === 'OPERATOR' || user.role === 'ADMIN';
  const data = list.data;

  return (
    <>
      <PageHeader
        title="Database Material"
        subtitle="Seluruh material idle/rusak yang tercatat di SIMANTAP."
        actions={
          <>
            {canInput && (
              <Link to={ROUTES.inventory} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                <Plus className="size-4" aria-hidden /> Tambah Material
              </Link>
            )}
            <Button onClick={() => runExport('excel')} disabled={!!exporting || !data?.total}>
              {exporting === 'excel' ? <Spinner /> : <FileSpreadsheet className="size-4 text-emerald-600" aria-hidden />} Excel
            </Button>
            <Button onClick={() => runExport('pdf')} disabled={!!exporting || !data?.total}>
              {exporting === 'pdf' ? <Spinner /> : <FileText className="size-4 text-rose-600" aria-hidden />} PDF
            </Button>
            <Button onClick={() => runExport('print')} disabled={!!exporting || !data?.total}>
              {exporting === 'print' ? <Spinner /> : <Printer className="size-4" aria-hidden />} Print
            </Button>
          </>
        }
      />

      <div className="mb-4 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[2fr_repeat(5,1fr)_auto]">
          <SearchBox value={params.get('q') ?? ''} onChange={(v) => update('q', v)} placeholder="Cari kode, nama, no. aset, lokasi, PIC" className="sm:col-span-2 lg:col-span-4 xl:col-span-1" />
          {FILTERS.map((f) => (
            <Select key={f.key} label={f.label} value={params.get(f.key) ?? ''} onChange={(v) => update(f.key, v)} options={f.options} />
          ))}
          <Button onClick={() => setParams(new URLSearchParams())} disabled={!hasFilter}>
            <RotateCcw className="size-4" aria-hidden /> Reset Filter
          </Button>
        </div>
      </div>

      {list.isPending ? (
        <p className="flex items-center gap-2 py-10 text-sm text-slate-500">
          <Spinner /> Memuat data material…
        </p>
      ) : list.isError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {list.error.message}
        </p>
      ) : data!.total === 0 ? (
        <EmptyState icon={<Package className="size-10 text-slate-300" aria-hidden />} title={hasFilter ? 'Tidak ada material yang cocok dengan filter' : 'Belum Ada Data Material'}>
          {hasFilter ? 'Ubah atau reset filter untuk melihat data lain.' : canInput && <Link to={ROUTES.inventory} className="font-medium text-blue-600 hover:underline">+ Input Material Pertama</Link>}
        </EmptyState>
      ) : (
        <div className={cx('space-y-3', list.isPlaceholderData && 'opacity-60')}>
          {/* Desktop: tabel */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block">
            {/* 14 kolom: tabel boleh di-scroll di dalam kartunya, halaman tidak. */}
            <table className="w-full min-w-[1380px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">No</th>
                  <th className="px-3 py-2.5"><SortHeader field="kodeMaterial" label="Kode" params={params} onSort={onSort} /></th>
                  <th className="px-3 py-2.5"><SortHeader field="namaMaterial" label="Nama" params={params} onSort={onSort} /></th>
                  <th className="px-3 py-2.5">Bidang</th>
                  <th className="px-3 py-2.5">Lokasi</th>
                  <th className="px-3 py-2.5 text-right">Jumlah</th>
                  <th className="px-3 py-2.5">Kondisi</th>
                  <th className="px-3 py-2.5 text-right"><SortHeader field="nilaiEstimasi" label="Nilai (Rp)" params={params} onSort={onSort} /></th>
                  <th className="px-3 py-2.5">Klasifikasi</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5"><SortHeader field="createdAt" label="Tgl Input" params={params} onSort={onSort} /></th>
                  <th className="px-3 py-2.5"><SortHeader field="lamaIdleBulan" label="Lama Idle" params={params} onSort={onSort} /></th>
                  <th className="px-3 py-2.5">PIC</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data!.items.map((m, i) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 text-slate-500">{(page - 1) * data!.pageSize + i + 1}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="font-semibold text-blue-700">{m.kodeMaterial}</span>
                      <span className="block text-xs text-slate-500">{m.nomorAset || 'Non-Aset'}</span>
                    </td>
                    <td className="max-w-72 min-w-56 px-3 py-2.5">
                      <span className="line-clamp-2 font-medium text-slate-900">{m.namaMaterial}</span>
                      <span className="block text-xs text-slate-500">{m.category.name}</span>
                    </td>
                    <td className="px-3 py-2.5">{BIDANG_MATERIAL[m.bidang]}</td>
                    <td className="max-w-48 min-w-40 px-3 py-2.5 text-slate-600">{lokasiLabel(m)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {m.jumlah} {m.satuan}
                    </td>
                    <td className="px-3 py-2.5"><KondisiBadge kondisi={m.kondisi} /></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">{formatRupiah(m.nilaiEstimasi).replace('Rp ', '')}</td>
                    <td className="px-3 py-2.5"><KlasifikasiBadge k={effectiveKlasifikasi(m)} /></td>
                    <td className="px-3 py-2.5"><StatusBadge status={m.status} /></td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{formatTanggal(m.createdAt)}</td>
                    <td className="px-3 py-2.5"><IdleChip bulan={m.lamaIdleBulan} /></td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{m.inputBy.name}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => openMaterial(m.id)} className="rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700" aria-label={`Detail ${m.kodeMaterial}`}>
                          <Eye className="size-4" />
                        </button>
                        {user.role === 'ADMIN' && (
                          <button onClick={() => setToDelete(m)} className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700" aria-label={`Hapus ${m.kodeMaterial}`}>
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: kartu (FR-DB-08) */}
          <ul className="space-y-3 md:hidden">
            {data!.items.map((m) => (
              <li key={m.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs">
                      <span className="font-semibold text-blue-700">{m.kodeMaterial}</span> <span className="text-slate-500">{m.nomorAset || 'Non-Aset'}</span>
                    </p>
                    <p className="font-semibold text-slate-900">{m.namaMaterial}</p>
                    <p className="text-xs text-slate-500">
                      {BIDANG_MATERIAL[m.bidang]} · {lokasiLabel(m)}
                    </p>
                  </div>
                  <IdleChip bulan={m.lamaIdleBulan} />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <StatusBadge status={m.status} />
                  <KondisiBadge kondisi={m.kondisi} />
                  <KlasifikasiBadge k={effectiveKlasifikasi(m)} />
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="text-sm">
                    <span className="font-semibold">{formatRupiah(m.nilaiEstimasi)}</span>
                    <span className="block text-xs text-slate-500">
                      {m.jumlah} {m.satuan} · {formatTanggal(m.createdAt)} · {m.inputBy.name}
                    </span>
                  </p>
                  <div className="flex gap-1">
                    {user.role === 'ADMIN' && (
                      <button onClick={() => setToDelete(m)} className="rounded-lg border border-rose-200 p-2 text-rose-600" aria-label={`Hapus ${m.kodeMaterial}`}>
                        <Trash2 className="size-4" />
                      </button>
                    )}
                    <button onClick={() => openMaterial(m.id)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700">
                      Detail
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <Pagination page={page} pageSize={data!.pageSize} total={data!.total} onPage={(p) => setParams(setParam(params, 'page', String(p)))} noun="data material" />
        </div>
      )}

      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Hapus Material?"
        footer={
          <>
            <Button onClick={() => setToDelete(null)}>Batal</Button>
            <button onClick={() => del.mutate(toDelete!.id)} disabled={del.isPending} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60">
              {del.isPending ? <Spinner /> : <Trash2 className="size-4" aria-hidden />} Hapus
            </button>
          </>
        }
      >
        {toDelete && (
          <p className="text-sm text-slate-600">
            <strong>{toDelete.kodeMaterial}</strong> – {toDelete.namaMaterial} akan dihapus dari daftar aktif. Riwayatnya tetap tersimpan di Activity Log untuk keperluan audit.
          </p>
        )}
      </Modal>
    </>
  );
}
