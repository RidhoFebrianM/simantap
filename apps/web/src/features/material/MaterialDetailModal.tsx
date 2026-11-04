import { useState, type ReactNode } from 'react';
import { AlertTriangle, Check, Download, FileText, Package, Printer, X } from 'lucide-react';
import {
  BIDANG_MATERIAL,
  canAct,
  formatAngka,
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
  hasPendingAction,
  KLASIFIKASI,
  ROLE,
  STATUS,
  waitingRoles,
  type Role,
} from '@simantap/shared';
import { Modal } from '../../components/Modal';
import { cx, IdleChip, KlasifikasiBadge, KondisiBadge, lokasiLabel, RoleBadge, Spinner, StatusBadge } from '../../components/ui';
import { useCurrentUser, useMaterial } from '../../hooks/data';
import type { MaterialDetail, TimelineStep } from '../../lib/types';
import { ApproveForm, ExecuteForm, RejectForm, ValidateForm } from '../workflow/ActionForms';

export type DetailTab = 'detail' | 'timeline' | 'action';

const TABS: { id: DetailTab; label: string; short: string }[] = [
  { id: 'detail', label: 'Rincian & Foto Material', short: 'Rincian' },
  { id: 'timeline', label: 'Status Proses & Audit Timeline', short: 'Timeline' },
  { id: 'action', label: 'Tindakan & Keputusan', short: 'Tindakan' },
];

export function MaterialDetailModal({ id, initialTab = 'detail', onClose }: { id: string; initialTab?: DetailTab; onClose: () => void }) {
  const { user } = useCurrentUser();
  const q = useMaterial(id);
  const [tab, setTab] = useState<DetailTab>(initialTab);
  const m = q.data;
  const pending = m ? hasPendingAction(user.role, m.status) : false;

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      printable
      actions={
        m && (
          <button onClick={() => window.print()} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Cetak">
            <Printer className="size-5" />
          </button>
        )
      }
      title={
        m ? (
          <span className="block">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-blue-700">{m.kodeMaterial}</span>
              <StatusBadge status={m.status} />
            </span>
            <span className="mt-0.5 block text-base">{m.namaMaterial}</span>
            <span className="block text-xs font-normal text-slate-500">
              PLN Indonesia Power UBP Kepri • {BIDANG_MATERIAL[m.bidang]} • {lokasiLabel(m)}
            </span>
          </span>
        ) : (
          'Detail Material'
        )
      }
      footer={
        m && (
          <p className="mr-auto text-xs text-slate-500">
            Peran aktif: <strong>{ROLE[user.role].label}</strong> · ID: <span className="font-mono">{m.id}</span> · Dibuat {formatTanggalWaktu(m.createdAt)}
          </p>
        )
      }
    >
      {q.isPending ? (
        <p className="flex items-center gap-2 py-10 text-sm text-slate-500">
          <Spinner /> Memuat detail material…
        </p>
      ) : q.isError ? (
        <p className="py-10 text-center text-sm text-rose-600" role="alert">
          {q.error.message}
        </p>
      ) : (
        <>
          <div role="tablist" className="no-print -mx-5 mb-4 flex gap-1 overflow-x-auto border-b border-slate-200 px-5">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cx(
                  'relative -mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap',
                  tab === t.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800',
                )}
              >
                <span className="hidden sm:inline">{t.label}</span>
                <span className="sm:hidden">{t.short}</span>
                {t.id === 'action' && pending && <span className="absolute top-1.5 right-0.5 size-2 rounded-full bg-red-600" aria-label="Ada tindakan tertunda" />}
              </button>
            ))}
          </div>
          {tab === 'detail' && <DetailTabView m={m!} />}
          {tab === 'timeline' && <TimelineView m={m!} />}
          {tab === 'action' && <ActionView m={m!} role={user.role} />}
        </>
      )}
    </Modal>
  );
}

const Info = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs text-slate-500">{label}</dt>
    <dd className="text-sm font-medium text-slate-900">{children}</dd>
  </div>
);

const Card = ({ title, children, className }: { title: string; children: ReactNode; className?: string }) => (
  <section className={cx('rounded-xl border border-slate-200 p-4', className)}>
    <h3 className="mb-3 text-sm font-semibold text-slate-900">{title}</h3>
    {children}
  </section>
);

function DetailTabView({ m }: { m: MaterialDetail }) {
  const foto = m.files.find((f) => f.kind === 'FOTO_UTAMA');
  const docs = m.files.filter((f) => f.kind === 'DOKUMEN');
  const urgent = m.lamaIdleBulan > 3 && m.status !== 'SELESAI' && m.status !== 'DITOLAK';
  return (
    <div className="space-y-4">
      {urgent && (
        <p className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white">
          <AlertTriangle className="size-4 shrink-0" aria-hidden /> PRIORITAS DISPOSISI — material idle {formatAngka(m.lamaIdleBulan)} bulan
        </p>
      )}
      {m.status === 'DITOLAK' && m.alasanPenolakan && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          <strong>Alasan penolakan:</strong> {m.alasanPenolakan}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <Card title="Informasi Material">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Info label="Kode material">{m.kodeMaterial}</Info>
              <Info label="No. aset SAP">{m.nomorAset || 'Non-Aktiva (Persediaan/Limbah)'}</Info>
              <Info label="Kategori">{m.category.name}</Info>
              <Info label="Jumlah">
                {m.jumlah} {m.satuan}
              </Info>
              <Info label="Estimasi nilai">{formatRupiah(m.nilaiEstimasi)}</Info>
              <Info label="Bidang">{BIDANG_MATERIAL[m.bidang]}</Info>
              <Info label="Lokasi">
                {lokasiLabel(m)}
                {m.location?.unit && <span className="block text-xs font-normal text-slate-500">{m.location.unit}</span>}
              </Info>
              <Info label="PIC penginput">
                {m.inputBy.name}
                <span className="block text-xs font-normal text-slate-500">NIP {m.inputBy.nip}</span>
              </Info>
              <Info label="Tgl inventarisasi">{formatTanggal(m.tanggalInventarisasi)}</Info>
            </dl>
          </Card>
          <Card title="Kondisi & Durasi Idle">
            <div className="mb-3 flex flex-wrap gap-2">
              <KondisiBadge kondisi={m.kondisi} />
              <IdleChip bulan={m.lamaIdleBulan} />
            </div>
            <dl className="space-y-2">
              <Info label="Alasan / latar belakang idle">{m.alasanIdle}</Info>
              <Info label="Deskripsi kerusakan">{m.deskripsiKondisi}</Info>
              {m.catatanOperator && <Info label="Catatan operator lapangan">{m.catatanOperator}</Info>}
            </dl>
          </Card>
          <Card title="Klasifikasi & Telaah Akuntansi">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Info label="Klasifikasi awal">
                <KlasifikasiBadge k={m.klasifikasiAwal} />
              </Info>
              <Info label="Klasifikasi final">{m.klasifikasiFinal ? <KlasifikasiBadge k={m.klasifikasiFinal} /> : <span className="text-slate-400">Belum divalidasi</span>}</Info>
              {m.tindakanEksekusi && <Info label="Tindakan eksekusi">{m.tindakanEksekusi}</Info>}
              {m.catatanAkuntansi && <Info label="Catatan akuntansi">{m.catatanAkuntansi}</Info>}
              {m.validatedBy && (
                <Info label="Validator">
                  {m.validatedBy.name}
                  <span className="block text-xs font-normal text-slate-500">{formatTanggalWaktu(m.validatedAt!)}</span>
                </Info>
              )}
            </dl>
          </Card>
        </div>
        <Card title="Foto & Dokumen Pendukung" className="self-start">
          {foto ? (
            <a href={`/api/files/${foto.id}`} target="_blank" rel="noreferrer">
              <img src={`/api/files/${foto.id}`} alt={`Foto ${m.namaMaterial}`} className="aspect-[4/3] w-full rounded-lg border border-slate-200 object-cover" />
            </a>
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-lg bg-slate-100 text-slate-400">
              <Package className="size-10" aria-hidden />
            </div>
          )}
          <div className="mt-3 space-y-2 text-sm">
            {m.dokumenPendukungNama && (
              <p>
                <span className="text-xs text-slate-500">No. dokumen:</span> {m.dokumenPendukungNama}
              </p>
            )}
            {docs.map((d) => (
              <a key={d.id} href={`/api/files/${d.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
                <FileText className="size-4 shrink-0 text-rose-500" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{d.originalName}</span>
                <Download className="size-4 shrink-0 text-slate-400" aria-hidden />
              </a>
            ))}
            {!m.dokumenPendukungNama && !docs.length && <p className="text-xs text-slate-400">Tidak ada dokumen pendukung.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}

const STEP_ICON: Record<TimelineStep['status'], (n: number) => ReactNode> = {
  COMPLETED: () => <Check className="size-4" aria-hidden />,
  REJECTED: () => <X className="size-4" aria-hidden />,
  IN_PROGRESS: (n) => n,
  PENDING: (n) => n,
};
const STEP_COLOR: Record<TimelineStep['status'], string> = {
  COMPLETED: 'bg-emerald-500 text-white',
  REJECTED: 'bg-rose-500 text-white',
  IN_PROGRESS: 'bg-blue-600 text-white ring-4 ring-blue-100',
  PENDING: 'bg-slate-200 text-slate-500',
};
const STEP_LABEL: Record<TimelineStep['status'], string> = { COMPLETED: 'Selesai', REJECTED: 'Ditolak', IN_PROGRESS: 'Sedang berjalan', PENDING: 'Menunggu' };

function TimelineView({ m }: { m: MaterialDetail }) {
  const s = STATUS[m.status];
  return (
    <div>
      <div className="mb-6">
        <div className="mb-1 flex justify-between text-sm">
          <span className="font-medium">{s.label}</span>
          <span className="font-semibold">{s.progress}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={s.progress} aria-valuemin={0} aria-valuemax={100}>
          <div className={cx('h-full rounded-full', m.status === 'DITOLAK' ? 'bg-rose-500' : m.status === 'SELESAI' ? 'bg-emerald-500' : 'bg-blue-600')} style={{ width: `${s.progress}%` }} />
        </div>
      </div>
      <ol className="relative space-y-5">
        {m.timeline.map((t, i) => (
          <li key={t.id} className="relative flex gap-4">
            {i < m.timeline.length - 1 && <span className="absolute top-8 bottom-[-1.25rem] left-4 w-px bg-slate-200" aria-hidden />}
            <span className={cx('relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold', STEP_COLOR[t.status])}>{STEP_ICON[t.status](t.order)}</span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-slate-900">
                {t.title}
                <span className="text-xs font-normal text-slate-500">· {STEP_LABEL[t.status]}</span>
              </p>
              {(t.timestamp || t.actorName) && (
                <p className="text-xs text-slate-500">
                  {/* TL-1 = tanggal inventarisasi (tanpa jam) */}
                  {t.timestamp && (t.stepCode === 'TL-1' ? formatTanggal(t.timestamp) : formatTanggalWaktu(t.timestamp))}
                  {t.actorName && ` · ${t.actorName}${t.actorRole && t.actorRole in ROLE ? ` (${ROLE[t.actorRole as Role].label})` : ''}`}
                </p>
              )}
              {t.notes && <p className="mt-1 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{t.notes}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ActionView({ m, role }: { m: MaterialDetail; role: Role }) {
  const [decision, setDecision] = useState<'approve' | 'reject'>('approve');

  if (m.status === 'SELESAI') {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        <p className="font-semibold">Proses SIMANTAP selesai</p>
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          <Info label="No. surat / BA eksekusi">{m.nomorSuratEksekusi}</Info>
          <Info label="Diselesaikan">
            {formatTanggalWaktu(m.executedAt!)} oleh {m.executedBy?.name}
          </Info>
          {m.catatanEksekusi && <Info label="Catatan">{m.catatanEksekusi}</Info>}
        </dl>
      </div>
    );
  }
  if (m.status === 'DITOLAK') {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
        <p className="font-semibold">Usulan ditolak Manajemen</p>
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          <Info label="Alasan">{m.alasanPenolakan}</Info>
          <Info label="Diputuskan">
            {formatTanggalWaktu(m.decidedAt!)} oleh {m.decidedBy?.name}
          </Info>
        </dl>
      </div>
    );
  }

  if (canAct('validate', role, m.status)) return <ValidateForm material={m} />;
  if (canAct('execute', role, m.status)) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-teal-50 px-4 py-2.5 text-sm text-teal-900">
          <strong>Tindakan:</strong> {m.tindakanEksekusi}
        </p>
        <ExecuteForm material={m} />
      </div>
    );
  }
  if (canAct('approve', role, m.status)) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Hasil Telaah Akuntansi</p>
          <p>
            {m.klasifikasiFinal && KLASIFIKASI[m.klasifikasiFinal].label} · {formatRupiah(m.nilaiEstimasi)} · {m.tindakanEksekusi}
          </p>
          {m.catatanAkuntansi && <p className="mt-1 text-amber-800">{m.catatanAkuntansi}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Keputusan">
          {(['approve', 'reject'] as const).map((d) => (
            <button
              key={d}
              role="radio"
              aria-checked={decision === d}
              onClick={() => setDecision(d)}
              className={cx(
                'rounded-lg border px-3 py-2 text-sm font-semibold',
                decision === d ? (d === 'approve' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-rose-500 bg-rose-50 text-rose-700') : 'border-slate-200 text-slate-600',
              )}
            >
              {d === 'approve' ? 'APPROVE' : 'REJECT'}
            </button>
          ))}
        </div>
        {decision === 'approve' ? <ApproveForm material={m} /> : <RejectForm material={m} />}
      </div>
    );
  }
  const roles = waitingRoles(m.status) ?? [];
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 p-8 text-center">
      <div className="flex gap-1">
        {roles.map((r) => (
          <RoleBadge key={r} role={r} />
        ))}
      </div>
      <p className="mt-3 text-sm text-slate-600">Menunggu tindakan dari {roles.map((r) => ROLE[r].label).join(' / ')}</p>
    </div>
  );
}
