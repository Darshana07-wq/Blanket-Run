import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  PackageCheck,
  RotateCcw,
  Truck,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../services/mockData';
import StatusBadge, { StatusTimeline } from './StatusBadge';

export default function TaskCard({
  bundle,
  onClaim,
  onMarkPickedUp,
  onMarkDelivered,
  onAcceptUpdate,
  onReleaseTask,
  claiming = false,
  actionBusy = false,
  claimError = null,
}) {
  const categoryLabel = CATEGORY_LABELS[bundle.category] || bundle.category;
  const isNeedsReview = bundle.status === 'needs_review';

  return (
    <article
      className={`rounded-2xl border bg-card p-5 shadow-sm transition hover:shadow-md ${
        isNeedsReview ? 'border-rose-300 ring-1 ring-rose-200' : 'border-surface-border'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-primary">
              {bundle.quantity} {categoryLabel}
              {bundle.quantity === 1 ? '' : 's'}
            </h3>
            <StatusBadge status={bundle.urgency} size="xs" />
            <StatusBadge status={bundle.status} size="xs" />
          </div>
          <p className="mt-1 text-xs text-text-muted">
            Bundle {bundle.id} · Request {bundle.requestId}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 rounded-xl bg-surface-soft p-3 text-xs text-text sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        <div>
          <p className="font-semibold uppercase tracking-wide text-text-muted">Pickup (NGO)</p>
          <p className="mt-0.5 flex items-start gap-1.5 font-semibold text-primary">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{bundle.collectionPointName}</span>
          </p>
          <p className="mt-0.5 pl-5 text-text-muted">{bundle.collectionAddress}</p>
        </div>

        <ArrowRight className="hidden h-4 w-4 text-primary/60 sm:block" aria-hidden="true" />

        <div>
          <p className="font-semibold uppercase tracking-wide text-text-muted">
            Delivery (Shelter)
          </p>
          <p className="mt-0.5 flex items-start gap-1.5 font-semibold text-primary">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-hover" aria-hidden="true" />
            <span>{bundle.shelterName}</span>
          </p>
          <p className="mt-0.5 pl-5 text-text-muted">{bundle.shelterAddress}</p>
        </div>
      </div>

      {isNeedsReview && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-950"
        >
          <p className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            Shelter updated requirements after your claim
          </p>
          <p className="mt-1">
            {bundle.revisionReason || 'Please review the updated quantity or cancellation.'}
          </p>
          {(onAcceptUpdate || onReleaseTask) && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {onAcceptUpdate && !bundle.cancelledRequest && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => onAcceptUpdate(bundle.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-background hover:bg-primary-dark disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Accept updated task
                </button>
              )}
              {onReleaseTask && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => onReleaseTask(bundle.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-card px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Release task
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {claimError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-900"
        >
          {claimError}
        </div>
      )}

      <StatusTimeline
        status={bundle.status}
        createdAt={bundle.createdAt}
        claimedAt={bundle.claimedAt}
        pickedUpAt={bundle.pickedUpAt}
        deliveredAt={bundle.deliveredAt}
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
        <p className="text-xs text-text-muted">
          {bundle.claimedByName ? (
            <>
              Assigned to <strong className="text-primary">{bundle.claimedByName}</strong>
            </>
          ) : (
            'Unassigned — ready for volunteer claim'
          )}
        </p>

        <div className="flex flex-wrap gap-2">
          {bundle.status === 'pending' && onClaim && (
            <button
              type="button"
              disabled={claiming}
              onClick={() => onClaim(bundle.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {claiming ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Claiming...
                </>
              ) : (
                <>
                  <PackageCheck className="h-4 w-4" aria-hidden="true" />
                  Claim Task
                </>
              )}
            </button>
          )}

          {bundle.status === 'claimed' && onMarkPickedUp && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => onMarkPickedUp(bundle.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-background transition hover:bg-primary-dark disabled:opacity-50"
            >
              <Truck className="h-4 w-4" aria-hidden="true" />
              {actionBusy ? 'Updating...' : 'Mark Picked Up'}
            </button>
          )}

          {bundle.status === 'picked_up' && onMarkDelivered && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => onMarkDelivered(bundle.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {actionBusy ? 'Completing...' : 'Mark Delivered'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
