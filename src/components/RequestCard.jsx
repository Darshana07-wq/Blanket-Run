import React from 'react';
import { Edit3, MapPin, Trash2, Truck } from 'lucide-react';
import { CATEGORY_LABELS } from '../services/mockData';
import StatusBadge, { StatusTimeline, formatTimestamp } from './StatusBadge';

export default function RequestCard({
  request,
  onEdit,
  onCancel,
  cancelling = false,
  showActions = false,
}) {
  const bundle = request.bundle;
  const label = CATEGORY_LABELS[request.category] || request.category;
  const canModify =
    showActions &&
    request.status !== 'fulfilled' &&
    request.status !== 'cancelled' &&
    bundle?.status !== 'picked_up' &&
    bundle?.status !== 'delivered';

  return (
    <article className="rounded-2xl border border-surface-border bg-card p-5 shadow-sm transition hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-primary">
              {request.quantity} {label}
              {request.quantity === 1 ? '' : 's'}
            </h3>
            <StatusBadge status={request.urgency} size="xs" />
            <StatusBadge status={request.status} size="xs" />
          </div>
          <p className="mt-1 text-xs text-text-muted">
            {request.shelterName} · Request {request.id} · Created{' '}
            {formatTimestamp(request.createdAt)}
          </p>
        </div>

        {canModify && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit?.(request)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface-soft px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-surface"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={() => onCancel?.(request)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-900 transition hover:bg-rose-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {cancelling ? 'Cancelling...' : 'Cancel'}
            </button>
          </div>
        )}
      </div>

      {bundle && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl bg-surface-soft px-3 py-2 text-xs text-text">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Source: <strong>{bundle.collectionPointName}</strong>
          </span>
          {bundle.claimedByName && (
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Volunteer: <strong>{bundle.claimedByName}</strong>
            </span>
          )}
          <StatusBadge status={bundle.status} size="xs" />
        </div>
      )}

      {request.changeNote && (
        <p className="mt-2 text-xs font-medium text-amber-900">
          Note: {request.changeNote}
        </p>
      )}

      <StatusTimeline
        status={bundle ? bundle.status : request.status}
        createdAt={bundle ? bundle.createdAt : request.createdAt}
        claimedAt={bundle?.claimedAt}
        pickedUpAt={bundle?.pickedUpAt}
        deliveredAt={bundle?.deliveredAt}
      />
    </article>
  );
}
