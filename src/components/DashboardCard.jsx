import React from 'react';

export default function DashboardCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'primary',
  loading = false,
}) {
  const accentStyles = {
    primary: 'bg-surface text-primary',
    navy: 'bg-surface text-primary',
    accent: 'bg-accent text-text',
    warm: 'bg-accent text-text',
    emerald: 'bg-emerald-100 text-emerald-900',
    rose: 'bg-rose-100 text-rose-900',
  };

  if (loading) {
    return (
      <div className="animate-pulse rounded-2xl border border-surface-border bg-card p-5 shadow-sm">
        <div className="h-4 w-24 rounded bg-surface" />
        <div className="mt-3 h-8 w-16 rounded bg-surface" />
        <div className="mt-2 h-3 w-32 rounded bg-surface" />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-surface-border bg-card p-5 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
            {title}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-primary sm:text-3xl">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-text-muted">{subtitle}</p>}
        </div>
        {Icon && (
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              accentStyles[accent] || accentStyles.primary
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>
    </div>
  );
}
