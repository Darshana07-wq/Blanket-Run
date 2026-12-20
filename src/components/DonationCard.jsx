import React from 'react';
import { Calendar, MapPin, Package } from 'lucide-react';
import { CATEGORY_LABELS } from '../services/mockData';
import StatusBadge, { formatTimestamp } from './StatusBadge';

export default function DonationCard({ donation }) {
  const categoryLabel = CATEGORY_LABELS[donation.category] || donation.category;

  return (
    <article className="rounded-2xl border border-surface-border bg-card p-4 shadow-sm transition hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-primary">
            <Package className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-primary">
              {donation.quantity} {categoryLabel}
              {donation.quantity === 1 ? '' : 's'}
            </h3>
            <p className="text-xs text-text-muted">ID: {donation.id}</p>
          </div>
        </div>
        <StatusBadge status={donation.status} />
      </div>

      <div className="mt-3 space-y-1.5 text-xs text-text-muted">
        <p className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{donation.collectionPointName}</span>
        </p>
        <p className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{formatTimestamp(donation.createdAt) || 'Recently'}</span>
        </p>
      </div>
    </article>
  );
}
