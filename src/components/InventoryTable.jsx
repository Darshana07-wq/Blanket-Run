import React, { useState } from 'react';
import { AlertTriangle, Minus, Plus } from 'lucide-react';
import { CATEGORY_LABELS } from '../services/mockData';

const LOW_STOCK_THRESHOLD = 10;

export default function InventoryTable({
  inventory = [],
  loading = false,
  editable = false,
  onAdjustStock,
}) {
  const [pendingKey, setPendingKey] = useState(null);

  const handleAdjust = async (item, delta) => {
    if (!onAdjustStock) return;
    const key = `${item.collectionPointId}-${item.category}-${delta > 0 ? 'inc' : 'dec'}`;
    setPendingKey(key);
    try {
      await onAdjustStock(item.collectionPointId, item.category, delta);
    } finally {
      setPendingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="animate-pulse rounded-2xl border border-surface-border bg-card p-5">
        <div className="h-5 w-44 rounded bg-surface" />
        <div className="mt-4 space-y-3">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-10 rounded bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  if (inventory.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
        No inventory records available for this collection centre yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-surface-border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-surface-border text-left text-sm">
          <thead className="bg-surface-soft text-xs font-bold uppercase tracking-wider text-primary">
            <tr>
              <th scope="col" className="px-4 py-3.5">
                Item Category
              </th>
              <th scope="col" className="px-4 py-3.5">
                Available
              </th>
              <th scope="col" className="px-4 py-3.5">
                Reserved
              </th>
              <th scope="col" className="px-4 py-3.5">
                Delivered
              </th>
              <th scope="col" className="px-4 py-3.5">
                Stock Health
              </th>
              {editable && (
                <th scope="col" className="px-4 py-3.5 text-right">
                  Quick Adjust
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border bg-card">
            {inventory.map((item) => {
              const isLow = item.available < LOW_STOCK_THRESHOLD;
              const incKey = `${item.collectionPointId}-${item.category}-inc`;
              const decKey = `${item.collectionPointId}-${item.category}-dec`;
              return (
                <tr key={`${item.collectionPointId}-${item.category}`} className="hover:bg-surface-soft">
                  <td className="px-4 py-3.5 font-semibold text-primary">
                    {CATEGORY_LABELS[item.category] || item.category}
                  </td>
                  <td className="px-4 py-3.5 font-bold text-text">{item.available}</td>
                  <td className="px-4 py-3.5 font-medium text-blue-800">{item.reserved}</td>
                  <td className="px-4 py-3.5 font-medium text-emerald-800">{item.delivered}</td>
                  <td className="px-4 py-3.5">
                    {isLow ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-900">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Low Stock (&lt; {LOW_STOCK_THRESHOLD})
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                        Healthy
                      </span>
                    )}
                  </td>
                  {editable && (
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={item.available <= 0 || pendingKey !== null}
                          onClick={() => handleAdjust(item, -1)}
                          aria-label={`Decrease ${item.category} available stock by 1`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-card text-primary transition hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={pendingKey !== null}
                          onClick={() => handleAdjust(item, 5)}
                          aria-label={`Add 5 ${item.category}s to available stock`}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-background transition hover:bg-primary-dark disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />5
                        </button>
                      </div>
                      {(pendingKey === incKey || pendingKey === decKey) && (
                        <span className="ml-2 text-xs text-text-muted">Saving...</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
