import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import DashboardCard from '../components/DashboardCard';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import StatusBadge from '../components/StatusBadge';
import TaskCard from '../components/TaskCard';
import { useToast } from '../components/Toast';
import {
  getAdminStats,
  listBundles,
  listNGOs,
  listShelterRequests,
  listUsers,
  matchDonationsToRequests,
  STATE_SYNC_EVENT,
  verifyNGO,
} from '../services/api';
import { CATEGORY_LABELS } from '../services/mockData';

export default function AdminDashboard() {
  const toast = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');
  const [stats, setStats] = useState(null);
  const [ngos, setNgos] = useState([]);
  const [users, setUsers] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [verifyingId, setVerifyingId] = useState(null);
  const [matching, setMatching] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [adminStats, ngoList, userList, bundleList, reqList] =
        await Promise.all([
          getAdminStats(),
          listNGOs(),
          listUsers(),
          listBundles(),
          listShelterRequests(),
        ]);
      setStats(adminStats);
      setNgos(ngoList);
      setUsers(userList);
      setBundles(bundleList);
      setRequests(reqList);
    } catch (err) {
      toast.error(err.message || 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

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

  const unverifiedCount = useMemo(
    () => ngos.filter((n) => !n.verified).length,
    [ngos]
  );

  const sections = useMemo(
    () => [
      { id: 'overview', label: 'Operations Overview', icon: LayoutDashboard },
      { id: 'ngos', label: 'NGO Verification', icon: ShieldCheck, badge: unverifiedCount },
      { id: 'runs', label: 'All Dispatch Runs', icon: Truck },
      { id: 'users', label: 'Users Directory', icon: Users },
    ],
    [unverifiedCount]
  );

  const handleVerifyNgo = async (ngo) => {
    setVerifyingId(ngo.id);
    try {
      await verifyNGO(ngo.id);
      toast.success(`${ngo.name} is now verified.`);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleMatchAll = async () => {
    setMatching(true);
    try {
      const res = await matchDonationsToRequests();
      if (res.matchedCount > 0) {
        toast.success(`Matched ${res.matchedCount} open shelter request(s).`);
      } else {
        toast.info('No open shelter requests could be matched right now.');
      }
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Matching run failed.');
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
              <h1 className="text-2xl font-extrabold text-background sm:text-3xl">
                Admin Operations Console
              </h1>
              <p className="mt-1 text-sm text-background/85">
                Verify NGO hubs, oversee shelter requests, and monitor end-to-end winter relief runs.
              </p>
            </div>

            <button
              type="button"
              disabled={matching}
              onClick={handleMatchAll}
              className="relative z-10 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
            >
              {matching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Running Match...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Run Global Matching
                </>
              )}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <DashboardCard
              title="Items Donated"
              value={stats?.totalDonatedItems ?? '—'}
              subtitle={`${stats?.totalDonations ?? 0} total batches`}
              icon={Package}
              accent="accent"
              loading={loading}
            />
            <DashboardCard
              title="Verified NGOs"
              value={`${stats?.verifiedNgos ?? 0}/${stats?.registeredNgos ?? 0}`}
              subtitle={`${unverifiedCount} pending verification`}
              icon={ShieldCheck}
              accent="primary"
              loading={loading}
            />
            <DashboardCard
              title="Pending Requests"
              value={stats?.pendingRequests ?? '—'}
              subtitle="Open or matched requests"
              icon={ClipboardList}
              accent="primary"
              loading={loading}
            />
            <DashboardCard
              title="Delivered Bundles"
              value={stats?.deliveredBundles ?? '—'}
              subtitle={`${stats?.activeVolunteers ?? 0} active volunteers`}
              icon={CheckCircle2}
              accent="emerald"
              loading={loading}
            />
          </div>

          {activeSection === 'overview' && (
            <div className="mt-7 grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-surface-border bg-card p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-primary">
                    Pending NGO Verifications
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveSection('ngos')}
                    className="text-xs font-semibold text-primary underline decoration-accent decoration-2 underline-offset-4 hover:text-primary-dark"
                  >
                    Manage all NGOs
                  </button>
                </div>

                {unverifiedCount === 0 ? (
                  <p className="py-6 text-center text-sm text-text-muted">
                    All registered NGO hubs are verified.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {ngos
                      .filter((n) => !n.verified)
                      .map((ngo) => (
                        <div
                          key={ngo.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-border bg-surface-soft p-3.5"
                        >
                          <div>
                            <p className="text-sm font-bold text-primary">{ngo.name}</p>
                            <p className="text-xs text-text-muted">
                              {ngo.city} · {ngo.email}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={verifyingId === ngo.id}
                            onClick={() => handleVerifyNgo(ngo)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-background hover:bg-primary-dark disabled:opacity-50"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            {verifyingId === ngo.id ? 'Verifying...' : 'Verify Hub'}
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-surface-border bg-card p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-primary">
                    Recent Shelter Requests
                  </h2>
                  <span className="text-xs font-semibold text-text-muted">
                    {requests.length} total
                  </span>
                </div>

                <div className="space-y-2.5">
                  {requests.slice(0, 5).map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-primary">
                          {req.quantity} {CATEGORY_LABELS[req.category] || req.category}
                          {req.quantity === 1 ? '' : 's'} — {req.shelterName}
                        </p>
                        <p className="text-text-muted">Request {req.id}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={req.urgency} size="xs" />
                        <StatusBadge status={req.status} size="xs" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeSection === 'ngos' && (
            <section className="mt-7">
              <h2 className="mb-3 text-lg font-extrabold text-primary">
                Registered NGO Collection Hubs ({ngos.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {ngos.map((ngo) => (
                  <article
                    key={ngo.id}
                    className="flex flex-col justify-between rounded-2xl border border-surface-border bg-card p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-primary">{ngo.name}</h3>
                          <p className="text-xs text-text-muted">
                            {ngo.city} · PIN {ngo.pinCode}
                          </p>
                        </div>
                        <StatusBadge
                          status={ngo.verified ? 'verified' : 'unverified'}
                          size="xs"
                        />
                      </div>
                      <p className="mt-2 text-xs text-text-muted">{ngo.address}</p>
                      <p className="mt-1 text-xs text-text-muted">
                        {ngo.phone} · {ngo.email}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-surface-border pt-3 text-xs">
                      <span className="font-semibold text-primary">
                        Available stock: {ngo.totalAvailable ?? 0}
                      </span>
                      {!ngo.verified && (
                        <button
                          type="button"
                          disabled={verifyingId === ngo.id}
                          onClick={() => handleVerifyNgo(ngo)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 font-bold text-text hover:bg-accent-hover disabled:opacity-50"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {verifyingId === ngo.id ? 'Verifying...' : 'Approve & Verify'}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeSection === 'runs' && (
            <section className="mt-7">
              <h2 className="mb-3 text-lg font-extrabold text-primary">
                All Pickup & Delivery Bundles ({bundles.length})
              </h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {bundles.map((bundle) => (
                  <TaskCard key={bundle.id} bundle={bundle} />
                ))}
              </div>
            </section>
          )}

          {activeSection === 'users' && (
            <section className="mt-7 overflow-hidden rounded-2xl border border-surface-border bg-card shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-surface-border text-left text-sm">
                  <thead className="bg-surface-soft text-xs font-bold uppercase tracking-wider text-primary">
                    <tr>
                      <th scope="col" className="px-4 py-3.5">
                        Name
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Email
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Role
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        City
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border bg-card">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-surface-soft">
                        <td className="px-4 py-3 font-semibold text-primary">{u.name}</td>
                        <td className="px-4 py-3 text-text-muted">{u.email}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold uppercase text-primary">
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-text-muted">{u.city || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>

      <Footer />
    </div>
  );
}
