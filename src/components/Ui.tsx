import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = '',
  size = 'md',
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      className={`flex items-center gap-1 rounded-[14px] bg-elevated p-1 ${className}`}
      role="tablist"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`flex-1 rounded-[11px] font-medium transition-all duration-200 ${
              size === 'sm' ? 'px-3 py-1.5 text-[12px]' : 'px-3 py-2 text-[13px]'
            } ${
              active
                ? 'bg-white/[0.13] text-ink shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            {option.label}
            {typeof option.count === 'number' && (
              <span className={`ml-1.5 ${active ? 'text-silver' : 'text-silver'}`}>{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal>
      <button
        type="button"
        aria-label="Tutup"
        onClick={onClose}
        className="absolute inset-0 animate-fade bg-black/55 backdrop-blur-[3px]"
      />
      <div className="relative z-10 w-full animate-sheet overflow-hidden rounded-t-[28px] bg-surface shadow-lift sm:max-w-[520px] sm:rounded-[26px]">
        <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-hairline sm:hidden" />
        <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-4">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
            {subtitle && <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full bg-elevated text-muted transition active:scale-95"
            aria-label="Tutup"
          >
            <X size={15} strokeWidth={2.2} />
          </button>
        </div>
        <div className="max-h-[72dvh] overflow-y-auto px-5 pb-5">{children}</div>
        {footer && (
          <div className="border-t border-hairline bg-surface/95 px-5 py-3.5 pb-[max(env(safe-area-inset-bottom),14px)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between text-[12px] font-medium text-ink">
        {label}
        {hint && <span className="text-[11px] font-normal text-silver">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-[14px] border border-hairline bg-elevated px-3.5 py-3 text-[14px] text-ink placeholder:text-silver outline-none transition focus:border-ink/30 focus:bg-surface';

export function Chip({
  children,
  active = false,
  onClick,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
        active
          ? 'border-ink bg-ink text-canvas'
          : 'border-hairline bg-surface text-muted hover:border-ink/20 hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-[60] flex justify-center px-6 lg:bottom-8">
      <div className="animate-rise rounded-full bg-ink px-4 py-2.5 text-[12.5px] font-medium text-canvas shadow-pill">
        {message}
      </div>
    </div>
  );
}

export function Dot({ tone = 'ok' }: { tone?: 'ok' | 'warn' | 'muted' }) {
  const color = tone === 'ok' ? 'bg-emerald-500' : tone === 'warn' ? 'bg-amber-500' : 'bg-silver';
  return <span className={`inline-block h-1.5 w-1.5 rounded-full ${color}`} />;
}

export function formatBytes(size = 0) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}
