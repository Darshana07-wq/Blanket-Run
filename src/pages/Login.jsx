import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, LogIn, Snowflake } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useToast } from '../components/Toast';
import { ROLE_HOME_ROUTES, useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    label: 'Donor',
    email: 'donor@blanketrun.in',
    password: 'demo123',
    note: 'Log winter donations',
  },
  {
    label: 'NGO Hub',
    email: 'ngo@blanketrun.in',
    password: 'demo123',
    note: 'Manage stock & match bundles',
  },
  {
    label: 'Volunteer A',
    email: 'volunteerA@blanketrun.in',
    password: 'demo123',
    note: 'Claim & deliver bundles',
  },
  {
    label: 'Volunteer B',
    email: 'volunteerB@blanketrun.in',
    password: 'demo123',
    note: 'Test multi-volunteer claims',
  },
  {
    label: 'Shelter',
    email: 'shelter@blanketrun.in',
    password: 'demo123',
    note: 'Create, edit & cancel requests',
  },
  {
    label: 'Admin',
    email: 'admin@blanketrun.in',
    password: 'demo123',
    note: 'Verify NGOs & monitor runs',
  },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const redirectReason = location.state?.reason;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      toast.success(`Welcome back, ${loggedIn.name}!`);
      const target = ROLE_HOME_ROUTES[loggedIn.role] || '/';
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to log in.');
      toast.error(err.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (account) => {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  };

  return (
    <div className="relative flex min-h-screen flex-col text-text">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-background">
        <picture className="h-full w-full">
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
          className="absolute inset-0 bg-background/55 md:bg-background/30"
        />
      </div>

      <Navbar />

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full gap-8 lg:grid-cols-2">
          {/* Login Form */}
          <section className="rounded-2xl border border-surface-border bg-card/85 p-6 shadow-xl backdrop-blur-md sm:p-8">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-accent">
                <Snowflake className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-extrabold text-primary">Sign in to Blanket Run</h1>
                <p className="text-xs text-text-muted">
                  Access your role-specific winter relief dashboard
                </p>
              </div>
            </div>

            {redirectReason && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-accent bg-accent-light px-3.5 py-2.5 text-xs font-medium text-text"
              >
                {redirectReason}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-900"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="block text-sm font-semibold text-primary">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@blanketrun.in"
                  className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text placeholder:text-text-subtle focus:border-primary focus:bg-card"
                  required
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-semibold text-primary">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text placeholder:text-text-subtle focus:border-primary focus:bg-card"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Sign In
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-text-muted">
              Need a new account?{' '}
              <Link
                to="/register"
                className="font-semibold text-primary underline decoration-accent decoration-2 underline-offset-4 hover:text-primary-dark"
              >
                Register here
              </Link>
            </p>
          </section>

          {/* Demo Accounts Quick-Fill */}
          <section className="rounded-2xl border border-surface-border bg-card/85 p-6 shadow-xl backdrop-blur-md sm:p-8">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-primary">Demo Accounts (Quick-Fill)</h2>
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Click any role below to fill credentials (password:{' '}
              <code className="rounded bg-surface px-1.5 py-0.5 font-semibold text-primary">demo123</code>
              ), then click <strong>Sign In</strong>.
            </p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => quickFill(acc)}
                  className="rounded-xl border border-surface-border bg-surface-soft p-3 text-left transition hover:border-primary hover:bg-surface"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-primary">{acc.label}</span>
                    <span className="rounded-md bg-card px-2 py-0.5 text-[11px] font-semibold text-primary shadow-sm">
                      Fill
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-text">
                    {acc.email}
                  </p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {acc.note} · pw: {acc.password}
                  </p>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
