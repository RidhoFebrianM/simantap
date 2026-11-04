import { Link } from 'react-router';
import { AlertTriangle } from 'lucide-react';
import { formatAngka, formatRupiah } from '@simantap/shared';
import { useOpenMaterial, useSummary } from '../../hooks/data';
import { ROUTES } from '../../lib/nav';

// FR-LAY-04: tampil di atas setiap halaman selama ada material urgent (BR-01).
export function UrgentBanner() {
  const urgent = useSummary().data?.urgent;
  const openMaterial = useOpenMaterial();
  if (!urgent?.count) return null;

  return (
    <section className="mb-6 rounded-xl border border-red-700 bg-red-600 p-4 text-white shadow-sm" role="alert">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">{urgent.count} material idle &gt; 3 bulan belum diproses</p>
            <p className="text-sm text-red-100">Total nilai terikat {formatRupiah(urgent.totalNilai)}</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link to={`${ROUTES.monitoring}?tab=idle`} className="rounded-lg border border-white/40 px-3 py-1.5 text-sm font-medium hover:bg-white/10">
            Lihat Semua
          </Link>
          <button
            onClick={() => openMaterial(urgent.items[0]!.id)}
            className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-red-700 hover:bg-red-50"
          >
            PROSES SEKARANG
          </button>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {urgent.items.map((m) => (
          <li key={m.id}>
            <button onClick={() => openMaterial(m.id)} className="inline-block max-w-72 truncate rounded-full bg-white/15 px-3 py-1 text-xs hover:bg-white/25">
              <span className="font-semibold">{m.kodeMaterial}</span> · {formatAngka(m.lamaIdleBulan)} bln · {m.namaMaterial}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
