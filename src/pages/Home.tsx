import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IonIcon } from '@ionic/react';
import {
  closeOutline,
  filterOutline,
  locationOutline,
  searchOutline,
  timeOutline,
  walletOutline,
} from 'ionicons/icons';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { DEFAULT_PLACE, formatKm, haversineKm } from '../lib/location';
import ProductCard from '../components/ProductCard';
import ProductDetailModal from '../components/ProductDetailModal';

type QuickFilter = 'all' | 'custom-cakes' | 'ready' | 'half';
type DietaryFilter = 'any' | 'eggless' | 'egg';

const QUICK_FILTERS: { id: QuickFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'custom-cakes', label: 'Custom Orders / Cakes' },
  { id: 'ready', label: 'Ready to Deliver' },
  { id: 'half', label: 'Half-Ready' },
];

const READINESS_OPTIONS: { value: QuickFilter; label: string }[] = [
  { value: 'all', label: 'All products' },
  { value: 'custom-cakes', label: 'Custom Orders / Cakes (Customized)' },
  { value: 'ready', label: 'Ready to Deliver' },
  { value: 'half', label: 'Half-Ready' },
];

const DISTANCE_OPTIONS = [
  { value: 'any', label: 'Any distance' },
  { value: '3', label: 'Within 3 km' },
  { value: '5', label: 'Within 5 km' },
  { value: '10', label: 'Within 10 km' },
  { value: '25', label: 'Within 25 km' },
  { value: '50', label: 'Within 50 km' },
];

export default function HomePage() {
  const { user, buyerProfile } = useAuth();
  const { products, bakers } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const [quick, setQuick] = useState<QuickFilter>('all');
  const [dietary, setDietary] = useState<DietaryFilter>('any');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [maxDistance, setMaxDistance] = useState('any');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const buyerLat = buyerProfile?.lat ?? DEFAULT_PLACE.lat;
  const buyerLng = buyerProfile?.lng ?? DEFAULT_PLACE.lng;
  const buyerLocality = buyerProfile?.locality ?? DEFAULT_PLACE.locality;

  const updateQuery = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('q', value);
    else next.delete('q');
    setSearchParams(next, { replace: true });
  };

  const activeFilterCount =
    (dietary !== 'any' ? 1 : 0) +
    (minPrice !== '' ? 1 : 0) +
    (maxPrice !== '' ? 1 : 0) +
    (maxDistance !== 'any' ? 1 : 0);

  const clearAllFilters = () => {
    setQuick('all');
    setDietary('any');
    setMinPrice('');
    setMaxPrice('');
    setMaxDistance('any');
  };

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const origin = { lat: buyerLat, lng: buyerLng };
    const bakerById = new Map(bakers.map((baker) => [baker.id, baker]));

    return products
      .map((product) => {
        const baker = bakerById.get(product.bakerId);
        const distanceKm = baker
          ? haversineKm(origin, { lat: baker.lat, lng: baker.lng })
          : undefined;
        return { product, baker, distanceKm };
      })
      .filter(({ product, baker, distanceKm }) => {
        // Admin verification gate: drafts and unverified kitchens stay off the storefront.
        if (product.pendingFssai) return false;
        if (baker && !baker.fssaiVerified) return false;
        if (needle) {
          const haystack = [
            product.name,
            product.vendor,
            baker?.name ?? '',
            product.description,
            ...product.ingredients,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(needle)) return false;
        }
        if (dietary !== 'any' && product.dietary !== dietary) return false;
        if (quick === 'custom-cakes' && !(product.readiness === 'custom' || product.category === 'cakes')) {
          return false;
        }
        if (quick === 'ready' && product.readiness !== 'ready') return false;
        if (quick === 'half' && product.readiness !== 'half') return false;
        if (minPrice !== '' && product.price < Number(minPrice)) return false;
        if (maxPrice !== '' && product.price > Number(maxPrice)) return false;
        if (
          maxDistance !== 'any' &&
          (distanceKm === undefined || distanceKm > Number(maxDistance))
        ) {
          return false;
        }
        return true;
      });
  }, [products, bakers, buyerLat, buyerLng, q, dietary, quick, minPrice, maxPrice, maxDistance]);

  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <div>
      {/* Hero: fixed espresso panel so white text stays readable in both themes */}
      <section className="relative overflow-hidden rounded-2xl bg-espresso p-6 text-white shadow-warm-lg sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-honey/15 blur-3xl"
        />
        <div className="relative">
          <span className="pill bg-white/10 text-[#f4c3b0] ring-1 ring-white/15">
            <IonIcon icon={locationOutline} className="text-[13px]" aria-hidden="true" />
            Local kitchens, baked to order
          </span>
          <h1 className="mt-4 max-w-xl font-heading text-2xl font-extrabold leading-tight sm:text-[32px]">
            Fresh from nearby ovens, {firstName}.
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/70 sm:text-base">
            Cakes, cookies and regional snacks from home bakers around {buyerLocality}. Pick a bake,
            set your date, and pay the baker directly over UPI.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="pill bg-white/10 text-white ring-1 ring-white/15">
              <IonIcon icon={walletOutline} className="text-[13px]" aria-hidden="true" />
              0% gateway fees · Direct UPI
            </span>
            <span className="pill bg-white/10 text-white ring-1 ring-white/15">
              <IonIcon icon={timeOutline} className="text-[13px]" aria-hidden="true" />
              Custom lead times
            </span>
            <span className="pill bg-sage text-white">City-by-city reach</span>
          </div>
        </div>
      </section>

      {/* Prominent search box */}
      <div className="mt-5">
        <div className="relative">
          <IonIcon
            icon={searchOutline}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[19px] text-taupe"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Search cakes, ingredients or baker names…"
            aria-label="Search products, ingredients and bakers"
            className="field rounded-full py-3 pl-11 pr-11 text-sm shadow-warm"
          />
          {q && (
            <button
              type="button"
              onClick={() => updateQuery('')}
              className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-taupe transition hover:bg-cream hover:text-cocoa"
              aria-label="Clear search"
            >
              <IonIcon icon={closeOutline} className="text-[17px]" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Filter bar + quick pills (directly above the product grid) */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 font-heading text-xs font-bold transition sm:text-sm ${
            filtersOpen || activeFilterCount > 0
              ? 'border-brand bg-brand-soft text-brand'
              : 'border-line bg-surface text-cocoa hover:border-brand/40'
          }`}
        >
          <IonIcon icon={filterOutline} className="text-[16px]" aria-hidden="true" />
          Filter
          {activeFilterCount > 0 && (
            <span className="grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>

        {QUICK_FILTERS.map((filter) => {
          const active = quick === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => setQuick(filter.id)}
              aria-pressed={active}
              className={`cursor-pointer rounded-full border px-4 py-2 font-heading text-xs font-bold transition sm:text-sm ${
                active
                  ? 'border-brand bg-brand text-white shadow-warm'
                  : 'border-line bg-surface text-taupe hover:border-brand/40 hover:text-cocoa'
              }`}
            >
              {filter.label}
            </button>
          );
        })}

        <span className="ml-auto hidden text-xs font-medium text-taupe lg:block">
          {results.length} bake{results.length === 1 ? '' : 's'} near {buyerLocality}
        </span>
      </div>

      {filtersOpen && (
        <div className="card-warm mt-2.5 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="block">
              <span className="field-label">Dietary</span>
              <select
                value={dietary}
                onChange={(event) => setDietary(event.target.value as DietaryFilter)}
                className="field"
              >
                <option value="any">Eggless or Egg</option>
                <option value="eggless">Eggless</option>
                <option value="egg">Contains Egg</option>
              </select>
            </label>

            <label className="block">
              <span className="field-label">Product readiness</span>
              <select
                value={quick}
                onChange={(event) => setQuick(event.target.value as QuickFilter)}
                className="field"
              >
                {READINESS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="field-label">Price range (₹)</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(event) => setMinPrice(event.target.value)}
                  placeholder="Min"
                  aria-label="Minimum price"
                  className="field"
                />
                <span className="text-taupe">–</span>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(event.target.value)}
                  placeholder="Max"
                  aria-label="Maximum price"
                  className="field"
                />
              </div>
            </label>

            <label className="block">
              <span className="field-label">Max distance</span>
              <select
                value={maxDistance}
                onChange={(event) => setMaxDistance(event.target.value)}
                className="field"
              >
                {DISTANCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                onClick={clearAllFilters}
                className="btn-ghost w-full"
              >
                Clear all filters
              </button>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-taupe">
            Distance is measured from your saved delivery location ({buyerLocality}
            {buyerProfile?.pincode ? ` ${buyerProfile.pincode}` : ''}). You can change it at
            checkout.
          </p>
        </div>
      )}

      {/* Product grid */}
      <div className="mt-3 flex items-center justify-between gap-2 lg:hidden">
        <span className="text-xs font-medium text-taupe">
          {results.length} bake{results.length === 1 ? '' : 's'} near {buyerLocality}
        </span>
        {activeFilterCount + (quick !== 'all' ? 1 : 0) > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="cursor-pointer text-xs font-semibold text-brand hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <div className="card-warm mt-4 p-8 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-cream text-3xl" aria-hidden="true">
            🔍
          </div>
          <h2 className="mt-3 font-heading text-lg font-extrabold text-cocoa">
            No bakes match your filters
          </h2>
          <p className="mt-1 text-sm muted">
            Try a different search, widen the distance, or clear the filters.
          </p>
          <button
            type="button"
            onClick={() => {
              clearAllFilters();
              updateQuery('');
            }}
            className="btn-primary mt-4"
          >
            Clear search &amp; filters
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map(({ product, baker, distanceKm }) => (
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

      {selectedId && (
        <ProductDetailModal productId={selectedId} onClose={() => setSelectedId(null)} />
      )}

      {/* Distance legend for quick scanning */}
      <p className="mt-6 text-center text-[11px] leading-relaxed text-taupe">
        Distances are straight-line estimates from {buyerLocality} ({formatKm(0)} – {formatKm(50)}
        ). Exact driving distance and delivery fee are calculated at checkout.
      </p>
    </div>
  );
}
