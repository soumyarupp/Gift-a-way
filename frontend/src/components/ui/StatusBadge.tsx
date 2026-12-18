import { cn } from '@/utils/cn';

type BadgeTone = 'emerald' | 'crimson' | 'gold' | 'navy' | 'muted';

const TONE_MAP: Record<BadgeTone, string> = {
  emerald: 'bg-christmas-emerald-light text-christmas-emerald border-christmas-emerald/25',
  crimson: 'bg-christmas-red-light text-christmas-red border-christmas-red/25',
  gold: 'bg-christmas-gold-light text-christmas-navy border-christmas-gold/45',
  navy: 'bg-christmas-navy/10 text-christmas-navy border-christmas-navy/20',
  muted: 'bg-christmas-cream text-christmas-navy/70 border-christmas-navy/10',
};

const STATUS_TONE_LOOKUP: Record<string, BadgeTone> = {
  Active: 'emerald',
  'Registration Open': 'gold',
  'Matching Complete': 'emerald',
  Completed: 'navy',
  Draft: 'muted',
  Archived: 'muted',
  Registered: 'emerald',
  Invited: 'gold',
  Withdrawn: 'crimson',
  'In Progress': 'gold',
  'Not Started': 'muted',
  'Not Purchased': 'crimson',
  Purchased: 'gold',
  Dispatched: 'emerald',
  Delivered: 'navy',
  'Valid Perfect Matching': 'emerald',
  'No Valid Matching': 'crimson',
  'Not Run': 'muted',
  Reassigned: 'gold',
  Succeeded: 'emerald',
  Success: 'emerald',
  Healthy: 'emerald',
  Optimal: 'emerald',
  Failed: 'crimson',
  ERROR: 'crimson',
  WARN: 'gold',
  INFO: 'emerald',
  Queued: 'gold',
};

export function StatusBadge({
  status,
  tone,
  className,
}: {
  status: string;
  tone?: BadgeTone;
  className?: string;
}) {
  const resolvedTone = tone || STATUS_TONE_LOOKUP[status] || 'muted';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONE_MAP[resolvedTone],
        className
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          resolvedTone === 'emerald' && 'bg-christmas-emerald',
          resolvedTone === 'crimson' && 'bg-christmas-red',
          resolvedTone === 'gold' && 'bg-christmas-gold-dark',
          resolvedTone === 'navy' && 'bg-christmas-navy',
          resolvedTone === 'muted' && 'bg-christmas-navy/40'
        )}
      />
      {status}
    </span>
  );
}
