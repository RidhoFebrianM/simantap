import { useState } from 'react';
import { cx } from './ui';

export interface Datum {
  key: string;
  label: string;
  value: number;
  /** Warna isi batang/segmen (identitas kategori). Teks tetap memakai warna teks netral. */
  color: string;
}

const pct = (v: number, total: number) => (total ? Math.round((v / total) * 1000) / 10 : 0);
const fmtPct = (v: number) => `${v.toLocaleString('id-ID')}%`;

// Bar horizontal berlabel: nama, jumlah, persen tampil langsung (identitas tidak bergantung warna).
export function BarList({ data, onSelect, unit = 'material' }: { data: Datum[]; onSelect?: (key: string) => void; unit?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-3">
      {data.map((d) => {
        const body = (
          <>
            <span className="flex items-baseline justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-slate-700">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: d.color }} aria-hidden />
                <span className="truncate">{d.label}</span>
              </span>
              <span className="shrink-0 text-slate-900 tabular-nums">
                <strong>{d.value}</strong> <span className="text-xs text-slate-500">· {fmtPct(pct(d.value, total))}</span>
              </span>
            </span>
            <span className="mt-1 block h-2 rounded-full bg-slate-100">
              <span className="block h-full rounded-full transition-[width]" style={{ width: `${(d.value / max) * 100}%`, background: d.color, minWidth: d.value ? 4 : 0 }} />
            </span>
          </>
        );
        return (
          <li key={d.key} title={`${d.label}: ${d.value} ${unit} (${fmtPct(pct(d.value, total))})`}>
            {onSelect ? (
              <button onClick={() => onSelect(d.key)} className="block w-full rounded-md text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-500">
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

// Donut dengan legenda bernilai; segmen dipisah celah 2px; hover menyorot segmen + baris legenda.
export function Donut({ data, centerLabel, onSelect }: { data: Datum[]; centerLabel: string; onSelect?: (key: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 42;
  const c = 2 * Math.PI * r;
  const shown = data.filter((d) => d.value > 0);
  const gap = shown.length > 1 ? 2 : 0;
  let offset = 0;
  const focused = data.find((d) => d.key === hover);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg viewBox="0 0 100 100" className="size-36 shrink-0 -rotate-90" role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(', ')}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#f1f5f9" strokeWidth="12" />
        {shown.map((d) => {
          const len = (d.value / total) * c;
          const seg = (
            <circle
              key={d.key}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={d.color}
              strokeWidth={hover === d.key ? 14 : 12}
              strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
              strokeDashoffset={-offset}
              onMouseEnter={() => setHover(d.key)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelect?.(d.key)}
              className={cx('transition-[stroke-width]', onSelect && 'cursor-pointer')}
            >
              <title>{`${d.label}: ${d.value} (${fmtPct(pct(d.value, total))})`}</title>
            </circle>
          );
          offset += len;
          return seg;
        })}
        <g className="rotate-90" style={{ transformOrigin: '50% 50%' }}>
          <text x="50" y="48" textAnchor="middle" className="fill-slate-900 text-[16px] font-bold">
            {focused ? focused.value : total}
          </text>
          <text x="50" y="60" textAnchor="middle" className="fill-slate-500 text-[7px]">
            {focused ? focused.label : centerLabel}
          </text>
        </g>
      </svg>
      <ul className="w-full space-y-1.5">
        {data.map((d) => (
          <li key={d.key}>
            <button
              onClick={() => onSelect?.(d.key)}
              onMouseEnter={() => setHover(d.key)}
              onMouseLeave={() => setHover(null)}
              className={cx('flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-sm', hover === d.key && 'bg-slate-50')}
            >
              <span className="flex items-center gap-2 text-slate-700">
                <span className="size-2.5 rounded-sm" style={{ background: d.color }} aria-hidden />
                {d.label}
              </span>
              <span className="text-slate-900 tabular-nums">
                <strong>{d.value}</strong> <span className="text-xs text-slate-500">· {fmtPct(pct(d.value, total))}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
