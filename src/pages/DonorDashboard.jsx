import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  HeartHandshake,
  History,
  Loader2,
  Package,
  PlusCircle,
} from 'lucide-react';
import DashboardCard from '../components/DashboardCard';
import DonationCard from '../components/DonationCard';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  createDonation,
  listDonations,
  listNGOs,
  STATE_SYNC_EVENT,
} from '../services/api';
import { CATEGORY_LABELS, ITEM_CATEGORIES } from '../services/mockData';

const SECTIONS = [
  { id: 'overview', label: 'Overview & Donate', icon: HeartHandshake },
  { id: 'history', label: 'Donation History', icon: History },
];

export default function DonorDashboard() {
  const { user } = useAuth();
  const toast = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');
  const [donations, setDonations] = useState([]);
  const [ngos, setNgos] = useState([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState('blanket');
  const [quantity, setQuantity] = useState('10');
  const [collectionPointId, setCollectionPointId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [donItems, ngoItems] = await Promise.all([
        listDonations({ donorId: user.id }),
        listNGOs(),
      ]);
      setDonations(donItems);
      setNgos(ngoItems);
      setCollectionPointId((prev) => prev || ngoItems[0]?.id || '');
    } catch (err) {
      toast.error(err.message || 'Failed to load donor dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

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
    const totalItems = donations.reduce((sum, d) => sum + d.quantity, 0);
    const matchedOrDelivered = donations
      .filter((d) => d.status === 'matched' || d.status === 'delivered')
      .reduce((sum, d) => sum + d.quantity, 0);
    const deliveredBatches = donations.filter((d) => d.status === 'delivered').length;
    return { totalItems, matchedOrDelivered, deliveredBatches };
  }, [donations]);

  const filteredDonations = useMemo(() => {
    if (statusFilter === 'all') return donations;
    return donations.filter((d) => d.status === statusFilter);
  }, [donations, statusFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error('Please enter a valid positive whole number of items.');
      return;
    }
    if (!collectionPointId) {
      toast.error('Please select a collection hub.');
      return;
    }

    setSubmitting(true);
    try {
      await createDonation({
        donorId: user.id,
        category,
        quantity: qty,
        collectionPointId,
      });
      toast.success(
        `Logged ${qty} ${CATEGORY_LABELS[category]}(s) into collection hub stock.`
      );
      setQuantity('10');
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Unable to log donation.');
    } finally {
      setSubmitting(false);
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
          <div className="relative mb-6 flex min-h-[140px] flex-col justify-center overflow-hidden rounded-2xl bg-primary px-6 py-5 text-background shadow-sm">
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
                Welcome, {user?.name}
              </h1>
              <p className="mt-1 text-sm text-background/85">
                Log winter essentials at a nearby NGO hub and track when shelters receive them.
              </p>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <DashboardCard
              title="Items Donated"
              value={stats.totalItems}
              subtitle={`${donations.length} donation batches`}
              icon={Package}
              accent="accent"
              loading={loading}
            />
            <DashboardCard
              title="Matched / Delivered"
              value={stats.matchedOrDelivered}
              subtitle="Items allocated to shelters"
              icon={HeartHandshake}
              accent="primary"
              loading={loading}
            />
            <DashboardCard
              title="Completed Deliveries"
              value={stats.deliveredBatches}
              subtitle="Batches delivered to camps"
              icon={CheckCircle2}
              accent="emerald"
              loading={loading}
            />
          </div>

          {activeSection === 'overview' && (
            <div className="mt-7 grid gap-6 lg:grid-cols-12">
              {/* Log Donation Form */}
              <section className="rounded-2xl border border-surface-border bg-card p-5 shadow-sm lg:col-span-5">
                <div className="flex items-center gap-2">
                  <PlusCircle className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h2 className="text-lg font-extrabold text-primary">Log New Donation</h2>
                </div>
                <p className="mt-1 text-xs text-text-muted">
                  Items immediately increment the chosen NGO hub’s available stock.
                </p>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="don-category"
                      className="block text-sm font-semibold text-primary"
                    >
                      Winter Item Category
                    </label>
                    <select
                      id="don-category"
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
                      htmlFor="don-qty"
                      className="block text-sm font-semibold text-primary"
                    >
                      Quantity
                    </label>
                    <input
                      id="don-qty"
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
                      htmlFor="don-ngo"
                      className="block text-sm font-semibold text-primary"
                    >
                      Drop-off NGO Collection Hub
                    </label>
                    <select
                      id="don-ngo"
                      value={collectionPointId}
                      onChange={(e) => setCollectionPointId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text focus:border-primary focus:bg-card"
                    >
                      {ngos.map((ngo) => (
                        <option key={ngo.id} value={ngo.id}>
                          {ngo.name} ({ngo.city}){ngo.verified ? ' ✓' : ' (Pending)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Logging donation...
                      </>
                    ) : (
                      <>
                        <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                        Submit Donation
                      </>
                    )}
                  </button>
                </form>
              </section>

              {/* Recent Donations */}
              <section className="lg:col-span-7">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-primary">Recent Donations</h2>
                  <button
                    type="button"
                    onClick={() => setActiveSection('history')}
                    className="text-xs font-semibold text-primary underline decoration-accent decoration-2 underline-offset-4 hover:text-primary-dark"
                  >
                    View all ({donations.length})
                  </button>
                </div>

                {loading ? (
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-28 animate-pulse rounded-2xl border border-surface-border bg-card"
                      />
                    ))}
                  </div>
                ) : donations.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                    You have not logged any donations yet. Use the form to log your first batch!
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {donations.slice(0, 4).map((don) => (
                      <DonationCard key={don.id} donation={don} />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeSection === 'history' && (
            <section className="mt-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-primary">All Logged Donations</h2>
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'stocked', 'matched', 'delivered'].map((st) => (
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
                      {st === 'all' ? 'All' : st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDonations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                  No donations match this filter.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredDonations.map((don) => (
                    <DonationCard key={don.id} donation={don} />
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      <Footer />
    </div>
  );
}
