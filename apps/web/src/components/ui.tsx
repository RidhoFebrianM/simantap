import { useEffect, type ReactNode, type RefObject } from 'react';
import { Loader2 } from 'lucide-react';
import { ROLE, STATUS, type Role, type Status } from '@simantap/shared';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export const Badge = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className={cx('inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap', className)}>{children}</span>
);

export const RoleBadge = ({ role }: { role: Role }) => <Badge className={ROLE[role].color}>{role}</Badge>;
export const StatusBadge = ({ status }: { status: Status }) => <Badge className={STATUS[status].color}>{STATUS[status].label}</Badge>;

export const Spinner = ({ className = 'size-4' }: { className?: string }) => <Loader2 className={cx('animate-spin', className)} aria-hidden />;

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
