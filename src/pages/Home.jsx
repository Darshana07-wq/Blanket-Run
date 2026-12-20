import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  HeartHandshake,
  MapPin,
  Package,
  ShieldCheck,
  Snowflake,
  Truck,
  Warehouse,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import DashboardCard from '../components/DashboardCard';
import { ROLE_HOME_ROUTES, useAuth } from '../context/AuthContext';
import { getPublicStats } from '../services/api';

const STEPS = [
  {
    step: '01',
    title: 'Donate',
    description:
      'Donors log blankets, jackets, and sweaters for drop-off at a nearby verified NGO collection hub.',
    icon: HeartHandshake,
  },
  {
    step: '02',
    title: 'Stock',
    description:
      'Collection centres track available, reserved, and delivered winter stock in real time.',
    icon: Warehouse,
  },
  {
    step: '03',
    title: 'Request',
    description:
      'Night shelters submit urgent winter gear requests and hubs match available stock into pickup bundles.',
    icon: Building2,
  },
  {
    step: '04',
    title: 'Deliver',
    description:
      'Volunteers atomically claim pickup bundles without duplicate claims and mark deliveries complete.',
    icon: Truck,
  },
];

export default function Home() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPublicStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const donateTarget = user?.role === 'donor' ? '/donor' : '/login';

  return (
    <div className="flex min-h-screen flex-col bg-background text-text">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative flex min-h-[70vh] w-full items-center overflow-hidden bg-background md:min-h-[80vh]">
          <picture className="pointer-events-none absolute inset-0 h-full w-full">
            <source srcSet="/images/hero-bg.webp" type="image/webp" />
            <img
              src="/images/hero-bg.png"
              alt=""
              aria-hidden="true"
              loading="eager"
              fetchpriority="high"
              className="h-full w-full object-cover object-center md:object-right-bottom"
            />
          </picture>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/90 via-background/85 to-background/25 md:bg-gradient-to-r md:from-background/85 md:via-background/45 md:to-transparent"
          />

          <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
            <div className="max-w-xl md:w-1/2">
              <div className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-card/90 px-3 py-1 text-xs font-semibold text-primary shadow-sm backdrop-blur-sm">
                <Snowflake className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Winter Relief Coordination Across India
              </div>
              <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-text sm:text-5xl lg:text-6xl">
                Blanket Run
              </h1>
              <p className="mt-3 text-lg font-semibold text-primary sm:text-xl">
                Coordinating warm winter donations from doorstep to shelter — zero duplicate claims, zero wasted trips.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-text-muted sm:text-base">
                Blanket Run connects generous donors, local NGO collection centres, night shelters, and last-mile volunteers on a single real-time dispatch board.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to={donateTarget}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover"
                >
                  Donate Now
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/find-ngos"
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-primary bg-card/85 px-5 py-2.5 text-sm font-semibold text-primary backdrop-blur-sm transition hover:bg-primary hover:text-background"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Find NGOs
                </Link>
                {user ? (
                  <Link
                    to={ROLE_HOME_ROUTES[user.role] || '/'}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-background shadow-sm transition hover:bg-primary-dark"
                  >
                    Go to {user.role.toUpperCase()} Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="inline-flex items-center rounded-xl px-3 py-3 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Login
                    </Link>
                    <Link
                      to="/register"
                      className="inline-flex items-center rounded-xl px-3 py-3 text-sm font-semibold text-primary underline decoration-accent decoration-2 underline-offset-4 hover:text-primary-dark"
                    >
                      Register
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Forest-green transition band flowing from hero bottom wave */}
        <section className="bg-primary py-10 text-background">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-text">
                Built for Conflict-Free Winter Relief
              </h2>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              <div className="flex items-start gap-3 rounded-2xl border border-primary-light bg-primary-light/40 p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <p className="text-sm text-background/90">
                  <strong className="block text-background">Atomic Volunteer Claims</strong>
                  Two volunteers never pick up the same bundle twice.
                </p>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-primary-light bg-primary-light/40 p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <p className="text-sm text-background/90">
                  <strong className="block text-background">Live Requirement Alerts</strong>
                  If a shelter changes needs mid-run, the volunteer gets instant accept/release controls.
                </p>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-primary-light bg-primary-light/40 p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <p className="text-sm text-background/90">
                  <strong className="block text-background">Protected Stock Ledger</strong>
                  Inventory moves cleanly from available to reserved to delivered.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Live Stats */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8" aria-labelledby="live-stats-heading">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="live-stats-heading" className="text-xl font-extrabold text-primary sm:text-2xl">
                Live Winter Drive Snapshot
              </h2>
              <p className="text-sm text-text-muted">
                Real-time totals synced from active collection hubs and delivery runs.
              </p>
            </div>
            <Link
              to="/find-ngos"
              className="text-sm font-semibold text-primary underline decoration-accent decoration-2 underline-offset-4 hover:text-primary-dark"
            >
              Explore collection map →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <DashboardCard
              title="Items Donated"
              value={stats?.totalItemsDonated ?? '—'}
              subtitle={`${stats?.totalDonations ?? 0} logged donation batches`}
              icon={Package}
              accent="accent"
              loading={loading}
            />
            <DashboardCard
              title="NGO Collection Hubs"
              value={stats?.totalNgos ?? '—'}
              subtitle={`${stats?.verifiedNgos ?? 0} verified active hubs`}
              icon={ShieldCheck}
              accent="primary"
              loading={loading}
            />
            <DashboardCard
              title="Active Volunteers"
              value={stats?.activeVolunteers ?? '—'}
              subtitle="Ready for last-mile dispatch"
              icon={Truck}
              accent="primary"
              loading={loading}
            />
            <DashboardCard
              title="Items Delivered"
              value={stats?.deliveredItems ?? '—'}
              subtitle={`Across ${stats?.sheltersServed ?? 0} partner shelters`}
              icon={CheckCircle2}
              accent="emerald"
              loading={loading}
            />
          </div>
        </section>

        {/* About Blanket Run */}
        <section className="border-y border-surface-border bg-card py-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <span className="inline-flex rounded-full bg-accent-light px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                About Blanket Run
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold text-primary sm:text-3xl">
                Ending winter dispatch confusion for community relief teams
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-text-muted sm:text-base">
                During peak cold waves, shelters often receive duplicate jacket runs while another camp runs short on blankets—or volunteers arrive only to learn a request changed. Blanket Run replaces ad-hoc spreadsheets and group chats with a clear, role-based workflow backed by strict stock reservations and atomic task claims.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8" aria-labelledby="how-it-works">
          <h2 id="how-it-works" className="text-xl font-extrabold text-primary sm:text-2xl">
            How It Works
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Donate → Stock → Request → Deliver in four coordinated steps.
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-surface-border bg-card p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-accent-light px-2.5 py-0.5 text-xs font-extrabold tracking-widest text-text">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-primary">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
