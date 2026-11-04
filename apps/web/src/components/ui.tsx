import { useEffect, type ReactNode, type RefObject } from 'react';
import { Loader2 } from 'lucide-react';
import { formatAngka, KLASIFIKASI, KONDISI, ROLE, STATUS, type Klasifikasi, type Kondisi, type Role, type Status } from '@simantap/shared';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export const Badge = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className={cx('inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap', className)}>{children}</span>
);

export const RoleBadge = ({ role }: { role: Role }) => <Badge className={ROLE[role].color}>{role}</Badge>;
export const StatusBadge = ({ status }: { status: Status }) => <Badge className={STATUS[status].color}>{STATUS[status].label}</Badge>;

export const KondisiBadge = ({ kondisi }: { kondisi: Kondisi }) => <Badge className={KONDISI[kondisi].color}>{KONDISI[kondisi].label}</Badge>;
export const KlasifikasiBadge = ({ k }: { k: Klasifikasi }) => <Badge className={KLASIFIKASI[k].color}>{KLASIFIKASI[k].label}</Badge>;

// Chip lama idle: merah bila > 3 bulan (BR-01/BR-02).
export const IdleChip = ({ bulan }: { bulan: number }) =>
  bulan > 3 ? (
    <span className="inline-flex items-center rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-white">IDLE {formatAngka(bulan)} BLN</span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-slate-600">Idle {formatAngka(bulan)} bln</span>
  );

export const lokasiLabel = (m: { location: { name: string } | null; lokasiLainnya: string | null }) => m.location?.name ?? m.lokasiLainnya ?? '-';

export const EmptyState = ({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
    {icon}
    <p className="mt-3 font-semibold text-slate-900">{title}</p>
    {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
  </div>
);

export const Spinner =({ className = 'size-4' }: { className?: string }) => <Loader2 className={cx('animate-spin', className)} aria-hidden />;

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

// Tutup dropdown saat klik di luar elemen atau menekan Escape.
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, close]);
}

export const PageHeader = ({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: string; subtitle?: string; actions?: ReactNode }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {eyebrow && <p className="text-xs font-semibold tracking-wider text-blue-600 uppercase">{eyebrow}</p>}
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);
