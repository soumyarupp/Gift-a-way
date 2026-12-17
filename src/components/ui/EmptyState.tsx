import type { LucideIcon } from 'lucide-react';
import { Gift } from 'lucide-react';

export function EmptyState({
  title,
  description,
  icon: Icon = Gift,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-christmas-gold/40 bg-christmas-cream/35 px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-christmas-emerald shadow-sm ring-1 ring-christmas-gold/30">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="mt-4 font-display text-lg font-bold text-christmas-navy">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-christmas-navy/65">{description}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="btn-emerald mt-5">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
