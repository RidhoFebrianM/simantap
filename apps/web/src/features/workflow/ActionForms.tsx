import { useState, type FormEvent, type ReactNode } from 'react';
import { BadgeCheck, CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import {
  approveSchema,
  DEFAULT_TINDAKAN,
  executeSchema,
  KLASIFIKASI,
  KLASIFIKASI_FINALS,
  rejectSchema,
  validateSchema,
  type KlasifikasiFinal,
  type WorkflowAction,
} from '@simantap/shared';
import type { z } from 'zod';
import { cx, Spinner } from '../../components/ui';
import { useWorkflow } from '../../hooks/data';
import type { MaterialListItem } from '../../lib/types';

type Target = Pick<MaterialListItem, 'id' | 'klasifikasiAwal'>;

const area = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

// Kirim aksi setelah lolos skema shared yang sama dengan server; error tampil di form.
function useAction<S extends z.ZodType>(id: string, action: WorkflowAction, schema: S, onDone?: () => void) {
  const wf = useWorkflow(id);
  const [error, setError] = useState('');
  const submit = (e: FormEvent, body: z.input<S>) => {
    e.preventDefault();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    setError('');
    wf.mutate({ action, body: parsed.data as object }, { onSuccess: () => onDone?.() });
  };
  return { submit, pending: wf.isPending, error: error || (wf.isError ? wf.error.message : '') };
}

const ErrorText = ({ children }: { children: string }) =>
  children ? (
    <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
      {children}
    </p>
  ) : null;

const Submit = ({ pending, className, children }: { pending: boolean; className: string; children: ReactNode }) => (
  <button type="submit" disabled={pending} className={cx('inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60', className)}>
    {pending ? <Spinner /> : null} {children}
  </button>
);

// FR-VAL-04/05
export function ValidateForm({ material, onDone }: { material: Target; onDone?: () => void }) {
  const initial: KlasifikasiFinal = material.klasifikasiAwal === 'BELUM_DITENTUKAN' ? 'ASET_TETAP' : material.klasifikasiAwal;
  const [klasifikasiFinal, setK] = useState<KlasifikasiFinal>(initial);
  const [catatanAkuntansi, setCatatan] = useState('');
  const [tindakanEksekusi, setTindakan] = useState('');
  const { submit, pending, error } = useAction(material.id, 'validate', validateSchema, onDone);

  return (
    <form onSubmit={(e) => submit(e, { klasifikasiFinal, catatanAkuntansi, tindakanEksekusi })} className="space-y-4" noValidate>
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">
          Klasifikasi Final <span className="text-rose-500">*</span>
        </legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {KLASIFIKASI_FINALS.map((k) => (
            <label key={k} className={cx('flex cursor-pointer gap-2 rounded-lg border p-3 text-sm', klasifikasiFinal === k ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 hover:bg-slate-50')}>
              <input type="radio" name="klasifikasiFinal" checked={klasifikasiFinal === k} onChange={() => setK(k)} className="mt-0.5 accent-blue-600" />
              <span>
                <span className="block font-medium">{KLASIFIKASI[k].label}</span>
                <span className="block text-xs text-slate-500">{KLASIFIKASI[k].hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-medium text-slate-700">
        Catatan Telaah Akuntansi <span className="text-rose-500">*</span>
        <textarea rows={3} value={catatanAkuntansi} onChange={(e) => setCatatan(e.target.value)} className={area} placeholder="Dasar penetapan klasifikasi, nilai buku, dsb." />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Tindakan Eksekusi <span className="font-normal text-slate-400">(opsional)</span>
        <input value={tindakanEksekusi} onChange={(e) => setTindakan(e.target.value)} className={area} placeholder={DEFAULT_TINDAKAN[klasifikasiFinal]} />
        <span className="mt-1 block text-xs font-normal text-slate-500">Bila kosong: “{DEFAULT_TINDAKAN[klasifikasiFinal]}”</span>
      </label>
      <ErrorText>{error}</ErrorText>
      <Submit pending={pending} className="bg-amber-600 hover:bg-amber-700">
        <ShieldCheck className="size-4" aria-hidden /> VALIDASI &amp; LANJUTKAN
      </Submit>
    </form>
  );
}

// FR-APR-03
export function ApproveForm({ material, onDone }: { material: Target; onDone?: () => void }) {
  const [catatanManajemen, setCatatan] = useState('Disetujui untuk diproses ke Kantor Pusat / Eksekusi');
  const { submit, pending, error } = useAction(material.id, 'approve', approveSchema, onDone);
  return (
    <form onSubmit={(e) => submit(e, { catatanManajemen })} className="space-y-4" noValidate>
      <label className="block text-sm font-medium text-slate-700">
        Catatan Persetujuan <span className="font-normal text-slate-400">(opsional)</span>
        <textarea rows={3} value={catatanManajemen} onChange={(e) => setCatatan(e.target.value)} className={area} />
      </label>
      <ErrorText>{error}</ErrorText>
      <Submit pending={pending} className="bg-emerald-600 hover:bg-emerald-700">
        <CheckCircle2 className="size-4" aria-hidden /> Setujui Sekarang
      </Submit>
    </form>
  );
}

// FR-APR-04
export function RejectForm({ material, onDone }: { material: Target; onDone?: () => void }) {
  const [alasanPenolakan, setAlasan] = useState('');
  const { submit, pending, error } = useAction(material.id, 'reject', rejectSchema, onDone);
  return (
    <form onSubmit={(e) => submit(e, { alasanPenolakan })} className="space-y-4" noValidate>
      <label className="block text-sm font-medium text-slate-700">
        Alasan Penolakan <span className="text-rose-500">*</span>
        <textarea rows={3} value={alasanPenolakan} onChange={(e) => setAlasan(e.target.value)} className={area} />
        <span className="mt-1 block text-xs font-normal text-slate-500">Penolakan wajib mencantumkan alasan tertulis untuk kepatuhan audit.</span>
      </label>
      <ErrorText>{error}</ErrorText>
      <Submit pending={pending} className="bg-rose-600 hover:bg-rose-700">
        <XCircle className="size-4" aria-hidden /> Konfirmasi Tolak
      </Submit>
    </form>
  );
}

// FR-DTL-04 (eksekusi)
export function ExecuteForm({ material, onDone }: { material: Target; onDone?: () => void }) {
  const [nomorSurat, setNomor] = useState('');
  const [catatan, setCatatan] = useState('');
  const { submit, pending, error } = useAction(material.id, 'execute', executeSchema, onDone);
  return (
    <form onSubmit={(e) => submit(e, { nomorSurat, catatan })} className="space-y-4" noValidate>
      <label className="block text-sm font-medium text-slate-700">
        Nomor Surat / Berita Acara Eksekusi <span className="text-rose-500">*</span>
        <input value={nomorSurat} onChange={(e) => setNomor(e.target.value)} className={area} placeholder="mis. BA-077/UBP-KPR/2026" />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Catatan Eksekusi <span className="font-normal text-slate-400">(opsional)</span>
        <textarea rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={area} />
      </label>
      <ErrorText>{error}</ErrorText>
      <Submit pending={pending} className="bg-blue-600 hover:bg-blue-700">
        <BadgeCheck className="size-4" aria-hidden /> SELESAIKAN PROSES SIMANTAP
      </Submit>
    </form>
  );
}
