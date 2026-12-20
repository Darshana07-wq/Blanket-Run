import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import {
  ArrowRight,
  Mail,
  MapPin,
  Package,
  Phone,
  Search,
  ShieldCheck,
} from 'lucide-react';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { listNGOs, STATE_SYNC_EVENT } from '../services/api';

const createPinIcon = (verified, selected) =>
  L.divIcon({
    className: 'blanket-run-map-pin',
    html: `<div class="flex items-center justify-center rounded-full border-[3px] shadow-md font-bold text-xs text-background ${
      verified ? 'bg-primary' : 'bg-text-muted'
    } ${
      selected ? 'h-[34px] w-[34px] border-accent' : 'h-7 w-7 border-card'
    }">${verified ? '✓' : '•'}</div>`,
    iconSize: [selected ? 34 : 28, selected ? 34 : 28],
    iconAnchor: [selected ? 17 : 14, selected ? 17 : 14],
    popupAnchor: [0, -14],
  });

function MapRecenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, zoom, { duration: 0.6 });
    }
  }, [center, zoom, map]);
  return null;
}

export default function FindNGOs() {
  const { user } = useAuth();
  const [ngos, setNgos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const loadNGOs = useCallback(async () => {
    try {
      const items = await listNGOs({ query });
      setNgos(items);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadNGOs();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadNGOs]);

  useEffect(() => {
    const handleSync = () => loadNGOs();
    window.addEventListener('storage', handleSync);
    window.addEventListener(STATE_SYNC_EVENT, handleSync);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener(STATE_SYNC_EVENT, handleSync);
    };
  }, [loadNGOs]);

  const visibleNgos = useMemo(() => {
    return verifiedOnly ? ngos.filter((n) => n.verified) : ngos;
  }, [ngos, verifiedOnly]);

  const selectedNgo = useMemo(
    () => visibleNgos.find((n) => n.id === selectedId) || null,
    [visibleNgos, selectedId]
  );

  const mapCenter = selectedNgo ? [selectedNgo.lat, selectedNgo.lng] : [22.9734, 78.6569];
  const mapZoom = selectedNgo ? 12 : 5;
  const donateTarget = user?.role === 'donor' ? '/donor' : '/login';

  return (
    <div className="flex min-h-screen flex-col bg-background text-text">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="relative flex min-h-[140px] flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl bg-primary px-6 py-5 text-background shadow-sm">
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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-bold text-text">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Collection Hub Locator
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-background sm:text-3xl">
              Find Verified NGO Collection Centres
            </h1>
            <p className="mt-1 text-sm text-background/85">
              Search by city, PIN code, or hub name to drop off blankets, jackets, and sweaters.
            </p>
          </div>

          <Link
            to={donateTarget}
            className="relative z-10 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-text shadow-sm transition hover:bg-accent-hover"
          >
            Log a Donation
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Search & Filter */}
        <section className="mt-6 flex flex-col gap-3 rounded-2xl border border-surface-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by city (New Delhi, Jaipur, Mumbai...), PIN code, or NGO name..."
              aria-label="Search NGO collection centres"
              className="w-full rounded-xl border border-surface-border bg-surface-soft py-2.5 pl-10 pr-4 text-sm text-text placeholder:text-text-subtle focus:border-primary focus:bg-card"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-surface-border bg-surface-soft px-3.5 py-2.5 text-sm font-medium text-primary">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="h-4 w-4 rounded border-surface-border text-primary focus:ring-accent"
            />
            <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Verified hubs only
          </label>
        </section>

        {/* Map + List Grid */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-surface-border bg-card shadow-sm">
              <div className="h-[380px] w-full sm:h-[480px]">
                <MapContainer
                  center={[22.9734, 78.6569]}
                  zoom={5}
                  scrollWheelZoom={false}
                  className="h-full w-full"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapRecenter center={mapCenter} zoom={mapZoom} />
                  {visibleNgos.map((ngo) => (
                    <Marker
                      key={ngo.id}
                      position={[ngo.lat, ngo.lng]}
                      icon={createPinIcon(ngo.verified, ngo.id === selectedId)}
                      eventHandlers={{
                        click: () => setSelectedId(ngo.id),
                      }}
                    >
                      <Popup>
                        <div className="min-w-[180px] text-text">
                          <p className="text-sm font-bold text-primary">{ngo.name}</p>
                          <p className="mt-1 text-xs text-text-muted">{ngo.address}</p>
                          <p className="mt-1.5 text-xs font-semibold text-primary">
                            Available Stock: {ngo.totalAvailable ?? 0} items
                          </p>
                          <p className="mt-0.5 text-xs text-text-muted">{ngo.phone}</p>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-5">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-32 animate-pulse rounded-2xl border border-surface-border bg-card p-4"
                  />
                ))}
              </div>
            ) : visibleNgos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-surface-border bg-card p-8 text-center text-sm text-text-muted">
                No NGO collection centres match your search.
              </div>
            ) : (
              visibleNgos.map((ngo) => {
                const isSelected = ngo.id === selectedId;
                return (
                  <article
                    key={ngo.id}
                    onClick={() => setSelectedId(ngo.id)}
                    className={`cursor-pointer rounded-2xl border bg-card p-4 shadow-sm transition hover:shadow-md ${
                      isSelected ? 'border-accent ring-2 ring-accent/60' : 'border-surface-border'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-primary">{ngo.name}</h2>
                        <p className="text-xs font-medium text-text-muted">
                          {ngo.city} · PIN {ngo.pinCode}
                        </p>
                      </div>
                      <StatusBadge
                        status={ngo.verified ? 'verified' : 'unverified'}
                        size="xs"
                      />
                    </div>

                    <p className="mt-2.5 flex items-start gap-1.5 text-xs text-text-muted">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{ngo.address}</span>
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-3 text-text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          {ngo.phone}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          {ngo.email}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 font-bold text-primary">
                        <Package className="h-3.5 w-3.5" aria-hidden="true" />
                        {ngo.totalAvailable ?? 0} in stock
                      </span>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
