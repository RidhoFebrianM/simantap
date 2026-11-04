// Tahap 1: cangkang yang membuktikan web ↔ API ↔ DB tersambung. Diganti layout + router di Tahap 2.
import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { formatTanggalWaktu } from '@simantap/shared';

export function App() {
  const [health, setHealth] = useState<{ ok: boolean; time?: string } | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((b) => setHealth({ ok: b.status === 'ok', time: b.time }))
      .catch(() => setHealth({ ok: false }));
  }, []);

  return (
    <main className="min-h-screen grid place-items-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 max-w-md w-full text-center">
        <div className="inline-flex items-center gap-2 text-blue-600">
          <Zap className="size-8" aria-hidden />
          <span className="text-2xl font-bold tracking-tight">SIMANTAP</span>
        </div>
        <p className="mt-2 text-sm text-slate-500">Sistem Inventarisasi Material Terintegrasi Akuntansi & Pemeliharaan</p>
        <p className="mt-6 text-sm" role="status">
          {health === null
            ? 'Memeriksa server…'
            : health.ok
              ? `Server & database terhubung (${formatTanggalWaktu(health.time!)} WIB)`
              : 'Server tidak dapat dihubungi'}
        </p>
      </div>
    </main>
  );
}
