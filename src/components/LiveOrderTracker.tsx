import { useEffect, useMemo, useState } from 'react';
import { IonIcon } from '@ionic/react';
import {
  navigateOutline,
  storefrontOutline,
  timeOutline,
} from 'ionicons/icons';
import MapPreview from './MapPreview';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useLiveLocation } from '../hooks/useLiveLocation';
import type { PlacedOrder } from '../context/CartContext';
import {
  DEFAULT_PLACE,
  GOOGLE_MAPS_API_KEY,
  formatEta,
  formatKm,
  googleDrivingEstimate,
  haversineKm,
  travelMinutesForKm,
} from '../lib/location';

interface LiveOrderTrackerProps {
  order: PlacedOrder;
}

/**
 * Live distance and route tracker for My Orders. Uses watchPosition so the
 * distance between the homebaker's kitchen and the buyer's current delivery
 * location updates continuously.
 */
export default function LiveOrderTracker({ order }: LiveOrderTrackerProps) {
  const { buyerProfile } = useAuth();
  const { getBaker, bakers } = useCatalog();
  const live = useLiveLocation(true);

  const baker = useMemo(() => {
    if (order.bakerId) return getBaker(order.bakerId);
    return bakers.find((bakerItem) => order.vendor.includes(bakerItem.name)) ?? bakers[0];
  }, [order.bakerId, order.vendor, getBaker, bakers]);

  const kitchenLat = order.kitchenLat ?? baker?.lat ?? DEFAULT_PLACE.lat;
  const kitchenLng = order.kitchenLng ?? baker?.lng ?? DEFAULT_PLACE.lng;
  const kitchenName = order.kitchenName ?? baker?.name ?? order.vendor;
  const kitchenAddress = order.kitchenAddress ?? baker?.address ?? '';

  const savedDelivery =
    typeof order.deliveryLat === 'number' && typeof order.deliveryLng === 'number'
      ? { lat: order.deliveryLat, lng: order.deliveryLng }
      : buyerProfile
        ? { lat: buyerProfile.lat, lng: buyerProfile.lng }
        : null;
  const delivery = live.coords ??
    savedDelivery ?? { lat: DEFAULT_PLACE.lat, lng: DEFAULT_PLACE.lng };
  const deliveryLat = delivery.lat;
  const deliveryLng = delivery.lng;

  const [route, setRoute] = useState<{
    km: number;
    minutes: number;
    source: 'google' | 'haversine';
    loading: boolean;
  }>(() => {
    const km = haversineKm(
      { lat: kitchenLat, lng: kitchenLng },
      { lat: deliveryLat, lng: deliveryLng },
    );
    return {
      km,
      minutes: travelMinutesForKm(km),
      source: 'haversine',
      loading: Boolean(GOOGLE_MAPS_API_KEY),
    };
  });

  useEffect(() => {
    let cancelled = false;
    const origin = { lat: kitchenLat, lng: kitchenLng };
    const destination = { lat: deliveryLat, lng: deliveryLng };
    const km = haversineKm(origin, destination);
    setRoute({
      km,
      minutes: travelMinutesForKm(km),
      source: 'haversine',
      loading: Boolean(GOOGLE_MAPS_API_KEY),
    });
    if (!GOOGLE_MAPS_API_KEY) return;

    const timer = window.setTimeout(() => {
      googleDrivingEstimate(origin, destination).then((estimate) => {
        if (cancelled || !estimate) {
          if (!cancelled) setRoute((prev) => ({ ...prev, loading: false }));
          return;
        }
        setRoute({
          km: estimate.km,
          minutes: estimate.minutes,
          source: 'google',
          loading: false,
        });
      });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [kitchenLat, kitchenLng, deliveryLat, deliveryLng]);

  const liveLabel = live.coords
    ? `Live GPS ±${Math.round(live.accuracy ?? 0)} m`
    : live.tracking
      ? 'Finding live GPS…'
      : 'Saved delivery pin';

  return (
    <section className="card-warm mb-5 overflow-hidden" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/60 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-sage-soft text-sage">
            <IonIcon icon={navigateOutline} className="text-[18px]" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <h2 className="font-heading text-sm font-extrabold text-cocoa">
              Live Distance &amp; Route Tracker
            </h2>
            <p className="text-[11px] text-taupe">
              Order {order.id} · kitchen to your live delivery location
            </p>
          </div>
        </div>
        <span
          className={`pill ${
            live.coords ? 'bg-sage-soft text-sage' : 'bg-honey-soft text-honey'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              live.coords ? 'animate-pulse bg-sage' : 'animate-pulse bg-honey'
            }`}
          />
          {liveLabel}
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <MapPreview
          pins={[
            {
              lat: kitchenLat,
              lng: kitchenLng,
              label: kitchenName,
              tone: 'brand',
            },
            {
              lat: deliveryLat,
              lng: deliveryLng,
              label: 'Your live delivery location',
              tone: 'sage',
              draggable: false,
            },
          ]}
          height={230}
          showRoute
          liveCoords={live.coords}
          hint="Kitchen → live delivery route"
        />

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-line bg-canvas p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
              Live road distance
            </p>
            <p className="mt-0.5 font-heading text-xl font-extrabold text-cocoa">
              {formatKm(route.km)}
            </p>
            <p className="mt-0.5 text-[11px] text-taupe">
              {route.source === 'google'
                ? 'Google Maps driving route'
                : 'Haversine straight-line estimate'}
              {route.loading ? ' · updating…' : ''}
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-canvas p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
              Live ETA
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 font-heading text-xl font-extrabold text-cocoa">
              <IonIcon icon={timeOutline} className="text-[17px] text-brand" aria-hidden="true" />
              {formatEta(route.minutes)}
            </p>
            <p className="mt-0.5 text-[11px] text-taupe">
              {order.leadTime || 'Standard Doorstep Delivery'}
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-canvas p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
              Pickup kitchen
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 font-heading text-sm font-extrabold text-cocoa">
              <IonIcon icon={storefrontOutline} className="text-[15px] text-brand" aria-hidden="true" />
              <span className="truncate">{kitchenName}</span>
            </p>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-taupe">
              {kitchenAddress || `${kitchenLat.toFixed(4)}, ${kitchenLng.toFixed(4)}`}
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-canvas p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
              Delivery pin
            </p>
            <p className="mt-0.5 font-heading text-sm font-extrabold text-cocoa">
              {live.coords ? 'Live GPS position' : 'Saved address pin'}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-taupe">
              {deliveryLat.toFixed(4)}, {deliveryLng.toFixed(4)}
              {live.lastUpdate
                ? ` · updated ${new Date(live.lastUpdate).toLocaleTimeString('en-IN', {
                    hour: 'numeric',
                    minute: '2-digit',
                    second: '2-digit',
                  })}`
                : ''}
            </p>
          </div>
        </div>

        <p className="mt-2.5 text-[11px] leading-relaxed text-taupe">
          {live.error
            ? live.error
            : live.coords
              ? 'Continuous GPS tracking is on. Distance and ETA recalculate automatically as the delivery moves.'
              : 'Allow location access to track the delivery continuously. Until then, the tracker uses your saved delivery pin.'}{' '}
          {GOOGLE_MAPS_API_KEY
            ? 'Road distance uses Google Maps Distance Matrix with a Haversine fallback.'
            : 'Add VITE_GOOGLE_MAPS_API_KEY to use Google Maps road routes.'}
        </p>
      </div>
    </section>
  );
}
