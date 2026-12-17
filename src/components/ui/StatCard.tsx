import type { LucideIcon } from 'lucide-react';
import { Snowflake } from 'lucide-react';
import { cn } from '@/utils/cn';

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'emerald',
  trend,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'emerald' | 'crimson' | 'gold' | 'navy';
  trend?: string;
}) {
  const iconBg = {
    emerald: 'bg-christmas-emerald-light text-christmas-emerald ring-christmas-emerald/20',
    crimson: 'bg-christmas-red-light text-christmas-red ring-christmas-red/20',
    gold: 'bg-christmas-gold-light text-christmas-gold-dark ring-christmas-gold/40',
    navy: 'bg-christmas-navy/10 text-christmas-navy ring-christmas-navy/20',
  }[accent];

  return (
    <div className="card-festive-hover relative overflow-hidden p-5">
      {/* Subtle snowflake corner ornament */}
      <Snowflake
        className="pointer-events-none absolute -right-3 -top-3 h-16 w-16 text-christmas-gold/10"
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-christmas-navy/60">
            {title}
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-christmas-navy">{value}</p>
        </div>
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1',
            iconBg
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-christmas-navy/65">
          <span>{subtitle}</span>
          {trend && (
            <span className="rounded-full bg-christmas-emerald-light px-2 py-0.5 font-semibold text-christmas-emerald">
              {trend}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
