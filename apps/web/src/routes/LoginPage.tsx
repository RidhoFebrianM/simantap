import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, LogIn, Zap } from 'lucide-react';
import { useLogin } from '../hooks/data';
import { Spinner } from '../components/ui';

export function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const login = useLogin();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ identifier: identifier.trim(), password });
  };

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-gradient-to-br from-blue-700 to-blue-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2">
          <Zap className="size-7" aria-hidden />
          <span className="text-xl font-bold">SIMANTAP</span>
        </div>
        <div>
          <h2 className="text-3xl leading-tight font-bold">
            Sistem Inventarisasi Material Terintegrasi
            <br />
            Akuntansi & Pemeliharaan
          </h2>
          <p className="mt-4 max-w-md text-blue-100">
            Inventarisasi oleh bidang Operasi/Pemeliharaan → validasi klasifikasi Akuntansi → persetujuan Manajemen → eksekusi dan pengarsipan.
          </p>
        </div>
        <p className="text-sm text-blue-200">PLN Indonesia Power — UBP Kepulauan Riau</p>
      </section>

      <section className="flex items-center justify-center p-4 sm:p-8">
        <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8" noValidate>
          <div className="mb-6 flex items-center gap-2 text-blue-600 lg:hidden">
            <Zap className="size-6" aria-hidden />
            <span className="text-lg font-bold">SIMANTAP</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Masuk</h1>
          <p className="mt-1 text-sm text-slate-500">Gunakan email korporat atau NIP Anda.</p>

          {login.isError && (
            <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
              {login.error.message}
            </p>
          )}

          <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="identifier">
            Email atau NIP
          </label>
          <input
            id="identifier"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            autoFocus
            required
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

          <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="password">
            Password
          </label>
          <div className="relative mt-1">
            <input
              id="password"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600" aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={login.isPending || !identifier.trim() || !password}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {login.isPending ? <Spinner /> : <LogIn className="size-4" aria-hidden />} Masuk
          </button>
        </form>
      </section>
    </main>
  );
}
