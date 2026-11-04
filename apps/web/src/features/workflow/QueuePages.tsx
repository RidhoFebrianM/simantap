import { useState, type ReactNode } from 'react';
import { BadgeCheck, CheckCircle2, Eye, History, Package, ShieldCheck, XCircle } from 'lucide-react';
import { BIDANG_MATERIAL, canAct, formatRupiah, KLASIFIKASI, type Status } from '@simantap/shared';
import { Modal } from '../../components/Modal';
import { EmptyState, IdleChip, KlasifikasiBadge, KondisiBadge, lokasiLabel, PageHeader, Spinner } from '../../components/ui';
import { useCurrentUser, useMaterialQueue, useOpenMaterial } from '../../hooks/data';
import type { MaterialListItem } from '../../lib/types';
import { ApproveForm, RejectForm, ValidateForm } from './ActionForms';

function Photo({ m }: { m: MaterialListItem }) {
  return m.files[0] ? (
    <img src={`/api/files/${m.files[0].id}`} alt="" loading="lazy" className="size-24 shrink-0 rounded-lg border border-slate-200 object-cover sm:size-28" />
  ) : (
    <span className="grid size-24 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400 sm:size-28">
      <Package className="size-8" aria-hidden />
    </span>
  );
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-[11px] text-slate-500 uppercase">{label}</dt>
    <dd className="text-sm font-medium text-slate-900">{children}</dd>
  </div>
);

function CardHead({ m }: { m: MaterialListItem }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
        <span className="font-semibold text-blue-700">{m.kodeMaterial}</span>
        <span>{m.nomorAset || 'Non-Aset'}</span>
        <span>· {BIDANG_MATERIAL[m.bidang]}</span>
        <IdleChip bulan={m.lamaIdleBulan} />
      </p>
      <p className="mt-1 font-semibold text-slate-900">{m.namaMaterial}</p>
      <p className="text-xs text-slate-500">{lokasiLabel(m)}</p>
    </div>
  );
}

function Queue({ status, children }: { status: Status; children: (items: MaterialListItem[], meta: { total: number; totalNilai: number }) => ReactNode }) {
  const q = useMaterialQueue(status);
  if (q.isPending)
    return (
      <p className="flex items-center gap-2 py-10 text-sm text-slate-500">
        <Spinner /> Memuat antrean…
      </p>
    );
  if (q.isError)
    return (
      <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
        {q.error.message}
      </p>
    );
  return <>{children(q.data.items, q.data)}</>;
}

const Stat = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
    <p className="text-xs text-slate-500">{label}</p>
    <p className="text-lg font-bold text-slate-900">{value}</p>
  </div>
);

const MorePerPage = ({ shown, total }: { shown: number; total: number }) =>
  total > shown ? <p className="text-center text-xs text-slate-500">Menampilkan {shown} item terlama dari {total}. Selesaikan antrean ini untuk menampilkan sisanya.</p> : null;

const GUIDE = [
  { k: 'ASET_TETAP', text: 'Usulan Penghapusan Aset Tetap ke Kantor Pusat' },
  { k: 'INVENTORY', text: 'Penyesuaian Stock/Buffer Stock Gudang Sentral atau mutasi inter-unit' },
  { k: 'LIMBAH_SCRAP', text: 'Usulan Paket Lelang Scrap' },
] as const;

// P-04
export function ValidationPage() {
  const { user } = useCurrentUser();
  const openMaterial = useOpenMaterial();
  const [target, setTarget] = useState<MaterialListItem | null>(null);
  const canValidate = canAct('validate', user.role, 'MENUNGGU_VALIDASI_AKUNTANSI');

  return (
    <>
      <PageHeader eyebrow="Modul Khusus Akuntansi" title="Validasi Klasifikasi Material" subtitle="Tetapkan klasifikasi final dan tindakan eksekusi sebelum diajukan ke Manajemen." />
      <Queue status="MENUNGGU_VALIDASI_AKUNTANSI">
        {(items, meta) => (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr]">
              <Stat label="Antrean validasi" value={`${meta.total} material`} />
              <Stat label="Total nilai antrean" value={formatRupiah(meta.totalNilai)} />
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 sm:col-span-2 lg:col-span-1">
                <p className="mb-1 font-semibold">Panduan klasifikasi</p>
                <ul className="space-y-0.5">
                  {GUIDE.map((g) => (
                    <li key={g.k}>
                      <strong>{KLASIFIKASI[g.k].label}</strong> → {g.text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {items.length === 0 ? (
              <EmptyState icon={<CheckCircle2 className="size-10 text-emerald-500" aria-hidden />} title="Seluruh Material Telah Selesai Divalidasi!">
                Tidak ada material yang menunggu validasi akuntansi.
              </EmptyState>
            ) : (
              <ul className="grid gap-4 lg:grid-cols-2">
                {items.map((m) => (
                  <li key={m.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex gap-4">
                      <Photo m={m} />
                      <CardHead m={m} />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3">
                      <Fact label="Jumlah">
                        {m.jumlah} {m.satuan}
                      </Fact>
                      <Fact label="Kondisi">
                        <KondisiBadge kondisi={m.kondisi} />
                      </Fact>
                      <Fact label="Nilai">{formatRupiah(m.nilaiEstimasi)}</Fact>
                      <Fact label="Klasifikasi awal">
                        <KlasifikasiBadge k={m.klasifikasiAwal} />
                      </Fact>
                    </dl>
                    <p className="mt-3 line-clamp-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                      <span className="text-xs text-slate-500">Alasan idle:</span> {m.alasanIdle}
                    </p>
                    <div className="mt-auto flex flex-wrap justify-end gap-2 pt-4">
                      <button onClick={() => openMaterial(m.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                        <Eye className="size-4" aria-hidden /> Rincian Lengkap
                      </button>
                      {canValidate && (
                        <button onClick={() => setTarget(m)} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-700">
                          <ShieldCheck className="size-4" aria-hidden /> Validasi Sekarang
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <MorePerPage shown={items.length} total={meta.total} />
          </div>
        )}
      </Queue>

      <Modal open={!!target} onClose={() => setTarget(null)} size="lg" title={target ? `Validasi ${target.kodeMaterial}` : ''}>
        {target && (
          <>
            <p className="mb-4 text-sm text-slate-600">
              {target.namaMaterial} · {formatRupiah(target.nilaiEstimasi)} · klasifikasi awal <strong>{KLASIFIKASI[target.klasifikasiAwal].label}</strong>
            </p>
            <ValidateForm material={target} onDone={() => setTarget(null)} />
          </>
        )}
      </Modal>
    </>
  );
}

// P-05
export function ApprovalPage() {
  const { user } = useCurrentUser();
  const openMaterial = useOpenMaterial();
  const [target, setTarget] = useState<{ m: MaterialListItem; action: 'approve' | 'reject' } | null>(null);
  const canDecide = canAct('approve', user.role, 'MENUNGGU_APPROVAL');

  return (
    <>
      <PageHeader eyebrow="Modul Manajemen Unit" title="Persetujuan (Approval) Usulan Material" subtitle="Tinjau hasil telaah Akuntansi lalu setujui atau tolak usulan." />
      <Queue status="MENUNGGU_APPROVAL">
        {(items, meta) => (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Stat label="Usulan menunggu persetujuan" value={`${meta.total} usulan`} />
              <Stat label="Total Nilai Exposure" value={formatRupiah(meta.totalNilai)} />
            </div>
            {items.length === 0 ? (
              <EmptyState icon={<BadgeCheck className="size-10 text-emerald-500" aria-hidden />} title="Tidak Ada Usulan Menunggu Persetujuan">
                Semua usulan sudah diputuskan.
              </EmptyState>
            ) : (
              <ul className="grid gap-4 lg:grid-cols-2">
                {items.map((m) => (
                  <li key={m.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex gap-4">
                      <Photo m={m} />
                      <CardHead m={m} />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3">
                      <Fact label="Kuantitas">
                        {m.jumlah} {m.satuan}
                      </Fact>
                      <Fact label="Kondisi">
                        <KondisiBadge kondisi={m.kondisi} />
                      </Fact>
                    </dl>
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
                      <p className="mb-2 text-xs font-semibold text-amber-900 uppercase">Hasil Telaah Akuntansi</p>
                      <dl className="grid grid-cols-2 gap-2">
                        <Fact label="Nilai">{formatRupiah(m.nilaiEstimasi)}</Fact>
                        <Fact label="Klasifikasi final">{m.klasifikasiFinal && <KlasifikasiBadge k={m.klasifikasiFinal} />}</Fact>
                      </dl>
                      {m.tindakanEksekusi && <p className="mt-2 text-amber-900">{m.tindakanEksekusi}</p>}
                      {m.catatanAkuntansi && <p className="mt-1 text-xs text-amber-800">“{m.catatanAkuntansi}”</p>}
                    </div>
                    <div className="mt-auto flex flex-wrap justify-end gap-2 pt-4">
                      <button onClick={() => openMaterial(m.id, 'timeline')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                        <History className="size-4" aria-hidden /> Buka Audit Trail &amp; Timeline Lengkap
                      </button>
                      {canDecide && (
                        <>
                          <button onClick={() => setTarget({ m, action: 'reject' })} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50">
                            <XCircle className="size-4" aria-hidden /> REJECT
                          </button>
                          <button onClick={() => setTarget({ m, action: 'approve' })} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700">
                            <CheckCircle2 className="size-4" aria-hidden /> APPROVE USULAN
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <MorePerPage shown={items.length} total={meta.total} />
          </div>
        )}
      </Queue>

      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={target ? `${target.action === 'approve' ? 'Setujui' : 'Tolak'} Usulan ${target.m.kodeMaterial}` : ''}
      >
        {target && (
          <>
            <p className="mb-4 text-sm text-slate-600">
              {target.m.namaMaterial} · {formatRupiah(target.m.nilaiEstimasi)}
            </p>
            {target.action === 'approve' ? <ApproveForm material={target.m} onDone={() => setTarget(null)} /> : <RejectForm material={target.m} onDone={() => setTarget(null)} />}
          </>
        )}
      </Modal>
    </>
  );
}
