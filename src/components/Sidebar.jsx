import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  HeartHandshake,
  Home,
  MapPin,
  ShieldCheck,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { ROLE_HOME_ROUTES, useAuth } from '../context/AuthContext';

const ROLE_META = {
  donor: { label: 'Donor Portal', Icon: HeartHandshake },
  ngo: { label: 'NGO Collection Hub', Icon: Warehouse },
  shelter: { label: 'Shelter Portal', Icon: Building2 },
  volunteer: { label: 'Volunteer Dispatch', Icon: Truck },
  admin: { label: 'Admin Console', Icon: ShieldCheck },
};

export default function Sidebar({
  isOpen,
  onClose,
  sections = [],
  activeSection,
  onSelectSection,
}) {
  const { user } = useAuth();
  const roleInfo = ROLE_META[user?.role] || ROLE_META.donor;
  const RoleIcon = roleInfo.Icon;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const content = (
    <div className="flex h-full flex-col justify-between bg-primary p-4 text-background">
      <div>
        <div className="mb-5 flex items-center justify-between border-b border-primary-light pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-text">
              <RoleIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-background">{roleInfo.label}</p>
              <p className="truncate text-xs text-background/80">{user?.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-background hover:bg-primary-light lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Dashboard sections" className="space-y-1">
          {sections.map((section) => {
            const Icon = section.icon;
            const active = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => {
                  onSelectSection?.(section.id);
                  onClose?.();
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                  active
                    ? 'bg-accent font-semibold text-text shadow-sm'
                    : 'text-background/90 hover:bg-primary-light hover:text-background'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {Icon && (
                    <Icon
                      className={`h-4 w-4 ${active ? 'text-text' : 'text-accent'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{section.label}</span>
                </span>
                {typeof section.badge === 'number' && section.badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      active ? 'bg-primary text-background' : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {section.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1 border-t border-primary-light pt-4 text-sm">
        <Link
          to={ROLE_HOME_ROUTES[user?.role] || '/'}
          onClick={onClose}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-background/90 transition hover:bg-primary-light hover:text-background"
        >
          <Home className="h-4 w-4 text-accent" aria-hidden="true" />
          Overview
        </Link>
        <Link
          to="/find-ngos"
          onClick={onClose}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-background/90 transition hover:bg-primary-light hover:text-background"
        >
          <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
          NGO Collection Finder
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-primary-light bg-primary lg:block">
        <div className="sticky top-16 h-[calc(100vh-4rem)]">{content}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-primary-dark/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-primary shadow-2xl">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
