import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  PlusCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardCard from '../components/DashboardCard';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import RequestCard from '../components/RequestCard';
import Sidebar from '../components/Sidebar';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  cancelShelterRequest,
  createShelterRequest,
  listShelterRequests,
  matchDonationsToRequests,
  STATE_SYNC_EVENT,
  updateShelterRequest,
} from '../services/api';
import {
  CATEGORY_LABELS,
  ITEM_CATEGORIES,
  URGENCY_LEVELS,
} from '../services/mockData';

const SECTIONS = [
  { id: 'requests', label: 'Shelter Requests', icon: ClipboardList },
  { id: 'create', label: 'New Request', icon: PlusCircle },
];

export default function ShelterDashboard() {
  const { user } = useAuth();
  const toast = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  // Create form state
  const [category, setCategory] = useState('blanket');
  const [quantity, setQuantity] = useState('15');
  const [urgency, setUrgency] = useState('high');
  const [submitting, setSubmitting] = useState(false);

  // Edit modal/inline state
  const [editingReq, setEditingReq] = useState(null);
  const [editCategory, setEditCategory] = useState('blanket');
  const [editQuantity, setEditQuantity] = useState('10');
  const [editUrgency, setEditUrgency] = useState('medium');
  const [savingEdit, setSavingEdit] = useState(false);

  const [cancellingId, setCancellingId] = useState(null);
  const [matching, setMatching] = useState(false);

  const shelterId = user?.shelterId || 'shelter-1';

  const loadData = useCallback(async () => {
    try {
      const items = await listShelterRequests({ shelterId });
      setRequests(items);
    } catch (err) {
      toast.error(err.message || 'Failed to load shelter requests.');
    } finally {
      setLoading(false);
    }
  }, [shelterId, toast]);

  useEffect(() => {
    loadData();
    const handleSync = () => loadData();
    window.addEventListener('storage', handleSync);
    window.addEventListener(STATE_SYNC_EVENT, handleSync);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener(STATE_SYNC_EVENT, handleSync);
    };
  }, [loadData]);

  const stats = useMemo(() => {
    const open = requests.filter((r) => r.status === 'open').length;
    const active = requests.filter(
      (r) => r.status === 'matched' || r.status === 'in_transit'
    ).length;
    const fulfilled = requests.filter((r) => r.status === 'fulfilled').length;
    return { open, active, fulfilled };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error('Quantity must be a positive whole number.');
      return;
    }

    setSubmitting(true);
    try {
      const createdRequest = await createShelterRequest({
        shelterId,
        category,
        quantity: qty,
        urgency,
      });
      toast.success(
        createdRequest.status === 'matched'
          ? 'Request submitted and matched with available inventory!'
          : 'Shelter request created and queued for NGO matching.'
      );
      setQuantity('15');
      setActiveSection('requests');
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not create request.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (req) => {
    setEditingReq(req);
    setEditCategory(req.category);
    setEditQuantity(String(req.quantity));
    setEditUrgency(req.urgency);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingReq) return;
    const qty = Number(editQuantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error('Quantity must be a positive whole number.');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await updateShelterRequest(editingReq.id, {
        category: editCategory,
        quantity: qty,
        urgency: editUrgency,
      });
      if (res.bundle?.status === 'needs_review') {
        toast.warning(
          'Request updated — the assigned volunteer has been notified to review changes.'
        );
      } else {
        toast.success('Shelter request updated.');
      }
      setEditingReq(null);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Unable to update request.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCancel = async (req) => {
    setCancellingId(req.id);
    try {
      await cancelShelterRequest(req.id);
      toast.info('Request cancelled and any reserved stock was returned.');
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Unable to cancel request.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleTryMatch = async () => {
    setMatching(true);
    try {
      const res = await matchDonationsToRequests();
      if (res.matchedCount > 0) {
        toast.success(`Matched ${res.matchedCount} open request(s) to NGO stock.`);
      } else {
        toast.info('No additional open requests could be matched right now.');
      }
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Matching failed.');
    } finally {
      setMatching(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-text">
      <Navbar
        showSidebarButton
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-1">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          sections={SECTIONS}
          activeSection={activeSection}
          onSelectSection={setActiveSection}
        />

        <main className="min-w-0 flex-1 px-4 py-7 sm:px-6 lg:px-8">
          <div className="relative mb-6 flex min-h-[140px] flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl bg-primary px-6 py-5 text-background shadow-sm">
            <picture className="pointer-events-none absolute inset-0 h-full w-full">
              <source srcSet="/images/hero-bg.webp" type="image/webp" />
              <img
                src="/images/hero-bg.png"
                alt=""
                aria-hidden="true"
                loading="eager"
                fetchpriority="high"
                className="h-full w-full object-cover object-right opacity-35"
              />
            </picture>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary-dark/90 via-primary/80 to-primary/65"
            />
            <div className="relative z-10">
              <h1 className="text-2xl font-extrabold text-background sm:text-3xl">
                {user?.name || 'Shelter Portal'}
              </h1>
              <p className="mt-1 text-sm text-background/85">
                Request winter supplies, adjust quantities safely, and track incoming deliveries.
              </p>
            </div>

            <div className="relative z-10 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={matching}
                onClick={handleTryMatch}
                className="inline-flex items-center gap-2 rounded-xl border border-background/30 bg-primary-light/70 px-4 py-2.5 text-sm font-semibold text-background shadow-sm transition hover:bg-primary-light disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${matching ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Run Stock Match
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('create')}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                New Request
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <DashboardCard
              title="Open Requests"
              value={stats.open}
              subtitle="Awaiting NGO stock match"
              icon={Clock}
              accent="accent"
              loading={loading}
            />
            <DashboardCard
              title="Matched / In Transit"
              value={stats.active}
              subtitle="Being fulfilled by volunteers"
              icon={Building2}
              accent="primary"
              loading={loading}
            />
            <DashboardCard
              title="Fulfilled Requests"
              value={stats.fulfilled}
              subtitle="Delivered to your shelter"
              icon={CheckCircle2}
              accent="emerald"
              loading={loading}
            />
          </div>

          {activeSection === 'create' && (
            <section className="mt-7 max-w-xl rounded-2xl border border-surface-border bg-card p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-primary">Submit Shelter Request</h2>
              <p className="mt-1 text-xs text-text-muted">
                Requests are automatically checked against nearby NGO stock upon submission.
              </p>

              <form onSubmit={handleCreate} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="req-category"
                    className="block text-sm font-semibold text-primary"
                  >
                    Item Category
                  </label>
                  <select
                    id="req-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text focus:border-primary focus:bg-card"
                  >
                    {ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="req-quantity"
                    className="block text-sm font-semibold text-primary"
                  >
                    Quantity Needed
                  </label>
                  <input
                    id="req-quantity"
                    type="number"
                    min="1"
                    step="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text focus:border-primary focus:bg-card"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="req-urgency"
                    className="block text-sm font-semibold text-primary"
                  >
                    Urgency Level
                  </label>
                  <select
                    id="req-urgency"
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm capitalize text-text focus:border-primary focus:bg-card"
                  >
                    {URGENCY_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl} className="capitalize">
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Submitting...
                      </>
                    ) : (
                      'Submit Request'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('requests')}
                    className="rounded-xl border border-surface-border bg-card px-4 py-3 text-sm font-semibold text-primary hover:bg-surface-soft"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeSection === 'requests' && (
            <section className="mt-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-primary">
                  Your Shelter Requests ({filteredRequests.length})
                </h2>

                <div className="flex flex-wrap gap-1.5">
                  {['all', 'open', 'matched', 'in_transit', 'fulfilled', 'cancelled'].map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                          statusFilter === st
                            ? 'bg-primary text-background'
                            : 'border border-surface-border bg-card text-primary hover:bg-surface-soft'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    )
                  )}
                </div>
              </div>

              {loading ? (
                <div className="space-y-4">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-40 animate-pulse rounded-2xl border border-surface-border bg-card"
                    />
                  ))}
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                  No requests match this status filter.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredRequests.map((req) => (
                    <RequestCard
                      key={req.id}
                      request={req}
                      showActions
                      onEdit={openEdit}
                      onCancel={handleCancel}
                      cancelling={cancellingId === req.id}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Edit Request Modal */}
      {editingReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary-dark/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-request-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-surface-border bg-card p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 id="edit-request-title" className="text-lg font-extrabold text-primary">
                Edit Request ({editingReq.id})
              </h2>
              <button
                type="button"
                onClick={() => setEditingReq(null)}
                aria-label="Close edit dialog"
                className="rounded-lg p-1 text-text-muted hover:bg-surface-soft"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-text-muted">
              If a volunteer already claimed this bundle, they will receive an instant requirement update alert.
            </p>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="edit-cat"
                  className="block text-sm font-semibold text-primary"
                >
                  Category
                </label>
                <select
                  id="edit-cat"
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text focus:border-primary focus:bg-card"
                >
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-qty"
                  className="block text-sm font-semibold text-primary"
                >
                  Quantity
                </label>
                <input
                  id="edit-qty"
                  type="number"
                  min="1"
                  step="1"
                  value={editQuantity}
                  onChange={(e) => setEditQuantity(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text focus:border-primary focus:bg-card"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="edit-urg"
                  className="block text-sm font-semibold text-primary"
                >
                  Urgency
                </label>
                <select
                  id="edit-urg"
                  value={editUrgency}
                  onChange={(e) => setEditUrgency(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm capitalize text-text focus:border-primary focus:bg-card"
                >
                  {URGENCY_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl} className="capitalize">
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingReq(null)}
                  className="rounded-xl border border-surface-border px-4 py-2 text-sm font-semibold text-primary hover:bg-surface-soft"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-text hover:bg-accent-hover disabled:opacity-60"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
