import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, UserPlus } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useToast } from '../components/Toast';
import { ROLE_HOME_ROUTES, useAuth } from '../context/AuthContext';

const ROLES = [
  { value: 'donor', label: 'Donor — contribute blankets, jackets, sweaters' },
  { value: 'ngo', label: 'NGO / Collection Centre — manage hub inventory' },
  { value: 'volunteer', label: 'Volunteer — claim and deliver pickup bundles' },
  { value: 'shelter', label: 'Shelter — request winter supplies for residents' },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('donor');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Please enter your full name or organization name.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({ name, email, password, role });
      toast.success(`Account created! Redirecting to your ${created.role} dashboard.`);
      navigate(ROLE_HOME_ROUTES[created.role] || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed.');
      toast.error(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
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

      <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-10 sm:px-6">
        <section className="w-full rounded-2xl border border-surface-border bg-card/85 p-6 shadow-xl backdrop-blur-md sm:p-8">
          <h1 className="text-2xl font-extrabold text-primary">Create Blanket Run Account</h1>
          <p className="mt-1 text-xs text-text-muted">
            Choose your role to get started immediately.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-900"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="reg-name" className="block text-sm font-semibold text-primary">
                Full Name or Organization
              </label>
              <input
                id="reg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Meera Joshi or Seva Trust"
                className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text placeholder:text-text-subtle focus:border-primary focus:bg-card"
                required
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-semibold text-primary">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text placeholder:text-text-subtle focus:border-primary focus:bg-card"
                required
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-semibold text-primary">
                Password (min 8 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text placeholder:text-text-subtle focus:border-primary focus:bg-card"
                required
              />
            </div>

            <div>
              <label htmlFor="reg-role" className="block text-sm font-semibold text-primary">
                Role
              </label>
              <select
                id="reg-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm text-text focus:border-primary focus:bg-card"
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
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
                  Creating account...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Register & Continue
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-text-muted">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-semibold text-primary underline decoration-accent decoration-2 underline-offset-4 hover:text-primary-dark"
            >
              Login instead
            </Link>
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
