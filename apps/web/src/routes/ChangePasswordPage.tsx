import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { useChangePassword, useLogout } from '../hooks/data';
import { PageHeader, Spinner } from '../components/ui';

const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

// FR-AUTH-04 + D-03: dipakai dari menu profil, dan dipaksa saat login pertama (forced).
export function ChangePasswordPage({ forced = false }: { forced?: boolean }) {
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState('');
  const change = useChangePassword();
  const logout = useLogout();
  const navigate = useNavigate();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) return setLocalError('Password baru minimal 8 karakter');
    if (newPassword !== confirm) return setLocalError('Konfirmasi password tidak sama');
    setLocalError('');
    change.mutate(
      { oldPassword, newPassword },
      {
        onSuccess: () => {
          toast.success('Password berhasil diganti');
          if (!forced) navigate(-1);
        },
      },
    );
  };

  const error = localError || (change.isError ? change.error.message : '');

  const form = (
    <form onSubmit={submit} className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm" noValidate>
      {forced && (
        <div className="mb-5 flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <ShieldAlert className="size-5 shrink-0" aria-hidden />
          <p>Demi keamanan, ganti password awal Anda sebelum menggunakan SIMANTAP.</p>
        </div>
      )}
      {error && (
        <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}
      <label className="block text-sm font-medium text-slate-700" htmlFor="old">
        Password lama
      </label>
      <input id="old" type="password" autoComplete="current-password" value={oldPassword} onChange={(e) => setOld(e.target.value)} className={input} />
      <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="new">
        Password baru <span className="font-normal text-slate-400">(min. 8 karakter)</span>
      </label>
      <input id="new" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNew(e.target.value)} className={input} />
      <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="confirm">
        Ulangi password baru
      </label>
      <input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
      <div className="mt-6 flex gap-2">
        <button
          type="submit"
          disabled={change.isPending || !oldPassword || !newPassword || !confirm}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {change.isPending ? <Spinner /> : <KeyRound className="size-4" aria-hidden />} Simpan Password
        </button>
        {forced && (
          <button type="button" onClick={() => logout.mutate()} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Keluar
          </button>
        )}
      </div>
    </form>
  );

  if (forced) {
    return (
      <main className="grid min-h-dvh place-items-center p-4">
        <div className="w-full max-w-md">
          <h1 className="mb-4 text-xl font-bold text-slate-900">Ganti Password Awal</h1>
          {form}
        </div>
      </main>
    );
  }
  return (
    <>
      <PageHeader title="Ganti Password" subtitle="Password lama wajib benar; password baru minimal 8 karakter." />
      {form}
    </>
  );
}
