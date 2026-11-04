import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { cx } from './ui';

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// Kotak cari yang mengirim nilai setelah jeda ketik; nilai awal dari URL.
export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const [text, setText] = useState(value);
  const debounced = useDebounced(text);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // onChange sengaja tidak jadi dependensi: hanya bereaksi pada teks yang diketik.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
    </div>
  );
}

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="block min-w-0">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          'w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100',
          value ? 'border-blue-400 text-blue-800' : 'border-slate-300 text-slate-700',
        )}
      >
        <option value="">{label}: Semua</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Pagination({ page, pageSize, total, onPage, noun }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; noun: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-col items-center justify-between gap-2 text-sm text-slate-600 sm:flex-row">
      <p>
        Menampilkan {from} – {to} dari {total} {noun}
      </p>
      <div className="flex items-center gap-2">
        <button onClick={() => onPage(page - 1)} disabled={page <= 1} className="rounded-lg border border-slate-300 bg-white p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Halaman sebelumnya">
          <ChevronLeft className="size-4" />
        </button>
        <span>
          Halaman {page} / {pages}
        </span>
        <button onClick={() => onPage(page + 1)} disabled={page >= pages} className="rounded-lg border border-slate-300 bg-white p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Halaman berikutnya">
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

export const Button = ({ children, onClick, variant = 'outline', disabled, className }: { children: ReactNode; onClick?: () => void; variant?: 'outline' | 'primary'; disabled?: boolean; className?: string }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={cx(
      'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap disabled:opacity-50',
      variant === 'primary' ? 'bg-blue-600 text-white hover:bg-blue-700' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
      className,
    )}
  >
    {children}
  </button>
);

// Status params URL sebagai sumber filter: halaman bisa dibagikan & tombol Back berfungsi (§10.3).
export function setParam(params: URLSearchParams, key: string, value: string, resetPage = true) {
  const next = new URLSearchParams(params);
  if (value) next.set(key, value);
  else next.delete(key);
  if (resetPage && key !== 'page') next.delete('page');
  return next;
}
