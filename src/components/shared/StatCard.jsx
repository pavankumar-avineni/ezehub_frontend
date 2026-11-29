import { cn } from '@/lib/utils';
import { SpotlightCard, CountUp } from '@/components/ui/react-bits';

const TONES = {
  blue: 'text-amber-700 dark:text-amber-300',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  amber: 'text-amber-600 dark:text-amber-300',
  rose: 'text-rose-600 dark:text-rose-400',
  indigo: 'text-amber-700 dark:text-amber-300',
  slate: 'text-zinc-700 dark:text-amber-200',
};

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'slate', onClick, className }) {
  const Tag = onClick ? 'button' : 'div';
  const iconTone = TONES[tone] || TONES.slate;
  const isPureInt = typeof value === 'number' && Number.isFinite(value);

  return (
    <SpotlightCard
      as={Tag}
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      spotlightColor="rgba(212, 175, 55, 0.16)"
      className={cn(
        'glass-card group p-4 sm:p-5 text-left',
        onClick && 'hover:-translate-y-0.5 hover:border-amber-500/40 hover:shadow-surface cursor-pointer w-full',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 leading-none">
            {title}
          </p>
          <p className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white tabular-nums">
            {isPureInt ? <CountUp to={value} /> : value}
          </p>
          {subtitle && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug truncate">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className={cn('rounded-lg border border-amber-500/20 bg-amber-500/10 p-2 shrink-0 transition-transform duration-200 group-hover:scale-105', iconTone)}>
            <Icon className="h-4 w-4" strokeWidth={1.75} />
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}
