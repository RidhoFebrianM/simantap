import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { AlertTriangle, BadgeCheck, Boxes, Calculator, CheckCircle2, ClipboardList, Landmark, Package, Plus, Recycle } from 'lucide-react';
import { BIDANG_MATERIAL, effectiveKlasifikasi, formatRupiah, formatTanggal, KLASIFIKASI, STATUS, STATUSES } from '@simantap/shared';
import { BarList, Donut, type Datum } from '../components/charts';
import { cx, EmptyState, IdleChip, KlasifikasiBadge, KondisiBadge, lokasiLabel, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { useCurrentUser, useOpenMaterial, useSummary } from '../hooks/data';
import { ROUTES } from '../lib/nav';

// Warna isi grafik = token PRD §11.2 (status §4.2, klasifikasi). Teks tetap netral.
const STATUS_FILL: Record<keyof typeof STATUS, string> = {
  MENUNGGU_VALIDASI_AKUNTANSI: '#f59e0b',
  MENUNGGU_APPROVAL: '#a855f7',
  DISETUJUI: '#14b8a6',
  DITOLAK: '#f43f5e',
  SELESAI: '#10b981',
};
const KLAS_FILL = { ASET_TETAP: '#3b82f6', INVENTORY: '#10b981', LIMBAH_SCRAP: '#f59e0b', BELUM_DITENTUKAN: '#94a3b8' } as const;

function Kpi({ icon, label, value, sub, tone, to }: { icon: ReactNode; label: string; value: ReactNode; sub?: ReactNode; tone: string; to?: string }) {
  const body = (
    <>
      <span className={cx('hidden size-10 shrink-0 place-items-center rounded-lg sm:grid', tone)}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-xs text-slate-500">{label}</span>
        <span className="block text-2xl leading-tight font-bold text-slate-900 tabular-nums">{value}</span>
        {sub && <span className="block truncate text-xs text-slate-500">{sub}</span>}
      </span>
    </>
  );
  const cls = 'flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4';
  return to ? (
    <Link to={to} className={cx(cls, 'transition-colors hover:border-blue-300 hover:bg-blue-50/40')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const ChartCard = ({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) => (
  <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <h2 className="font-semibold text-slate-900">{title}</h2>
    <p className="mb-4 text-xs text-slate-500">{subtitle}</p>
    {children}
  </section>
);

export function DashboardPage() {
  const { user } = useCurrentUser();
  const q = useSummary();
  const navigate = useNavigate();
  const openMaterial = useOpenMaterial();
  const canInput = user.role === 'OPERATOR' || user.role === 'ADMIN';
  const db = (params: Record<string, string>) => navigate(`${ROUTES.database}?${new URLSearchParams(params)}`);

  const header = (
    <PageHeader
      title="Dashboard Inventarisasi Material"
      subtitle="Ringkasan material idle/rusak PLN Indonesia Power UBP Kepulauan Riau."
      actions={
        <>
          {canInput && (
            <Link to={ROUTES.inventory} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              <Plus className="size-4" aria-hidden /> Tambah Material
            </Link>
          )}
          {(user.role === 'AKUNTANSI' || user.role === 'ADMIN') && (
            <Link to={ROUTES.validation} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50">
              Validasi Akuntansi ({q.data?.counts.validasi ?? 0})
            </Link>
          )}
          {(user.role === 'MANAJEMEN' || user.role === 'ADMIN') && (
            <Link to={ROUTES.approval} className="inline-flex items-center gap-1.5 rounded-lg border border-purple-300 bg-white px-3 py-2 text-sm font-medium text-purple-800 hover:bg-purple-50">
              Approval Manajemen ({q.data?.counts.approval ?? 0})
            </Link>
          )}
        </>
      }
    />
  );

  if (q.isPending)
    return (
      <>
        {header}
        <p className="flex items-center gap-2 py-10 text-sm text-slate-500">
          <Spinner /> Memuat ringkasan…
        </p>
      </>
    );
  if (q.isError)
    return (
      <>
        {header}
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {q.error.message}
        </p>
      </>
    );

  const { summary: s, latest } = q.data;
  if (s.total === 0)
    return (
      <>
        {header}
        <EmptyState icon={<Package className="size-10 text-slate-300" aria-hidden />} title="Belum Ada Data Material">
          {canInput ? (
            <Link to={ROUTES.inventory} className="mt-2 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              + Input Material Pertama
            </Link>
          ) : (
            'Material yang diinput bidang Operasi/Pemeliharaan akan tampil di sini.'
          )}
        </EmptyState>
      </>
    );

  const statusData: Datum[] = STATUSES.map((k) => ({ key: k, label: STATUS[k].label, value: s.byStatus[k], color: STATUS_FILL[k] }));
  const klasData: Datum[] = (['ASET_TETAP', 'INVENTORY', 'LIMBAH_SCRAP', 'BELUM_DITENTUKAN'] as const)
    .filter((k) => k !== 'BELUM_DITENTUKAN' || s.byKlasifikasi[k] > 0)
    .map((k) => ({ key: k, label: KLASIFIKASI[k].label, value: s.byKlasifikasi[k], color: KLAS_FILL[k] }));
  // Umur idle: urutan ordinal, satu hue (terang → gelap) sesuai besarnya umur.
  const idleData: Datum[] = [
    { key: 'fresh', label: '< 1 bulan', value: s.byIdle.FRESH, color: '#fca5a5' },
    { key: 'medium', label: '1–3 bulan', value: s.byIdle.MEDIUM, color: '#ef4444' },
    { key: 'urgent', label: '> 3 bulan', value: s.byIdle.URGENT, color: '#991b1b' },
  ];
  const bidangData: Datum[] = (['PEMELIHARAAN', 'OPERASI'] as const).map((k) => ({ key: k, label: BIDANG_MATERIAL[k], value: s.byBidang[k], color: '#2563eb' }));

  return (
    <>
      {header}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi icon={<Boxes className="size-5" />} tone="bg-blue-50 text-blue-600" label="Total Material" value={s.total} sub={formatRupiah(s.totalNilai)} to={ROUTES.database} />
        <Kpi icon={<Calculator className="size-5" />} tone="bg-amber-50 text-amber-600" label="Validasi Akuntansi" value={s.byStatus.MENUNGGU_VALIDASI_AKUNTANSI} sub="menunggu validasi" to={ROUTES.validation} />
        <Kpi icon={<BadgeCheck className="size-5" />} tone="bg-purple-50 text-purple-600" label="Approval Manajer" value={s.byStatus.MENUNGGU_APPROVAL} sub="menunggu persetujuan" to={ROUTES.approval} />
        <Kpi icon={<AlertTriangle className="size-5" />} tone="bg-red-50 text-red-600" label="Idle > 3 Bulan" value={s.urgent} sub={`${formatRupiah(s.urgentNilai)} terikat`} to={`${ROUTES.monitoring}?tab=idle`} />
        <Kpi icon={<Landmark className="size-5" />} tone="bg-blue-50 text-blue-600" label="Aset Tetap" value={s.byKlasifikasi.ASET_TETAP} to={`${ROUTES.database}?klasifikasi=ASET_TETAP`} />
        <Kpi icon={<ClipboardList className="size-5" />} tone="bg-emerald-50 text-emerald-600" label="Inventory (Stock)" value={s.byKlasifikasi.INVENTORY} to={`${ROUTES.database}?klasifikasi=INVENTORY`} />
        <Kpi icon={<Recycle className="size-5" />} tone="bg-amber-50 text-amber-600" label="Limbah/Scrap" value={s.byKlasifikasi.LIMBAH_SCRAP} to={`${ROUTES.database}?klasifikasi=LIMBAH_SCRAP`} />
        <Kpi icon={<CheckCircle2 className="size-5" />} tone="bg-emerald-50 text-emerald-600" label="Sudah Diproses" value={s.diproses} sub="disetujui + selesai" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Status Material" subtitle="Posisi material pada alur SIMANTAP · klik untuk memfilter">
          <BarList data={statusData} onSelect={(k) => db({ status: k })} />
        </ChartCard>
        <ChartCard title="Klasifikasi Material" subtitle="Klasifikasi final, atau awal bila belum divalidasi">
          <Donut data={klasData} centerLabel="material" onSelect={(k) => db({ klasifikasi: k })} />
        </ChartCard>
        <ChartCard title="Umur Idle Material" subtitle="Seluruh material, termasuk yang sudah selesai/ditolak">
          <BarList data={idleData} onSelect={(k) => db({ idle: k })} />
        </ChartCard>
        <ChartCard title="Bidang Penginput" subtitle="Asal usulan material">
          <BarList data={bidangData} onSelect={(k) => db({ bidang: k })} />
        </ChartCard>
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="font-semibold text-slate-900">Material Terbaru</h2>
          <Link to={ROUTES.database} className="text-sm font-medium text-blue-600 hover:underline">
            Lihat Seluruh Database ({s.total})
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                {['No', 'Kode', 'Nama', 'Bidang', 'Kondisi', 'Klasifikasi', 'Status', 'Tanggal Input', ''].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {latest.map((m, i) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 text-slate-500">{i + 1}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="font-semibold text-blue-700">{m.kodeMaterial}</span>
                    <span className="block text-xs text-slate-500">{m.nomorAset || 'Non-Aset'}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                      {m.namaMaterial} {m.lamaIdleBulan > 3 && <IdleChip bulan={m.lamaIdleBulan} />}
                    </span>
                    <span className="block text-xs text-slate-500">{lokasiLabel(m)}</span>
                  </td>
                  <td className="px-3 py-2.5">{BIDANG_MATERIAL[m.bidang]}</td>
                  <td className="px-3 py-2.5"><KondisiBadge kondisi={m.kondisi} /></td>
                  <td className="px-3 py-2.5"><KlasifikasiBadge k={effectiveKlasifikasi(m)} /></td>
                  <td className="px-3 py-2.5"><StatusBadge status={m.status} /></td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{formatTanggal(m.createdAt)}</td>
                  <td className="px-3 py-2.5 text-right">
                    <button onClick={() => openMaterial(m.id)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
