import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Package, Search } from 'lucide-react';
import { BIDANG_MATERIAL } from '@simantap/shared';
import { api } from '../../lib/api';
import { ROUTES } from '../../lib/nav';
import type { MaterialListItem, Page } from '../../lib/types';
import { Spinner, useDismiss } from '../ui';

// FR-LAY-02: cari kode, nama, nomor aset, lokasi, PIC → klik membuka detail material.
export function GlobalSearch({ autoFocus, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();
  const navigate = useNavigate();
  useDismiss(ref, open, () => setOpen(false));

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);

  const results = useQuery({
    queryKey: ['materials', 'search', q],
    queryFn: () => api<Page<MaterialListItem>>(`/materials?q=${encodeURIComponent(q)}&pageSize=8`),
    enabled: q.length > 0,
  });

  const pick = (id: string) => {
    setText('');
    setOpen(false);
    onDone?.();
    navigate(ROUTES.material(id));
  };

  return (
    <div ref={ref} className="relative w-full">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        type="search"
        value={text}
        autoFocus={autoFocus}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Cari kode, nama, no. aset, lokasi, PIC…"
        aria-label="Pencarian material"
        aria-controls={listId}
        aria-expanded={open && q.length > 0}
        role="combobox"
        className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
      />
      {open && q && (
        <div id={listId} className="absolute top-full right-0 left-0 z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {results.isPending ? (
            <p className="flex items-center gap-2 p-4 text-sm text-slate-500">
              <Spinner /> Mencari…
            </p>
          ) : results.isError ? (
            <p className="p-4 text-sm text-red-600">{results.error.message}</p>
          ) : results.data.items.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Tidak ditemukan material yang cocok dengan &ldquo;{q}&rdquo;</p>
          ) : (
            <ul role="listbox">
              {results.data.items.map((m) => (
                <li key={m.id} role="option" aria-selected={false}>
                  <button onClick={() => pick(m.id)} className="flex w-full gap-3 px-3 py-2.5 text-left hover:bg-slate-50 focus:bg-slate-50 focus:outline-none">
                    {m.files[0] ? (
                      <img src={`/api/files/${m.files[0].id}`} alt="" loading="lazy" className="size-10 shrink-0 rounded-md object-cover" />
                    ) : (
                      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-400">
                        <Package className="size-5" aria-hidden />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-semibold text-blue-700">{m.kodeMaterial}</span>
                        <span>{m.nomorAset || 'Non-Aset'}</span>
                        <span>· {BIDANG_MATERIAL[m.bidang]}</span>
                      </span>
                      <span className="block truncate text-sm font-medium text-slate-900">{m.namaMaterial}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {m.location?.name ?? m.lokasiLainnya} · PIC {m.inputBy.name}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
