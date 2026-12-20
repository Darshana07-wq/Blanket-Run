import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  CheckCircle2,
  Loader2,
  Package,
  RefreshCw,
  Truck,
  Warehouse,
} from 'lucide-react';
import DashboardCard from '../components/DashboardCard';
import DonationCard from '../components/DonationCard';
import Footer from '../components/Footer';
import InventoryTable from '../components/InventoryTable';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import StatusBadge from '../components/StatusBadge';
import TaskCard from '../components/TaskCard';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  listBundles,
  listDonations,
  listInventory,
  listNGOs,
  listShelterRequests,
  matchDonationsToRequests,
  STATE_SYNC_EVENT,
  updateStock,
} from '../services/api';
import { CATEGORY_LABELS } from '../services/mockData';

export default function NGODashboard() {
  const { user } = useAuth();
  const toast = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('inventory');
  const [ngoInfo, setNgoInfo] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [donations, setDonations] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [openRequests, setOpenRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);

  const collectionPointId = user?.ngoId || 'ngo-1';

  const loadData = useCallback(async () => {
    try {
      const [allNgos, invItems, donItems, bundleItems, openReqs] = await Promise.all([
        listNGOs(),
        listInventory(collectionPointId),
        listDonations({ collectionPointId }),
        listBundles({ collectionPointId }),
        listShelterRequests({ status: 'open' }),
      ]);
      setNgoInfo(allNgos.find((n) => n.id === collectionPointId) || null);
      setInventory(invItems);
      setDonations(donItems);
      setBundles(bundleItems);
      setOpenRequests(openReqs);
    } catch (err) {
      toast.error(err.message || 'Failed to load NGO hub data.');
    } finally {
      setLoading(false);
    }
  }, [collectionPointId, toast]);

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

  const totals = useMemo(() => {
    return inventory.reduce(
      (acc, row) => ({
        available: acc.available + row.available,
        reserved: acc.reserved + row.reserved,
        delivered: acc.delivered + row.delivered,
      }),
      { available: 0, reserved: 0, delivered: 0 }
    );
  }, [inventory]);

  const sections = useMemo(
    () => [
      { id: 'inventory', label: 'Stock Inventory', icon: Boxes },
      { id: 'bundles', label: 'Pickup Bundles', icon: Truck, badge: bundles.length },
      { id: 'donations', label: 'Hub Donations', icon: Package },
    ],
    [bundles.length]
  );

  const handleAdjustStock = async (cpId, category, delta) => {
    try {
      await updateStock(cpId, category, delta);
      toast.success(
        `${delta > 0 ? 'Added' : 'Removed'} ${Math.abs(delta)} ${
          CATEGORY_LABELS[category] || category
        }(s).`
      );
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Unable to update stock.');
    }
  };

  const handleRunMatching = async () => {
    setMatching(true);
    try {
      const res = await matchDonationsToRequests();
      if (res.matchedCount > 0) {
        toast.success(`Matched ${res.matchedCount} open shelter request(s) into pickup bundles.`);
      } else {
        toast.info('No open shelter requests could be matched with current stock.');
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
          sections={sections}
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
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-background sm:text-3xl">
                  {ngoInfo?.name || user?.name || 'NGO Collection Hub'}
                </h1>
                {ngoInfo && (
                  <StatusBadge
                    status={ngoInfo.verified ? 'verified' : 'unverified'}
                    size="sm"
                  />
                )}
              </div>
              <p className="mt-1 text-sm text-background/85">
                {ngoInfo?.address || 'Manage available inventory and match open shelter requests.'}
              </p>
            </div>

            <button
              type="button"
              disabled={matching}
              onClick={handleRunMatching}
              className="relative z-10 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
            >
              {matching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Matching...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Match Open Requests ({openRequests.length})
                </>
              )}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <DashboardCard
              title="Available Stock"
              value={totals.available}
              subtitle="Ready for shelter matching"
              icon={Warehouse}
              accent="accent"
              loading={loading}
            />
            <DashboardCard
              title="Reserved in Bundles"
              value={totals.reserved}
              subtitle="Allocated to pending/active runs"
              icon={Truck}
              accent="primary"
              loading={loading}
            />
            <DashboardCard
              title="Delivered Total"
              value={totals.delivered}
              subtitle="Completed shelter drop-offs"
              icon={CheckCircle2}
              accent="emerald"
              loading={loading}
            />
          </div>

          {activeSection === 'inventory' && (
            <section className="mt-7 space-y-6">
              <div>
                <h2 className="mb-3 text-lg font-extrabold text-primary">
                  Live Collection Hub Stock Ledger
                </h2>
                <InventoryTable
                  inventory={inventory}
                  loading={loading}
                  editable
                  onAdjustStock={handleAdjustStock}
                />
              </div>

              <div>
                <h2 className="mb-3 text-lg font-extrabold text-primary">
                  Open Shelter Requests Waiting ({openRequests.length})
                </h2>
                {openRequests.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-surface-border bg-card p-6 text-center text-sm text-text-muted">
                    All shelter requests are currently matched or fulfilled.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {openRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between rounded-2xl border border-surface-border bg-card p-4 shadow-sm"
                      >
                        <div>
                          <p className="text-sm font-bold text-primary">
                            {req.quantity} {CATEGORY_LABELS[req.category] || req.category}
                            {req.quantity === 1 ? '' : 's'}
                          </p>
                          <p className="text-xs text-text-muted">{req.shelterName}</p>
                        </div>
                        <StatusBadge status={req.urgency} size="xs" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeSection === 'bundles' && (
            <section className="mt-7">
              <h2 className="mb-3 text-lg font-extrabold text-primary">
                Outgoing Pickup Bundles from This Hub
              </h2>
              {bundles.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                  No pickup bundles assigned to this hub yet.
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {bundles.map((bundle) => (
                    <TaskCard key={bundle.id} bundle={bundle} />
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === 'donations' && (
            <section className="mt-7">
              <h2 className="mb-3 text-lg font-extrabold text-primary">
                Received Donor Batches
              </h2>
              {donations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                  No donations logged for this hub yet.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {donations.map((don) => (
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
