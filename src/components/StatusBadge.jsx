import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';

const STATUS_META = {
  // Bundle statuses
  pending: {
    label: 'Pending Claim',
    classes: 'bg-amber-100 text-amber-950 border-amber-300',
    Icon: Clock,
  },
  claimed: {
    label: 'Claimed',
    classes: 'bg-blue-100 text-blue-950 border-blue-300',
    Icon: Package,
  },
  picked_up: {
    label: 'Picked Up',
    classes: 'bg-purple-100 text-purple-950 border-purple-300',
    Icon: Truck,
  },
  delivered: {
    label: 'Delivered',
    classes: 'bg-emerald-100 text-emerald-950 border-emerald-300',
    Icon: CheckCircle2,
  },
  needs_review: {
    label: 'Needs Review',
    classes: 'bg-rose-100 text-rose-950 border-rose-300',
    Icon: AlertTriangle,
  },

  // Request statuses
  open: {
    label: 'Open',
    classes: 'bg-amber-100 text-amber-950 border-amber-300',
    Icon: Clock,
  },
  matched: {
    label: 'Matched',
    classes: 'bg-blue-100 text-blue-950 border-blue-300',
    Icon: Package,
  },
  in_transit: {
    label: 'In Transit',
    classes: 'bg-purple-100 text-purple-950 border-purple-300',
    Icon: Truck,
  },
  fulfilled: {
    label: 'Fulfilled',
    classes: 'bg-emerald-100 text-emerald-950 border-emerald-300',
    Icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-surface text-text border-surface-border',
    Icon: XCircle,
  },

  // Donation statuses
  stocked: {
    label: 'In Stock',
    classes: 'bg-amber-100 text-amber-950 border-amber-300',
    Icon: Package,
  },

  // Urgency levels
  low: {
    label: 'Low Urgency',
    classes: 'bg-surface-soft text-text-muted border-surface-border',
  },
  medium: {
    label: 'Medium Urgency',
    classes: 'bg-blue-100 text-blue-950 border-blue-300',
  },
  high: {
    label: 'High Urgency',
    classes: 'bg-amber-100 text-amber-950 border-amber-300',
  },
  critical: {
    label: 'Critical',
    classes: 'bg-rose-100 text-rose-950 border-rose-300',
  },

  // Verification
  verified: {
    label: 'Verified',
    classes: 'bg-emerald-100 text-emerald-950 border-emerald-300',
    Icon: CheckCircle2,
  },
  unverified: {
    label: 'Pending Verification',
    classes: 'bg-amber-100 text-amber-950 border-amber-300',
    Icon: Clock,
  },
};

export function formatTimestamp(ts) {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StatusTimeline({
  status,
  createdAt,
  claimedAt,
  pickedUpAt,
  deliveredAt,
}) {
  const steps = [
    { key: 'pending', label: 'Pending', time: createdAt },
    { key: 'claimed', label: 'Claimed', time: claimedAt },
    { key: 'picked_up', label: 'Picked Up', time: pickedUpAt },
    { key: 'delivered', label: 'Delivered', time: deliveredAt },
  ];

  const rankMap = {
    pending: 0,
    open: 0,
    matched: 0,
    claimed: 1,
    needs_review: 1,
    picked_up: 2,
    in_transit: 2,
    delivered: 3,
    fulfilled: 3,
  };

  const activeIndex = rankMap[status] ?? 0;
  const isReview = status === 'needs_review';
  const isCancelled = status === 'cancelled';

  if (isCancelled) {
    return (
      <div className="mt-3 rounded-lg border border-surface-border bg-surface-soft px-3 py-2 text-xs text-text-muted">
        Request cancelled — timeline closed.
      </div>
    );
  }

  return (
    <div className="mt-3" aria-label="Delivery progress timeline">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((step, idx) => {
          const completed = idx < activeIndex || (idx === 3 && activeIndex === 3);
          const current = idx === activeIndex && activeIndex < 3;
          const timeText = formatTimestamp(step.time);

          let pillStyle = 'border-surface-border bg-surface-soft text-text-muted';
          if (completed) {
            pillStyle = 'border-emerald-300 bg-emerald-50 text-emerald-950';
          } else if (current && isReview) {
            pillStyle = 'border-rose-300 bg-rose-50 text-rose-950';
          } else if (current) {
            pillStyle = 'border-accent bg-accent-light text-text';
          }

          return (
            <li
              key={step.key}
              className={`rounded-lg border px-2.5 py-2 text-xs transition ${pillStyle}`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    completed
                      ? 'bg-emerald-600'
                      : current && isReview
                        ? 'bg-rose-600'
                        : current
                          ? 'bg-accent-hover'
                          : 'bg-surface-border'
                  }`}
                />
                <span>{current && isReview ? 'Needs Review' : step.label}</span>
              </div>
              <p className="mt-0.5 truncate text-[11px] opacity-80">
                {timeText || (completed || current ? 'In progress' : 'Waiting')}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function StatusBadge({ status, size = 'sm', className = '' }) {
  const meta = STATUS_META[status] || {
    label: status || 'Unknown',
    classes: 'bg-surface-soft text-text border-surface-border',
  };
  const Icon = meta.Icon;
  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px]'
      : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${sizeClass} ${meta.classes} ${className}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {meta.label}
    </span>
  );
}
