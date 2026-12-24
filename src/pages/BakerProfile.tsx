import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  arrowBackOutline,
  locationOutline,
  shieldCheckmarkOutline,
  starOutline,
  storefrontOutline,
  timeOutline,
} from 'ionicons/icons';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { DEFAULT_PLACE, formatKm, haversineKm } from '../lib/location';
import { formatPrepTime } from '../data/catalog';
import ProductCard from '../components/ProductCard';
import ProductDetailModal from '../components/ProductDetailModal';

type BakerTab = 'all' | 'custom' | 'ready' | 'half';

const TABS: { id: BakerTab; label: string }[] = [
  { id: 'all', label: 'All Menu' },
  { id: 'custom', label: 'Customized Cakes' },
  { id: 'ready', label: 'Ready to Deliver' },
  { id: 'half', label: 'Half-Ready' },
];

function matchesTab(readiness: 'ready' | 'half' | 'custom', tab: BakerTab) {
  if (tab === 'all') return true;
  return readiness === tab;
}

export default function BakerProfilePage() {
  const { bakerId } = useParams<{ bakerId: string }>();
  const { getBaker, productsByBaker } = useCatalog();
  const { user, buyerProfile, vendorProfile } = useAuth();
  const [tab, setTab] = useState<BakerTab>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const baker = bakerId ? getBaker(bakerId) : undefined;
  const isOwner = Boolean(
    user?.role === 'vendor' && vendorProfile && baker && vendorProfile.bakerId === baker.id,
  );
  const menu = useMemo(() => {
    if (!baker) return [];
    const all = productsByBaker(baker.id);
    // Public visitors only see live products from Admin-approved kitchens.
    if (isOwner) return all;
    if (!baker.fssaiVerified) return [];
    return all.filter((product) => !product.pendingFssai);
  }, [baker, productsByBaker, isOwner]);

  const origin = buyerProfile
    ? { lat: buyerProfile.lat, lng: buyerProfile.lng }
    : { lat: DEFAULT_PLACE.lat, lng: DEFAULT_PLACE.lng };
  const buyerLocality = buyerProfile?.locality ?? DEFAULT_PLACE.locality;
  const backTo = user?.role === 'vendor' ? '/vendor' : '/home';
  const backLabel = user?.role === 'vendor' ? 'Back to Seller Central' : 'Back to Storefront';

  if (!baker) {
    return (
      <div className="mx-auto max-w-md">
        <div className="card-warm p-8 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-cream text-3xl" aria-hidden="true">
            🧁
          </div>
          <h1 className="mt-3 font-heading text-xl font-extrabold text-cocoa">
            Baker not found
          </h1>
          <p className="mt-1.5 text-sm muted">
            This kitchen is not on HomeBaker right now. Explore other local bakers instead.
          </p>
          <Link to={backTo} className="btn-primary mt-5 w-full">
            {backLabel}
          </Link>
        </div>
      </div>
    );
  }

  const distanceKm = haversineKm(origin, { lat: baker.lat, lng: baker.lng });
  const avgPrepHours =
    menu.length > 0
      ? menu.reduce((sum, product) => sum + product.leadTimeHours, 0) / menu.length
      : baker.avgPrepHours;

  const filtered = menu.filter((product) => matchesTab(product.readiness, tab));
  const counts: Record<BakerTab, number> = {
    all: menu.length,
    custom: menu.filter((p) => p.readiness === 'custom').length,
    ready: menu.filter((p) => p.readiness === 'ready').length,
    half: menu.filter((p) => p.readiness === 'half').length,
  };

  return (
    <div>
      <Link
        to={backTo}
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-taupe transition hover:text-brand"
      >
        <IonIcon icon={arrowBackOutline} className="text-[15px]" aria-hidden="true" />
        {backLabel}
      </Link>

      {/* Cover banner */}
      <div
        className={`relative h-40 overflow-hidden rounded-2xl bg-gradient-to-br ${baker.coverTint} shadow-warm-lg sm:h-52`}
        aria-hidden="true"
      >
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute bottom-4 right-5 text-6xl opacity-25 sm:text-7xl">
          {baker.avatarEmoji}
        </div>
        <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm">
          <IonIcon icon={storefrontOutline} className="text-[13px]" aria-hidden="true" />
          HomeBaker kitchen profile
        </span>
      </div>

      {/* Identity card */}
      <section className="card-warm relative -mt-12 mx-3 p-4 sm:-mt-16 sm:mx-6 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-surface bg-cream text-5xl shadow-warm">
            {baker.avatarImage ? (
              <img src={baker.avatarImage} alt={baker.name} className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true">{baker.avatarEmoji}</span>
            )}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-extrabold leading-tight text-cocoa sm:text-3xl">
                {baker.name}
              </h1>
              {baker.fssaiVerified && (
                <span className="pill bg-sage-soft text-sage">
                  <IonIcon icon={shieldCheckmarkOutline} className="text-[12px]" aria-hidden="true" />
                  FSSAI Verified
                </span>
              )}
              <span
                className={`pill ${
                  baker.open ? 'bg-sage text-white' : 'bg-berry-soft text-berry'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${baker.open ? 'bg-white' : 'bg-berry'}`}
                />
                {baker.open ? 'Kitchen Open' : 'Kitchen Closed'}
              </span>
            </div>

            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-taupe">
              {baker.specialty}
            </p>
            <p className="mt-2 text-sm leading-relaxed muted">{baker.bio}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="pill bg-brand-soft text-brand">
                <IonIcon icon={locationOutline} className="text-[13px]" aria-hidden="true" />
                {formatKm(distanceKm)} from you
              </span>
              <span className="pill bg-honey-soft text-honey">
                {baker.locality}, {baker.city}
              </span>
            </div>

            <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed muted">
              <IonIcon
                icon={locationOutline}
                className="mt-0.5 shrink-0 text-[14px]"
                aria-hidden="true"
              />
              <span>
                {baker.address} · FSSAI {baker.fssai}
              </span>
            </p>
          </div>
        </div>

        {/* Stats bar */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-line bg-canvas p-2 sm:gap-3 sm:p-3">
          <div className="rounded-xl px-2 py-2 text-center sm:px-3">
            <p className="font-heading text-xl font-extrabold text-cocoa sm:text-2xl">
              {menu.length}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-taupe">Total Products</p>
          </div>
          <div className="rounded-xl px-2 py-2 text-center sm:px-3">
            <p className="inline-flex items-center gap-1 font-heading text-xl font-extrabold text-cocoa sm:text-2xl">
              <IonIcon icon={starOutline} className="text-[18px] text-honey" aria-hidden="true" />
              {baker.rating.toFixed(1)}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-taupe">
              {baker.reviewCount} reviews
            </p>
          </div>
          <div className="rounded-xl px-2 py-2 text-center sm:px-3">
            <p className="inline-flex items-center gap-1 font-heading text-xl font-extrabold text-cocoa sm:text-2xl">
              <IonIcon icon={timeOutline} className="text-[18px] text-brand" aria-hidden="true" />
              {formatPrepTime(avgPrepHours)}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-taupe">Avg. Prep Time</p>
          </div>
        </div>
      </section>

      {isOwner && (!baker.fssaiVerified || menu.some((product) => product.pendingFssai)) && (
        <div className="mt-4 rounded-2xl border border-honey/35 bg-honey-soft/70 px-4 py-3 text-xs leading-relaxed text-cocoa">
          <span className="font-bold">Owner preview:</span> Draft items marked “Pending FSSAI”
          are visible only to you until an Admin approves your certificate.
        </div>
      )}

      {/* Category tabs */}
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-pressed={active}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 font-heading text-xs font-bold transition sm:text-sm ${
                active
                  ? 'border-brand bg-brand text-white shadow-warm'
                  : 'border-line bg-surface text-taupe hover:border-brand/40 hover:text-cocoa'
              }`}
            >
              {item.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-cream text-taupe'
                }`}
              >
                {counts[item.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Menu grid */}
      <div className="mt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title">{TABS.find((item) => item.id === tab)?.label}</h2>
          <span className="text-xs font-medium text-taupe">
            Showing {filtered.length} of {menu.length} items · delivering from {buyerLocality}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="card-warm p-8 text-center">
            <p className="font-heading text-base font-bold text-cocoa">
              No items in this category yet
            </p>
            <p className="mt-1 text-sm muted">
              Try another tab to see everything {baker.name} offers.
            </p>
            <button type="button" onClick={() => setTab('all')} className="btn-ghost mt-4">
              View All Menu
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                baker={baker}
                distanceKm={distanceKm}
                onOpen={setSelectedId}
              />
            ))}
          </div>
        )}
      </div>

      {selectedId && (
        <ProductDetailModal productId={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
}
