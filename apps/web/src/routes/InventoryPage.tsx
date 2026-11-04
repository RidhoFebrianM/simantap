import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Camera, CheckCircle2, FileText, ImagePlus, Info, Save, Trash2, Upload } from 'lucide-react';
import {
  BIDANG_MATERIAL,
  BIDANG_MATERIALS,
  formatRupiah,
  KLASIFIKASI,
  KLASIFIKASIS,
  KONDISI,
  KONDISIS,
  materialCreateSchema,
  SATUANS,
  todayWib,
  type Klasifikasi,
} from '@simantap/shared';
import { Modal } from '../components/Modal';
import { cx, PageHeader, Spinner } from '../components/ui';
import { useCategories, useCurrentUser, useLocations, useOpenMaterial } from '../hooks/data';
import { api, ApiError } from '../lib/api';
import { ROUTES } from '../lib/nav';
import type { MaterialDetail } from '../lib/types';

const OTHER = '__lainnya';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type Values = Record<
  | 'kodeMaterial' | 'namaMaterial' | 'nomorAset' | 'categoryId' | 'bidang' | 'location' | 'lokasiLainnya' | 'jumlah' | 'satuan'
  | 'kondisi' | 'tanggalInventarisasi' | 'lamaIdleBulan' | 'nilaiEstimasi' | 'klasifikasiAwal' | 'alasanIdle' | 'deskripsiKondisi'
  | 'dokumenPendukungNama' | 'catatanOperator',
  string
>;
type Errors = Partial<Record<keyof Values | 'foto' | 'dokumen', string>>;

const initialValues = (bidangUser: string): Values => ({
  kodeMaterial: '',
  namaMaterial: '',
  nomorAset: '',
  categoryId: '',
  // Default dari bidang pengguna bila cocok (Pemeliharaan/Operasi).
  bidang: BIDANG_MATERIALS.find((b) => BIDANG_MATERIAL[b] === bidangUser) ?? '',
  location: '',
  lokasiLainnya: '',
  jumlah: '1',
  satuan: 'Unit',
  kondisi: 'RUSAK_BERAT',
  tanggalInventarisasi: todayWib(),
  lamaIdleBulan: '0',
  nilaiEstimasi: '',
  klasifikasiAwal: 'ASET_TETAP',
  alasanIdle: '',
  deskripsiKondisi: 'Pemeriksaan visual fisik di unit.',
  dokumenPendukungNama: '',
  catatanOperator: '',
});

// Nilai form → bentuk yang diterima skema shared & endpoint.
const toPayload = (v: Values) => {
  const { location, ...rest } = v;
  return { ...rest, locationId: location === OTHER ? '' : location, lokasiLainnya: location === OTHER ? v.lokasiLainnya : '' };
};
const fieldOf = (path: string): keyof Errors => (path === 'locationId' || path === 'lokasiLainnya' ? 'location' : (path as keyof Errors));

const inputCls = (err?: string) =>
  cx(
    'mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:ring-2',
    err ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : 'border-slate-300 focus:border-blue-500 focus:ring-blue-100',
  );

function Field({ id, label, required, error, hint, children, className }: { id: string; label: string; required?: boolean; error?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={`f-${id}`} className="block text-sm font-medium text-slate-700">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`e-${id}`} className="mt-1 text-xs text-rose-600" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

const Section = ({ no, title, children }: { no: number; title: string; children: ReactNode }) => (
  <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
    <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900">
      <span className="grid size-6 place-items-center rounded-full bg-blue-600 text-xs text-white">{no}</span>
      {title}
    </h2>
    <div className="grid gap-4 sm:grid-cols-2">{children}</div>
  </section>
);

export function InventoryPage() {
  const { user, config } = useCurrentUser();
  const navigate = useNavigate();
  const openMaterial = useOpenMaterial();
  const qc = useQueryClient();
  const locations = useLocations();
  const categories = useCategories();
  const nextCode = useQuery({ queryKey: ['next-code'], queryFn: () => api<{ kode: string }>('/materials/next-code'), staleTime: 0 });

  const [v, setV] = useState<Values>(() => initialValues(user.bidang));
  const [errors, setErrors] = useState<Errors>({});
  const [foto, setFoto] = useState<File | null>(null);
  const [dokumen, setDokumen] = useState<File | null>(null);
  const [saved, setSaved] = useState<MaterialDetail | null>(null);
  const fotoInput = useRef<HTMLInputElement>(null);
  const kameraInput = useRef<HTMLInputElement>(null);
  const dokInput = useRef<HTMLInputElement>(null);

  // Isi kode saran dari server selama pengguna belum mengetik kode sendiri.
  const suggested = nextCode.data?.kode;
  useEffect(() => {
    if (suggested) setV((old) => (old.kodeMaterial === '' || /^MTR-\d{4}-\d+$/.test(old.kodeMaterial) ? { ...old, kodeMaterial: suggested } : old));
  }, [suggested]);

  const fotoUrl = useMemo(() => (foto ? URL.createObjectURL(foto) : null), [foto]);
  useEffect(() => () => void (fotoUrl && URL.revokeObjectURL(fotoUrl)), [fotoUrl]);

  const set = (k: keyof Values) => (e: { target: { value: string } }) => {
    setV((old) => ({ ...old, [k]: e.target.value }));
    if (errors[k]) setErrors((old) => ({ ...old, [k]: undefined }));
  };
  const maxBytes = config.maxUploadMb * 1024 * 1024;

  const pickFile = (kind: 'foto' | 'dokumen', file: File | undefined) => {
    if (!file) return;
    const okType = kind === 'foto' ? IMAGE_TYPES.includes(file.type) : file.type === 'application/pdf';
    const err = !okType
      ? kind === 'foto' ? 'Foto harus berformat JPG, PNG, atau WebP' : 'Dokumen pendukung harus berformat PDF'
      : file.size > maxBytes ? `Ukuran file maksimal ${config.maxUploadMb} MB` : undefined;
    setErrors((old) => ({ ...old, [kind]: err }));
    if (err) return;
    if (kind === 'foto') setFoto(file);
    else setDokumen(file);
  };

  const save = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      for (const [k, val] of Object.entries(toPayload(v))) fd.append(k, val);
      fd.append('foto', foto!);
      if (dokumen) fd.append('dokumen', dokumen);
      return api<MaterialDetail>('/materials', { body: fd });
    },
    onSuccess: (m) => {
      setSaved(m);
      toast.success(`Material ${m.kodeMaterial} tersimpan`);
      qc.invalidateQueries({ predicate: (q) => !['me', 'locations', 'categories'].includes(q.queryKey[0] as string) });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.fields) {
        setErrors(Object.fromEntries(e.fields.map((f) => [fieldOf(f.path), f.message])));
        focusFirst(e.fields.map((f) => fieldOf(f.path)));
      }
      toast.error(e.message);
    },
  });

  const focusFirst = (keys: string[]) =>
    requestAnimationFrame(() => {
      const order = [...Object.keys(v), 'foto', 'dokumen'];
      const first = order.find((k) => keys.includes(k));
      const el = first ? (document.getElementById(`f-${first}`) ?? document.getElementById(`s-${first}`)) : null;
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.focus({ preventScroll: true });
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Validasi frontend memakai skema yang sama dengan server (FR-INV-01).
    const parsed = materialCreateSchema.safeParse(toPayload(v));
    const next: Errors = {};
    if (!parsed.success) for (const i of parsed.error.issues) next[fieldOf(String(i.path[0]))] ??= i.message;
    if (!foto) next.foto = 'Foto material wajib diunggah sesuai ketentuan SIMANTAP';
    setErrors(next);
    if (Object.keys(next).length) {
      toast.error('Periksa kembali isian yang ditandai');
      return focusFirst(Object.keys(next));
    }
    save.mutate();
  };

  const reset = () => {
    setSaved(null);
    setV(initialValues(user.bidang));
    setFoto(null);
    setDokumen(null);
    setErrors({});
    nextCode.refetch();
  };

  const idle = Number(v.lamaIdleBulan);
  const nilai = Number(v.nilaiEstimasi);
  const unitGroups = Object.entries(
    (locations.data ?? []).reduce<Record<string, typeof locations.data>>((acc, l) => ({ ...acc, [l.unit || 'Lainnya']: [...(acc[l.unit || 'Lainnya'] ?? []), l] }), {}),
  );

  return (
    <>
      <PageHeader title="Formulir Inventarisasi Material Baru" subtitle="Catat material idle/rusak di unit pembangkit untuk diproses Akuntansi dan Manajemen." />

      <div className="mb-4 flex flex-col gap-2 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900 sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-semibold">Unit:</span> PLN Indonesia Power UBP Kepulauan Riau · <span className="font-semibold">Petugas input:</span> {user.name} (NIP {user.nip})
        </p>
        <p className="flex items-start gap-1.5 text-xs">
          <Info className="size-4 shrink-0" aria-hidden />
          <span>
            Setelah disimpan, status otomatis menjadi <strong>MENUNGGU VALIDASI AKUNTANSI</strong>
          </span>
        </p>
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
        <Section no={1} title="Identitas & Lokasi Material">
          <Field id="kodeMaterial" label="Kode Material" required error={errors.kodeMaterial} hint="Kode berpola MTR-tahun-urut dipastikan unik oleh server saat disimpan.">
            <input id="f-kodeMaterial" value={v.kodeMaterial} onChange={set('kodeMaterial')} placeholder={nextCode.isPending ? 'Memuat…' : ''} className={inputCls(errors.kodeMaterial)} />
          </Field>
          <Field id="nomorAset" label="Nomor Aset (SAP)" hint="Kosongkan bila non-aset.">
            <input id="f-nomorAset" value={v.nomorAset} onChange={set('nomorAset')} className={inputCls()} />
          </Field>
          <Field id="namaMaterial" label="Nama / Deskripsi Lengkap" required error={errors.namaMaterial} className="sm:col-span-2" hint={`${v.namaMaterial.length}/200 karakter`}>
            <input id="f-namaMaterial" value={v.namaMaterial} onChange={set('namaMaterial')} maxLength={200} className={inputCls(errors.namaMaterial)} />
          </Field>
          <Field id="categoryId" label="Kategori / Jenis Material" required error={errors.categoryId}>
            <select id="f-categoryId" value={v.categoryId} onChange={set('categoryId')} className={inputCls(errors.categoryId)}>
              <option value="">— Pilih kategori —</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code ? `${c.code} · ` : ''}
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="bidang" label="Bidang Pengusul" required error={errors.bidang}>
            <select id="f-bidang" value={v.bidang} onChange={set('bidang')} className={inputCls(errors.bidang)}>
              <option value="">— Pilih bidang —</option>
              {BIDANG_MATERIALS.map((b) => (
                <option key={b} value={b}>
                  {BIDANG_MATERIAL[b]}
                </option>
              ))}
            </select>
          </Field>
          <Field id="location" label="Lokasi Material Ditemukan" required error={errors.location} className={v.location === OTHER ? '' : 'sm:col-span-2'}>
            <select id="f-location" value={v.location} onChange={set('location')} className={inputCls(errors.location)}>
              <option value="">— Pilih lokasi —</option>
              {unitGroups.map(([unit, items]) => (
                <optgroup key={unit} label={unit}>
                  {items!.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code ? `${l.code} · ` : ''}
                      {l.name}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value={OTHER}>Lokasi Lainnya di UBP Kepri</option>
            </select>
          </Field>
          {v.location === OTHER && (
            <Field id="lokasiLainnya" label="Sebutkan Lokasi" required>
              <input id="f-lokasiLainnya" value={v.lokasiLainnya} onChange={set('lokasiLainnya')} placeholder="mis. Dermaga Bongkar PLTU" className={inputCls(errors.location)} />
            </Field>
          )}
        </Section>

        <Section no={2} title="Kondisi, Nilai & Klasifikasi">
          <div className="grid grid-cols-2 gap-3">
            <Field id="jumlah" label="Jumlah" required error={errors.jumlah}>
              <input id="f-jumlah" type="number" inputMode="numeric" min={1} step={1} value={v.jumlah} onChange={set('jumlah')} className={inputCls(errors.jumlah)} />
            </Field>
            <Field id="satuan" label="Satuan" required error={errors.satuan}>
              <select id="f-satuan" value={v.satuan} onChange={set('satuan')} className={inputCls(errors.satuan)}>
                {SATUANS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field id="kondisi" label="Kondisi Fisik" required error={errors.kondisi}>
            <select id="f-kondisi" value={v.kondisi} onChange={set('kondisi')} className={inputCls(errors.kondisi)}>
              {KONDISIS.map((k) => (
                <option key={k} value={k}>
                  {KONDISI[k].label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="tanggalInventarisasi" label="Tgl Inventarisasi" required error={errors.tanggalInventarisasi}>
            <input id="f-tanggalInventarisasi" type="date" max={todayWib()} value={v.tanggalInventarisasi} onChange={set('tanggalInventarisasi')} className={inputCls(errors.tanggalInventarisasi)} />
          </Field>
          <Field
            id="lamaIdleBulan"
            label="Lama Idle (Bulan)"
            required
            error={errors.lamaIdleBulan}
            hint={idle > 3 && <span className="inline-flex rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">URGENT &gt; 3 Bln</span>}
          >
            <input id="f-lamaIdleBulan" type="number" inputMode="decimal" min={0} step={0.5} value={v.lamaIdleBulan} onChange={set('lamaIdleBulan')} className={inputCls(errors.lamaIdleBulan)} />
          </Field>
          <Field id="nilaiEstimasi" label="Estimasi Nilai (IDR)" required error={errors.nilaiEstimasi} hint={v.nilaiEstimasi !== '' && Number.isFinite(nilai) ? `= ${formatRupiah(nilai)}` : 'Rupiah bulat, tanpa titik.'} className="sm:col-span-2">
            <input id="f-nilaiEstimasi" type="number" inputMode="numeric" min={0} step={1} value={v.nilaiEstimasi} onChange={set('nilaiEstimasi')} className={inputCls(errors.nilaiEstimasi)} />
          </Field>

          <fieldset id="f-klasifikasiAwal" className="sm:col-span-2">
            <legend className="text-sm font-medium text-slate-700">
              Klasifikasi Awal <span className="text-rose-500">*</span>
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {KLASIFIKASIS.map((k: Klasifikasi) => (
                <label
                  key={k}
                  className={cx(
                    'flex cursor-pointer gap-2 rounded-lg border p-3 text-sm transition-colors',
                    v.klasifikasiAwal === k ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 hover:bg-slate-50',
                  )}
                >
                  <input type="radio" name="klasifikasiAwal" value={k} checked={v.klasifikasiAwal === k} onChange={set('klasifikasiAwal')} className="mt-0.5 accent-blue-600" />
                  <span>
                    <span className="block font-medium text-slate-900">{KLASIFIKASI[k].label}</span>
                    <span className="block text-xs text-slate-500">{KLASIFIKASI[k].hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <Field id="alasanIdle" label="Alasan / Latar Belakang Idle" required error={errors.alasanIdle} className="sm:col-span-2">
            <textarea id="f-alasanIdle" rows={3} value={v.alasanIdle} onChange={set('alasanIdle')} className={inputCls(errors.alasanIdle)} />
          </Field>
          <Field id="deskripsiKondisi" label="Deskripsi Detail Kerusakan" className="sm:col-span-2">
            <textarea id="f-deskripsiKondisi" rows={2} value={v.deskripsiKondisi} onChange={set('deskripsiKondisi')} className={inputCls()} />
          </Field>
        </Section>

        <Section no={3} title="Dokumentasi & Catatan">
          <div id="s-foto" className="sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">
              Foto Fisik Material <span className="text-rose-500">*</span>
            </p>
            <input ref={fotoInput} type="file" accept={IMAGE_TYPES.join(',')} hidden onChange={(e) => (pickFile('foto', e.target.files?.[0]), (e.target.value = ''))} />
            <input ref={kameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (pickFile('foto', e.target.files?.[0]), (e.target.value = ''))} />
            {fotoUrl ? (
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end">
                <img src={fotoUrl} alt="Pratinjau foto material" className="h-48 w-full rounded-lg border border-slate-200 object-cover sm:w-72" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => fotoInput.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    <ImagePlus className="size-4" aria-hidden /> Ganti Foto
                  </button>
                  <button type="button" onClick={() => setFoto(null)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50">
                    <Trash2 className="size-4" aria-hidden /> Hapus Foto
                  </button>
                </div>
              </div>
            ) : (
              <div className={cx('mt-2 flex flex-col items-center rounded-lg border-2 border-dashed p-6 text-center', errors.foto ? 'border-rose-300 bg-rose-50' : 'border-slate-300')}>
                <ImagePlus className="size-8 text-slate-400" aria-hidden />
                <p className="mt-2 text-sm text-slate-600">JPG, PNG, atau WebP · maks. {config.maxUploadMb} MB</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => kameraInput.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:hidden">
                    <Camera className="size-4" aria-hidden /> Ambil Foto
                  </button>
                  <button type="button" onClick={() => fotoInput.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="size-4" aria-hidden /> Pilih File
                  </button>
                </div>
              </div>
            )}
            {errors.foto && (
              <p className="mt-1 text-xs text-rose-600" role="alert">
                {errors.foto}
              </p>
            )}
          </div>

          <Field id="dokumenPendukungNama" label="Dokumen Pendukung / Berita Acara" hint="Nomor dokumen (opsional)">
            <input id="f-dokumenPendukungNama" value={v.dokumenPendukungNama} onChange={set('dokumenPendukungNama')} placeholder="mis. BA-012/UBP-KPR/2026" className={inputCls()} />
          </Field>
          <div id="s-dokumen">
            <p className="text-sm font-medium text-slate-700">File PDF (opsional)</p>
            <input ref={dokInput} type="file" accept="application/pdf" hidden onChange={(e) => (pickFile('dokumen', e.target.files?.[0]), (e.target.value = ''))} />
            {dokumen ? (
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <FileText className="size-4 shrink-0 text-rose-500" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{dokumen.name}</span>
                <button type="button" onClick={() => setDokumen(null)} className="text-slate-400 hover:text-rose-600" aria-label="Hapus dokumen">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => dokInput.current?.click()} className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="size-4" aria-hidden /> Unggah PDF
              </button>
            )}
            {errors.dokumen && (
              <p className="mt-1 text-xs text-rose-600" role="alert">
                {errors.dokumen}
              </p>
            )}
          </div>

          <Field id="catatanOperator" label="Catatan Operator Lapangan" className="sm:col-span-2">
            <textarea id="f-catatanOperator" rows={2} value={v.catatanOperator} onChange={set('catatanOperator')} className={inputCls()} />
          </Field>
        </Section>

        <div className="sticky bottom-0 -mx-3.5 flex justify-end gap-2 border-t border-slate-200 bg-slate-100/95 px-3.5 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4">
          <button type="button" onClick={() => navigate(-1)} disabled={save.isPending} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Batal
          </button>
          <button type="submit" disabled={save.isPending} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            {save.isPending ? <Spinner /> : <Save className="size-4" aria-hidden />} Simpan &amp; Kirim ke Akuntansi
          </button>
        </div>
      </form>

      <Modal
        open={!!saved}
        onClose={reset}
        title={
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-6 text-emerald-500" aria-hidden /> Inventarisasi Berhasil Disimpan!
          </span>
        }
        footer={
          <>
            <Link to={ROUTES.database} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Lihat Database
            </Link>
            <button
              onClick={() => {
                const id = saved!.id;
                reset();
                openMaterial(id);
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Lihat Detail Item
            </button>
          </>
        }
      >
        {saved && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate-500">Kode</dt>
            <dd className="font-semibold text-blue-700">{saved.kodeMaterial}</dd>
            <dt className="text-slate-500">Nama</dt>
            <dd className="font-medium">{saved.namaMaterial}</dd>
            <dt className="text-slate-500">Bidang</dt>
            <dd>{BIDANG_MATERIAL[saved.bidang]}</dd>
            <dt className="text-slate-500">Klasifikasi awal</dt>
            <dd>{KLASIFIKASI[saved.klasifikasiAwal].label}</dd>
            <dt className="text-slate-500">Status</dt>
            <dd>Menunggu Validasi Akuntansi</dd>
          </dl>
        )}
      </Modal>
    </>
  );
}
