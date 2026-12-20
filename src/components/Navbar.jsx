import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  RotateCcw,
  Snowflake,
  X,
} from 'lucide-react';
import { ROLE_HOME_ROUTES, useAuth } from '../context/AuthContext';
import {
  acceptUpdatedBundle,
  listBundles,
  releaseBundle,
  STATE_SYNC_EVENT,
} from '../services/api';
import { useToast } from './Toast';

export default function Navbar({ onToggleSidebar, showSidebarButton = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [reviewBundles, setReviewBundles] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const bellRef = useRef(null);

  const loadVolunteerNotifications = useCallback(async () => {
    if (!user || user.role !== 'volunteer') {
      setReviewBundles([]);
      return;
    }
    try {
      const items = await listBundles({
        claimedBy: user.id,
        status: 'needs_review',
      });
      setReviewBundles(items);
    } catch {
      // Ignore background notification fetch errors
    }
  }, [user]);

  useEffect(() => {
    loadVolunteerNotifications();
    const handleSync = () => {
      loadVolunteerNotifications();
    };
    window.addEventListener('storage', handleSync);
    window.addEventListener(STATE_SYNC_EVENT, handleSync);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener(STATE_SYNC_EVENT, handleSync);
    };
  }, [loadVolunteerNotifications]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    toast.info('You have been logged out.');
    navigate('/');
  };

  const handleAccept = async (bundleId) => {
    setBusyId(bundleId);
    try {
      const res = await acceptUpdatedBundle(bundleId, user.id);
      toast.success(
        res?.removed
          ? 'Cancelled task acknowledged and cleared.'
          : 'Updated task accepted and confirmed.'
      );
      await loadVolunteerNotifications();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRelease = async (bundleId) => {
    setBusyId(bundleId);
    try {
      await releaseBundle(bundleId);
      toast.info('Task released back to pending queue and matching updated.');
      await loadVolunteerNotifications();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-primary-light text-background'
        : 'text-background/90 hover:bg-primary-light/60 hover:text-background'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-primary-light bg-primary text-background shadow-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          {showSidebarButton && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Open dashboard menu"
              className="rounded-lg p-2 text-background hover:bg-primary-light lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight text-background">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-text">
              <Snowflake className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg sm:text-xl">Blanket Run</span>
          </Link>
        </div>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/find-ngos" className={navLinkClass}>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Find NGOs
            </span>
          </NavLink>
          {user && (
            <NavLink to={ROLE_HOME_ROUTES[user.role] || '/'} className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Dashboard
              </span>
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {user?.role === 'volunteer' && (
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                aria-label={`Volunteer notifications (${reviewBundles.length} needing review)`}
                aria-expanded={bellOpen}
                className="relative rounded-lg p-2 text-background transition hover:bg-primary-light"
              >
                <Bell className="h-5 w-5" />
                {reviewBundles.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-text">
                    {reviewBundles.length}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div
                  role="dialog"
                  aria-label="Task update notifications"
                  className="absolute right-0 mt-2 w-80 max-w-[92vw] rounded-xl border border-surface-border bg-card p-3 text-text shadow-xl"
                >
                  <div className="mb-2 flex items-center justify-between border-b border-surface-border pb-2">
                    <h3 className="text-sm font-bold text-primary">Requirement Updates</h3>
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-900">
                      {reviewBundles.length} alert{reviewBundles.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {reviewBundles.length === 0 ? (
                    <p className="py-4 text-center text-xs text-text-muted">
                      All claimed tasks are up to date.
                    </p>
                  ) : (
                    <ul className="max-h-72 space-y-2.5 overflow-y-auto">
                      {reviewBundles.map((b) => (
                        <li
                          key={b.id}
                          className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 text-xs"
                        >
                          <p className="font-semibold text-primary">
                            {b.shelterName} — {b.quantity} {b.category}(s)
                          </p>
                          <p className="mt-1 text-text-muted">
                            {b.revisionReason || 'Shelter changed requirements after your claim.'}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === b.id}
                              onClick={() => handleAccept(b.id)}
                              className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[11px] font-semibold text-background hover:bg-primary-dark disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" />
                              Accept updated task
                            </button>
                            <button
                              type="button"
                              disabled={busyId === b.id}
                              onClick={() => handleRelease(b.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-surface-border bg-card px-2 py-1 text-[11px] font-semibold text-primary hover:bg-surface-soft disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Release task
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link
                    to="/volunteer"
                    onClick={() => setBellOpen(false)}
                    className="mt-2 block rounded-lg bg-surface py-1.5 text-center text-xs font-semibold text-primary hover:bg-surface-border"
                  >
                    Open Volunteer Dashboard
                  </Link>
                </div>
              )}
            </div>
          )}

          {user ? (
            <div className="hidden items-center gap-2.5 md:flex">
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-background">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wider text-accent">
                  {user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-background/25 px-3 py-1.5 text-xs font-semibold text-background transition hover:bg-primary-light"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Logout
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-background hover:bg-primary-light"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-accent px-3.5 py-1.5 text-sm font-semibold text-text transition hover:bg-accent-hover"
              >
                Register
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="rounded-lg p-2 text-background hover:bg-primary-light md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-primary-light bg-primary px-4 pb-4 pt-2 md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className={navLinkClass}
            >
              Home
            </NavLink>
            <NavLink
              to="/find-ngos"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass}
            >
              Find NGOs
            </NavLink>
            {user ? (
              <>
                <NavLink
                  to={ROLE_HOME_ROUTES[user.role] || '/'}
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass}
                >
                  My Dashboard ({user.role})
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 flex items-center justify-center gap-2 rounded-lg border border-background/25 px-3 py-2 text-sm font-semibold text-background hover:bg-primary-light"
                >
                  <LogOut className="h-4 w-4" />
                  Logout ({user.name})
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-background/25 py-2 text-center text-sm font-semibold text-background hover:bg-primary-light"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-accent py-2 text-center text-sm font-semibold text-text hover:bg-accent-hover"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
