import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  Truck,
  Users,
} from 'lucide-react';
import DashboardCard from '../components/DashboardCard';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import TaskCard from '../components/TaskCard';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  acceptUpdatedBundle,
  claimBundle,
  ClaimConflictError,
  listBundles,
  markDelivered,
  markPickedUp,
  releaseBundle,
  STATE_SYNC_EVENT,
  subscribeToRealtimeUpdates,
} from '../services/api';

export default function VolunteerDashboard() {
  const { user, switchDemoAccount } = useAuth();
  const toast = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('queue');
  const [allBundles, setAllBundles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [claimErrors, setClaimErrors] = useState({});
  const [liveStatus, setLiveStatus] = useState('connecting');

  const loadBundles = useCallback(async () => {
    try {
      const items = await listBundles();
      setAllBundles(items);
    } catch (err) {
      toast.error(err.message || 'Failed to load pickup tasks.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBundles();
    const handleSync = () => loadBundles();
    window.addEventListener('storage', handleSync);
    window.addEventListener(STATE_SYNC_EVENT, handleSync);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener(STATE_SYNC_EVENT, handleSync);
    };
  }, [loadBundles]);

  useEffect(() => {
    const unsubscribe = subscribeToRealtimeUpdates(() => {
      loadBundles();
      window.dispatchEvent(new CustomEvent(STATE_SYNC_EVENT));
    }, setLiveStatus);
    return unsubscribe;
  }, [loadBundles, user?.id]);

  const pendingBundles = useMemo(
    () => allBundles.filter((b) => b.status === 'pending'),
    [allBundles]
  );

  const myActiveBundles = useMemo(
    () =>
      allBundles.filter(
        (b) =>
          b.claimedBy === user?.id &&
          (b.status === 'claimed' ||
            b.status === 'picked_up' ||
            b.status === 'needs_review')
      ),
    [allBundles, user?.id]
  );

  const myCompletedBundles = useMemo(
    () =>
      allBundles.filter(
        (b) => b.claimedBy === user?.id && b.status === 'delivered'
      ),
    [allBundles, user?.id]
  );

  const needsReviewCount = useMemo(
    () => myActiveBundles.filter((b) => b.status === 'needs_review').length,
    [myActiveBundles]
  );

  const sections = useMemo(
    () => [
      { id: 'queue', label: 'Available Queue', icon: ClipboardList, badge: pendingBundles.length },
      { id: 'active', label: 'My Active Runs', icon: Truck, badge: needsReviewCount },
      { id: 'completed', label: 'Completed Runs', icon: CheckCircle2 },
    ],
    [pendingBundles.length, needsReviewCount]
  );

  const handleClaim = async (bundleId) => {
    setClaimingId(bundleId);
    setClaimErrors((prev) => {
      const next = { ...prev };
      delete next[bundleId];
      return next;
    });
    try {
      await claimBundle(bundleId, user.id);
      toast.success('Pickup bundle claimed! Proceed to NGO hub for pickup.');
      await loadBundles();
      setActiveSection('active');
    } catch (err) {
      if (err instanceof ClaimConflictError) {
        setClaimErrors((prev) => ({ ...prev, [bundleId]: err.message }));
        toast.warning(err.message, 'Claim conflict prevented');
      } else {
        toast.error(err.message || 'Failed to claim bundle.');
      }
      await loadBundles();
    } finally {
      setClaimingId(null);
    }
  };

  const handleMarkPickedUp = async (bundleId) => {
    setBusyId(bundleId);
    try {
      await markPickedUp(bundleId);
      toast.success('Marked as picked up from NGO hub.');
      await loadBundles();
    } catch (err) {
      toast.error(err.message || 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkDelivered = async (bundleId) => {
    setBusyId(bundleId);
    try {
      await markDelivered(bundleId);
      toast.success('Delivery confirmed! Shelter request marked fulfilled.');
      await loadBundles();
    } catch (err) {
      toast.error(err.message || 'Failed to complete delivery.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAcceptUpdate = async (bundleId) => {
    setBusyId(bundleId);
    try {
      const res = await acceptUpdatedBundle(bundleId, user.id);
      toast.success(
        res?.removed
          ? 'Cancelled task acknowledged and cleared.'
          : 'Updated task accepted.'
      );
      await loadBundles();
    } catch (err) {
      toast.error(err.message || 'Could not accept update.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReleaseTask = async (bundleId) => {
    setBusyId(bundleId);
    try {
      await releaseBundle(bundleId);
      toast.info('Task released back to queue and matching refreshed.');
      await loadBundles();
    } catch (err) {
      toast.error(err.message || 'Could not release task.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSwitchVolunteer = async (email) => {
    try {
      const nextUser = await switchDemoAccount(email);
      toast.info(`Switched active volunteer to ${nextUser.name}.`);
      setClaimErrors({});
    } catch (err) {
      toast.error(err.message || 'Unable to switch volunteer account.');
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
                Volunteer Dispatch Board
              </h1>
              <p className="mt-1 text-sm text-background/85">
                Claim pending pickup bundles atomically, pick up from NGO hubs, and deliver to shelters.
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-background/15 px-2.5 py-1 text-xs font-semibold text-background">
                <span className={`h-2 w-2 rounded-full ${liveStatus === 'connected' ? 'bg-emerald-300' : 'bg-amber-300 animate-pulse'}`} />
                {liveStatus === 'connected' ? 'Live dispatch updates connected' : 'Connecting to live dispatch updates'}
              </p>
            </div>

            {/* Quick volunteer switcher for testing multi-volunteer atomic claims */}
            <div className="relative z-10 flex flex-wrap items-center gap-2 rounded-xl border border-surface-border bg-card/95 px-3 py-2 text-xs text-text shadow-sm">
              <span className="inline-flex items-center gap-1 font-semibold text-text-muted">
                <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Demo Volunteer:
              </span>
              <button
                type="button"
                onClick={() => handleSwitchVolunteer('volunteerA@blanketrun.in')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  user?.email === 'volunteerA@blanketrun.in'
                    ? 'bg-primary text-background'
                    : 'bg-surface-soft text-primary hover:bg-surface'
                }`}
              >
                Volunteer A
              </button>
              <button
                type="button"
                onClick={() => handleSwitchVolunteer('volunteerB@blanketrun.in')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  user?.email === 'volunteerB@blanketrun.in'
                    ? 'bg-primary text-background'
                    : 'bg-surface-soft text-primary hover:bg-surface'
                }`}
              >
                Volunteer B
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <DashboardCard
              title="Pending Queue"
              value={pendingBundles.length}
              subtitle="Ready to claim"
              icon={PackageCheck}
              accent="accent"
              loading={loading}
            />
            <DashboardCard
              title="My Active Runs"
              value={myActiveBundles.length}
              subtitle={
                needsReviewCount > 0
                  ? `${needsReviewCount} requiring review`
                  : 'Claimed or in transit'
              }
              icon={Truck}
              accent={needsReviewCount > 0 ? 'rose' : 'primary'}
              loading={loading}
            />
            <DashboardCard
              title="Completed Runs"
              value={myCompletedBundles.length}
              subtitle="Delivered to shelters"
              icon={CheckCircle2}
              accent="emerald"
              loading={loading}
            />
          </div>

          {activeSection === 'queue' && (
            <section className="mt-7">
              <h2 className="mb-3 text-lg font-extrabold text-primary">
                Available Pickup Bundles
              </h2>
              {loading ? (
                <div className="grid gap-4 lg:grid-cols-2">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-48 animate-pulse rounded-2xl border border-surface-border bg-card"
                    />
                  ))}
                </div>
              ) : pendingBundles.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                  No pending bundles in the dispatch queue right now.
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {pendingBundles.map((bundle) => (
                    <TaskCard
                      key={bundle.id}
                      bundle={bundle}
                      onClaim={handleClaim}
                      claiming={claimingId === bundle.id}
                      claimError={claimErrors[bundle.id]}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === 'active' && (
            <section className="mt-7">
              <h2 className="mb-3 text-lg font-extrabold text-primary">
                My Active Delivery Runs
              </h2>
              {myActiveBundles.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                  You have no active claimed tasks. Check the Available Queue to claim one.
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {myActiveBundles.map((bundle) => (
                    <TaskCard
                      key={bundle.id}
                      bundle={bundle}
                      actionBusy={busyId === bundle.id}
                      onMarkPickedUp={handleMarkPickedUp}
                      onMarkDelivered={handleMarkDelivered}
                      onAcceptUpdate={handleAcceptUpdate}
                      onReleaseTask={handleReleaseTask}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === 'completed' && (
            <section className="mt-7">
              <h2 className="mb-3 text-lg font-extrabold text-primary">
                Completed Deliveries
              </h2>
              {myCompletedBundles.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                  No completed deliveries logged under your account yet.
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {myCompletedBundles.map((bundle) => (
                    <TaskCard key={bundle.id} bundle={bundle} />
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
