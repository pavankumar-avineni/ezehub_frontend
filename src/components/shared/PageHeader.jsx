import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export function PageHeader({ title, description, actions, breadcrumbs }) {
  return (
    <div className="mb-6 pb-4 border-b border-zinc-200/80 dark:border-white/[0.07]">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
          {breadcrumbs.map((b, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />}
              {b.to ? (
                <Link to={b.to} className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
                  {b.label}
                </Link>
              ) : (
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{b.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 truncate">
            {title}
          </h1>
          {description && (
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
    </div>
  );
}
